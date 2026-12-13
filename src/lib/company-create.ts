import "server-only";
import { randomInt } from "node:crypto";
import { and, asc, eq, ilike, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";
import { hashPassword } from "@/lib/auth/password";
import { emailTaken, setPrimaryEmail } from "@/lib/users";
import { TR_DISTRICTS } from "@/lib/tr-districts";

type U = { tenantId: number; id: number };
const s = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);
const email = z.string().trim().max(255).optional().refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Geçerli bir e-posta adresi giriniz.").transform((v) => v?.toLowerCase() || null);
const Body = z.object({
  name: z.string().trim().min(1, "Firma adı alanı zorunludur.").max(255, "Firma adı en fazla 255 karakter olabilir."),
  city: z.string().trim().min(1, "Şehir alanı zorunludur."),
  district: z.string().trim().min(1, "Semt/İlçe alanı zorunludur."),
  address: z.string().trim().min(1, "Adres alanı zorunludur.").max(1000),
  latitude: z.coerce.number().optional().catch(undefined), longitude: z.coerce.number().optional().catch(undefined),
  tax_office: s(255), tax_number: z.string().trim().max(50).optional().refine((v) => !v || /^\d{10,11}$/.test(v), "Vergi numarası 10 veya 11 haneli olmalıdır.").transform((v) => v || null),
  invoice_title: s(255), sgk_registration_no: s(50), phone: s(20), email,
  referred_by_user_id: z.coerce.number().int().positive().optional().catch(undefined),
  sector_id: z.coerce.number().int().positive().optional().catch(undefined),
  discount_rate: z.coerce.number().min(0, "İndirim oranı 0 ile 100 arasında olmalıdır.").max(100, "İndirim oranı 0 ile 100 arasında olmalıdır.").catch(0),
  invoice_due_days: z.coerce.number().int().min(0).max(365, "Fatura vadesi en fazla 365 gün olabilir.").catch(0),
  has_different_invoice_address: z.string().optional(),
  invoice_city: s(64), invoice_district: s(64), invoice_address: s(1000),
  contact_person_name: s(255), contact_person_email: email, contact_job_title: s(1000), contact_role_id: z.coerce.number().int().positive().optional().catch(undefined),
});

function genPassword() {
  const a = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz", d = "23456789";
  let p = "";
  for (let i = 0; i < 8; i++) p += a[randomInt(a.length)];
  for (let i = 0; i < 4; i++) p += d[randomInt(d.length)];
  return p;
}

