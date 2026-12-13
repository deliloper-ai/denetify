"use server";

import { flash } from "@/lib/flash";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { parseForm, type ActionState } from "@/lib/action";
import { audit } from "@/lib/audit";
import { nextNumber } from "@/lib/numbering";
import { calcOffer, lineTotal } from "@/lib/offer-calc";
import { appUrl, sendMail } from "@/lib/mail";
import { fillVars } from "@/lib/html";
import { formatDate } from "@/lib/utils";
import { opt, optInt, reqInt } from "@/lib/zod";

const token = () => randomBytes(24).toString("base64url");

const ItemSchema = z.object({
  productId: z.number().int().nullable(),
  name: z.string().trim().min(1, "Kalem adı boş olamaz."),
  isAccredited: z.boolean(),
  periodMonths: z.number().int().nullable(),
  quantity: z.number().int().min(1, "Adet en az 1."),
  extraPoints: z.number().int().min(0),
  unitPrice: z.number().min(0),
  extraPointPrice: z.number().min(0),
  taxRate: z.number().min(0).max(100),
});

const Schema = z.object({
  companyId: reqInt("Firma seçin."),
  branchId: optInt(),
  contactUserId: reqInt("Firma yetkilisi seçin."),
  offerDate: z.iso.date("Teklif tarihi zorunludur."),
  validUntil: z.iso.date("Geçerlilik tarihi zorunludur."),
  templateId: reqInt("Teklif taslağı seçin."),
  discountType: z.enum(["percent", "amount"]),
  discountValue: z.coerce.number().min(0, "Negatif olamaz.").default(0),
  transportCost: z.coerce.number().min(0, "Negatif olamaz.").default(0),
  showVat: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
  notes: opt(),
  items: z.string().transform((s, ctx) => {
    try { return JSON.parse(s) as unknown; } catch { ctx.addIssue({ code: "custom", message: "Kalemler okunamadı." }); return z.NEVER; }
  }).pipe(z.array(ItemSchema).min(1, "En az bir kalem ekleyin.")),
}).refine((v) => v.validUntil >= v.offerDate, { path: ["validUntil"], message: "Geçerlilik tarihi teklif tarihinden önce olamaz." });

export async function saveOffer(id: number | null, saveAs: boolean, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requirePerm(id && !saveAs ? "offers.update" : "offers.create");
  const p = parseForm(Schema, fd);
  if (p.state) return p.state;
  const T = user.tenantId;
  const { items, ...head } = p.data;

  const [company] = await db.select({ id: schema.companies.id }).from(schema.companies)
    .where(and(eq(schema.companies.id, head.companyId), eq(schema.companies.tenantId, T), isNull(schema.companies.deletedAt)));
  if (!company) return { error: "Firma bulunamadı." };

  const totals = calcOffer({ items, discountType: head.discountType, discountValue: head.discountValue, transportCost: head.transportCost });
  const values = {
    ...head,
    discountValue: head.discountValue.toFixed(2), transportCost: head.transportCost.toFixed(2),
    subtotal: totals.subtotal.toFixed(2), vatTotal: totals.vat.toFixed(2), total: totals.total.toFixed(2),
  };
  const itemRows = (offerId: number) => items.map((i, n) => ({
    ...i, tenantId: T, offerId, sort: n,
    unitPrice: i.unitPrice.toFixed(2), extraPointPrice: i.extraPointPrice.toFixed(2), taxRate: i.taxRate.toFixed(2), lineTotal: lineTotal(i).toFixed(2),
  }));

  let offerId: number;
  if (id && !saveAs) {
    const [before] = await db.select().from(schema.offers).where(and(eq(schema.offers.id, id), eq(schema.offers.tenantId, T)));
    if (!before) return { error: "Teklif bulunamadı." };
    await db.transaction(async (tx) => {
      await tx.update(schema.offers).set(values).where(eq(schema.offers.id, id));
      await tx.delete(schema.offerItems).where(eq(schema.offerItems.offerId, id));
      await tx.insert(schema.offerItems).values(itemRows(id));
    });
    offerId = id;
    const changed = Object.keys(values).filter((k) => String((before as Record<string, unknown>)[k] ?? "") !== String((values as Record<string, unknown>)[k] ?? ""));
    await audit({ tenantId: T, entityType: "offer", entityId: id, action: "updated", actorUserId: user.id, meta: { changed: [...changed, "items"] } });
  } else {
    const no = await nextNumber(T, "offer");
    offerId = await db.transaction(async (tx) => {
      const [r] = await tx.insert(schema.offers).values({ ...values, tenantId: T, no, preparedBy: user.id, publicToken: token(), status: "draft" }).returning({ id: schema.offers.id });
      await tx.insert(schema.offerItems).values(itemRows(r.id));
      return r.id;
    });
    await audit({ tenantId: T, entityType: "offer", entityId: offerId, action: "created", actorUserId: user.id, meta: { no, ...(saveAs && id ? { copiedFrom: id } : {}) } });
  }
  revalidatePath("/admin/offers");
  await flash("Kaydedildi.");
  redirect(`/admin/offers/${offerId}`);
}

/** Firma seçilince form şube, yetkili ve iskonto bilgisini çeker */
export async function companyContext(companyId: number) {
  const user = await requirePerm("offers.create", "offers.update", "work_orders.create", "work_orders.update");
  const T = user.tenantId;
  const [c] = await db.select({ discountRate: schema.companies.discountRate, address: schema.companies.address, city: schema.companies.city, district: schema.companies.district })
    .from(schema.companies).where(and(eq(schema.companies.id, companyId), eq(schema.companies.tenantId, T)));
  if (!c) return null;
  const [branches, contacts] = await Promise.all([
    db.select({ value: schema.companyBranches.id, label: schema.companyBranches.name, address: schema.companyBranches.address, city: schema.companyBranches.city, district: schema.companyBranches.district })
      .from(schema.companyBranches).where(and(eq(schema.companyBranches.companyId, companyId), isNull(schema.companyBranches.deletedAt))).orderBy(asc(schema.companyBranches.name)),
    db.select({ value: schema.users.id, label: schema.users.name, email: schema.userEmails.email }).from(schema.users)
      .leftJoin(schema.userEmails, and(eq(schema.userEmails.userId, schema.users.id), eq(schema.userEmails.isPrimary, true)))
      .where(and(eq(schema.users.companyId, companyId), eq(schema.users.kind, "company"), isNull(schema.users.deletedAt))).orderBy(asc(schema.users.name)),
  ]);
  return { ...c, branches, contacts };
}

export async function setOfferStatus(id: number, status: "draft" | "approved" | "rejected") {
  const user = await requirePerm("offers.update");
  const [o] = await db.select().from(schema.offers).where(and(eq(schema.offers.id, id), eq(schema.offers.tenantId, user.tenantId)));
  if (!o) return;
  await db.update(schema.offers).set({ status, decidedAt: status === "draft" ? null : new Date() }).where(eq(schema.offers.id, id));
  await audit({ tenantId: user.tenantId, entityType: "offer", entityId: id, action: "status_changed", actorUserId: user.id, before: { status: o.status }, after: { status } });
  revalidatePath(`/admin/offers/${id}`);
  revalidatePath("/admin/offers");
}

export async function deleteOffer(id: number) {
  const user = await requirePerm("offers.delete");
  await db.update(schema.offers).set({ deletedAt: new Date() }).where(and(eq(schema.offers.id, id), eq(schema.offers.tenantId, user.tenantId)));
  await audit({ tenantId: user.tenantId, entityType: "offer", entityId: id, action: "deleted", actorUserId: user.id });
  revalidatePath("/admin/offers");
  await flash("Silindi.");
  redirect("/admin/offers");
}

export async function duplicateOffer(id: number) {
  await requirePerm("offers.duplicate");
  await flash("Teklif kopyalandı.");
  redirect(`/admin/offers/${id}/edit?save_as=1`);
}

const SendSchema = z.object({
  recipients: z.string().transform((s) => [...new Set(s.split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter(Boolean))])
    .pipe(z.array(z.email("Geçersiz e-posta adresi var.")).min(1, "En az bir alıcı girin.")),
  subject: z.string().trim().optional(),
});