/** Orijinal POST /api/companies (FormData) → {success, data:{id, contact_user_password?, contact_person_email?}} | 422 {errors} */
export async function createCompanyJson(u: U, fd: FormData) {
  const raw = Object.fromEntries([...fd.entries()].filter(([k]) => !k.includes("[")));
  const emails = [...fd.entries()].filter(([k]) => /^contact_emails\[\d+\]$/.test(k)).map(([, v]) => String(v).trim().toLowerCase()).filter(Boolean);
  const phones = [...fd.entries()].filter(([k]) => /^contact_phones\[\d+\]$/.test(k)).map(([, v]) => String(v).trim()).filter(Boolean);
  const p = Body.safeParse(raw);
  const errors: Record<string, string[]> = {};
  if (!p.success) for (const i of p.error.issues) (errors[String(i.path[0])] ??= []).push(i.message);
  const d = p.success ? p.data : null;
  const T = u.tenantId;
  if (d && !TR_DISTRICTS[d.city]) (errors.city ??= []).push("Geçerli bir şehir seçiniz.");
  emails.forEach((e, i) => { if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) (errors[`contact_emails.${i}`] ??= []).push("Geçerli bir e-posta adresi giriniz."); });
  if (d?.contact_person_name && d.contact_person_email && await emailTaken(T, d.contact_person_email)) (errors.contact_person_email ??= []).push("Bu e-posta adresi zaten kullanılıyor.");
  if (Object.keys(errors).length || !d) return Response.json({ success: false, message: "Lütfen form hatalarını düzeltin.", errors }, { status: 422 });

  let sectorId: number | null = null;
  if (d.sector_id) {
    const [sx] = await db.select({ id: schema.sectors.id }).from(schema.sectors).where(and(eq(schema.sectors.id, d.sector_id), eq(schema.sectors.tenantId, T)));
    sectorId = sx?.id ?? null;
  }
  let referrer: { type: string; id: number } = { type: "staff", id: u.id };
  if (d.referred_by_user_id) {
    const [r] = await db.select({ id: schema.users.id, kind: schema.users.kind }).from(schema.users).where(and(eq(schema.users.id, d.referred_by_user_id), eq(schema.users.tenantId, T), isNull(schema.users.deletedAt)));
    if (r) referrer = { type: r.kind === "staff" ? "staff" : "company_user", id: r.id };
  }
  const diff = d.has_different_invoice_address === "1";
  const vals = {
    name: d.name, city: d.city, district: d.district, address: d.address, lat: d.latitude ?? null, lng: d.longitude ?? null,
    taxOffice: d.tax_office, taxNumber: d.tax_number, invoiceTitle: d.invoice_title, sgkNo: d.sgk_registration_no, phone: d.phone, email: d.email, sectorId,
    discountRate: String(d.discount_rate), invoiceDueDays: d.invoice_due_days, hasDifferentInvoiceAddress: diff,
    invoiceCity: diff ? d.invoice_city : null, invoiceDistrict: diff ? d.invoice_district : null, invoiceAddress: diff ? d.invoice_address : null,
    referrerType: referrer.type, referrerUserId: referrer.id, isActive: true,
  };
  const out = await db.transaction(async (tx) => {
    const [c] = await tx.insert(schema.companies).values({ ...vals, tenantId: T }).returning({ id: schema.companies.id });
    let password: string | null = null, contactEmail: string | null = null, contactId: number | null = null;
    if (d.contact_person_name && d.contact_person_email) {
      let roleId = d.contact_role_id ?? null;
      if (roleId) { const [r] = await tx.select({ id: schema.roles.id }).from(schema.roles).where(and(eq(schema.roles.id, roleId), eq(schema.roles.tenantId, T))); roleId = r?.id ?? null; }
      if (!roleId) { const [r] = await tx.select({ id: schema.roles.id }).from(schema.roles).where(and(eq(schema.roles.tenantId, T), eq(schema.roles.slug, "company_manager"))); roleId = r?.id ?? null; }
      password = genPassword();
      const [cu] = await tx.insert(schema.users).values({
        tenantId: T, kind: "company", name: d.contact_person_name, title: d.contact_job_title, phone: phones[0] ?? null, companyId: c.id, roleId,
        passwordHash: await hashPassword(password), referrerType: referrer.type, referrerUserId: referrer.id,
      }).returning({ id: schema.users.id });
      contactId = cu.id; contactEmail = d.contact_person_email;
      for (const ph of phones) await tx.insert(schema.companyContactPhones).values({ tenantId: T, userId: cu.id, phone: ph });
    }
    return { id: c.id, password, contactEmail, contactId, extraEmails: emails.slice(1) };
  });
  if (out.contactId && out.contactEmail) {
    await setPrimaryEmail(T, out.contactId, out.contactEmail);
    for (const e of out.extraEmails) if (!(await emailTaken(T, e))) await db.insert(schema.userEmails).values({ tenantId: T, userId: out.contactId, email: e, type: "work" });
    await audit({ tenantId: T, entityType: "company", entityId: out.id, action: "contact_created", actorUserId: u.id, meta: { userId: out.contactId } });
  }
  await audit({ tenantId: T, entityType: "company", entityId: out.id, action: "created", actorUserId: u.id, after: vals });
  return Response.json({ success: true, message: "Firma başarıyla oluşturuldu!", data: { id: out.id, ...(out.password ? { contact_user_password: out.password, contact_person_email: out.contactEmail } : {}) } }, { status: 201 });
}