/** Teklifi e-postayla gönderir: takip kodu, açılma pikseli, onay bağlantısı */
export async function sendOffer(id: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requirePerm("offers.send");
  const p = parseForm(SendSchema, fd);
  if (p.state) return p.state;
  const T = user.tenantId;
  const [row] = await db.select({ o: schema.offers, company: schema.companies.name, tpl: schema.offerTemplates, contact: schema.users.name })
    .from(schema.offers)
    .innerJoin(schema.companies, eq(schema.companies.id, schema.offers.companyId))
    .leftJoin(schema.offerTemplates, eq(schema.offerTemplates.id, schema.offers.templateId))
    .leftJoin(schema.users, eq(schema.users.id, schema.offers.contactUserId))
    .where(and(eq(schema.offers.id, id), eq(schema.offers.tenantId, T)));
  if (!row) return { error: "Teklif bulunamadı." };
  const [preparer] = row.o.preparedBy ? await db.select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, row.o.preparedBy)) : [];

  const tracking = token();
  const base = appUrl((await headers()).get("host"));
  const link = `${base}/o/${row.o.publicToken}?d=${tracking}`;
  const vars = {
    yetkili_kisi: row.contact ?? "Yetkili", firma_adi: row.company, teklif_no: row.o.no, hazirlayan: preparer?.name ?? user.name,
    teklif_tarihi: formatDate(row.o.offerDate), gecerlilik_tarihi: formatDate(row.o.validUntil),
  };
  const signature = fillVars(row.tpl?.signatureHtml ?? "", vars);
  const bodyTpl = row.tpl?.emailHtml || "<p>Sayın {yetkili_kisi},</p><p>{teklif_no} numaralı teklifimizi aşağıdaki bağlantıdan inceleyebilirsiniz.</p><p>{teklif_link}</p><p>{eposta_imzasi}</p>";
  const html = fillVars(bodyTpl, {
    ...vars,
    teklif_link: `<a href="${link}" style="display:inline-block;padding:10px 18px;background:#0f766e;color:#fff;border-radius:8px;text-decoration:none">Teklifi görüntüle ve onayla</a>`,
    eposta_imzasi: signature,
  }, ["teklif_link", "eposta_imzasi"]) + `<img src="${base}/t/${tracking}.gif" width="1" height="1" alt="">`;

  // taslağa bağlı ek belgeler
  const attIds = row.tpl?.attachmentFileIds ?? [];
  const atts = attIds.length ? await db.select().from(schema.files).where(inArray(schema.files.id, attIds)) : [];
  const { readStored } = await import("@/lib/storage");
  const attachments = await Promise.all(atts.map(async (f) => ({ filename: f.originalName ?? f.name, content: await readStored(f.storagePath) })));

  const subject = p.data.subject || `${row.o.no} numaralı fiyat teklifimiz`;
  await sendMail({ to: p.data.recipients, subject, html, attachments });
  await db.insert(schema.emailDispatches).values({ tenantId: T, entityType: "offer", entityId: id, recipients: p.data.recipients, subject, sentBy: user.id, trackingToken: tracking });
  if (row.o.status === "draft") await db.update(schema.offers).set({ status: "sent", sentAt: new Date() }).where(eq(schema.offers.id, id));
  else await db.update(schema.offers).set({ sentAt: new Date() }).where(eq(schema.offers.id, id));
  await audit({ tenantId: T, entityType: "offer", entityId: id, action: "email_sent", actorUserId: user.id, meta: { recipients: p.data.recipients } });
  revalidatePath(`/admin/offers/${id}`);
  return { ok: true, message: `Teklif ${p.data.recipients.length} alıcıya gönderildi.` };
}

/** Orijinal "Teklif Mail Gönder" modalı: alıcı önerileri (firma + yetkililer) ve taslağın ek belgeleri */
export async function offerMailInfo(id: number): Promise<{ emails: string[]; attachments: string[] }> {
  const user = await requirePerm("offers.send");
  const [o] = await db.select({ companyId: schema.offers.companyId, contactUserId: schema.offers.contactUserId, templateId: schema.offers.templateId, companyEmail: schema.companies.email })
    .from(schema.offers).innerJoin(schema.companies, eq(schema.companies.id, schema.offers.companyId))
    .where(and(eq(schema.offers.id, id), eq(schema.offers.tenantId, user.tenantId)));
  if (!o) return { emails: [], attachments: [] };
  const contacts = await db.select({ email: schema.userEmails.email, userId: schema.users.id }).from(schema.userEmails)
    .innerJoin(schema.users, eq(schema.users.id, schema.userEmails.userId))
    .where(and(eq(schema.users.companyId, o.companyId), isNull(schema.users.deletedAt)));
  const emails = [...new Set([o.companyEmail, ...contacts.map((c) => c.email)].filter((e): e is string => !!e).map((e) => e.toLowerCase()))];
  let attachments: string[] = [];
  if (o.templateId) {
    const [tpl] = await db.select({ ids: schema.offerTemplates.attachmentFileIds }).from(schema.offerTemplates).where(eq(schema.offerTemplates.id, o.templateId));
    if (tpl?.ids.length) attachments = (await db.select({ n: schema.files.originalName, m: schema.files.name }).from(schema.files).where(inArray(schema.files.id, tpl.ids))).map((f) => f.n ?? f.m);
  }
  return { emails, attachments };
}