/** Orijinal GET /api/companies/referrer-candidates?is_staff=0|1&search= */
export async function referrerCandidates(tenantId: number, staff: boolean, search: string) {
  const us = schema.users;
  const rows = await db.select({ id: us.id, name: us.name }).from(us)
    .where(and(eq(us.tenantId, tenantId), eq(us.kind, staff ? "staff" : "company"), isNull(us.deletedAt), search ? ilike(us.name, `%${search}%`) : undefined))
    .orderBy(asc(us.name)).limit(20);
  return { data: rows.map((r) => ({ ...r, is_staff: staff })) };
}

/** Orijinal POST /api/companies/{id} (_method=PUT, FormData) → {success} | 422 {errors} */
export async function updateCompanyJson(u: U, id: number, fd: FormData) {
  const T = u.tenantId;
  if (!Number.isInteger(id) || id <= 0) return Response.json({ success: false, message: "Firma bulunamadı." }, { status: 404 });
  const [cur] = await db.select().from(schema.companies).where(and(eq(schema.companies.id, id), eq(schema.companies.tenantId, T), isNull(schema.companies.deletedAt)));
  if (!cur) return Response.json({ success: false, message: "Firma bulunamadı." }, { status: 404 });
  const raw = Object.fromEntries([...fd.entries()].filter(([k]) => !k.includes("[") && k !== "_method"));
  const p = Body.safeParse(raw);
  const errors: Record<string, string[]> = {};
  if (!p.success) for (const i of p.error.issues) (errors[String(i.path[0])] ??= []).push(i.message);
  const d = p.success ? p.data : null;
  if (d && !TR_DISTRICTS[d.city]) (errors.city ??= []).push("Geçerli bir şehir seçiniz.");
  if (Object.keys(errors).length || !d) return Response.json({ success: false, message: "Lütfen form hatalarını düzeltin.", errors }, { status: 422 });

  let sectorId: number | null = null;
  if (d.sector_id) {
    const [sx] = await db.select({ id: schema.sectors.id }).from(schema.sectors).where(and(eq(schema.sectors.id, d.sector_id), eq(schema.sectors.tenantId, T)));
    sectorId = sx?.id ?? null;
  }
  let referrer: { type: string | null; id: number | null } = { type: null, id: null };
  if (d.referred_by_user_id) {
    const [r] = await db.select({ id: schema.users.id, kind: schema.users.kind }).from(schema.users).where(and(eq(schema.users.id, d.referred_by_user_id), eq(schema.users.tenantId, T), isNull(schema.users.deletedAt)));
    if (r) referrer = { type: r.kind === "staff" ? "staff" : "company_user", id: r.id };
  }
  const diff = d.has_different_invoice_address === "1";
  const act = fd.get("is_active");
  const vals = {
    name: d.name, city: d.city, district: d.district, address: d.address, lat: d.latitude ?? null, lng: d.longitude ?? null,
    taxOffice: d.tax_office, taxNumber: d.tax_number, invoiceTitle: d.invoice_title, sgkNo: d.sgk_registration_no, phone: d.phone, email: d.email, sectorId,
    discountRate: String(d.discount_rate), invoiceDueDays: d.invoice_due_days, hasDifferentInvoiceAddress: diff,
    invoiceCity: diff ? d.invoice_city : null, invoiceDistrict: diff ? d.invoice_district : null, invoiceAddress: diff ? d.invoice_address : null,
    referrerType: referrer.type, referrerUserId: referrer.id, ...(act === "1" || act === "0" ? { isActive: act === "1" } : {}),
  };
  await db.update(schema.companies).set(vals).where(eq(schema.companies.id, id));
  const before = Object.fromEntries(Object.keys(vals).map((k) => [k, cur[k as keyof typeof cur]]));
  await audit({ tenantId: T, entityType: "company", entityId: id, action: "updated", actorUserId: u.id, before, after: vals });
  return Response.json({ success: true, message: "Firma başarıyla güncellendi!" });
}
