"use server";

import { flash } from "@/lib/flash";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { parseForm, type ActionState } from "@/lib/action";
import { audit, diff } from "@/lib/audit";
import { checkbox, opt, optEmail, optInt, optMoney, phone, req } from "@/lib/zod";

const CompanySchema = z.object({
  name: req("Firma adı zorunludur."),
  tradeTitle: opt(),
  city: req("İl seçin."),
  district: req("İlçe zorunludur."),
  sectorId: optInt(),
  address: req("Adres zorunludur."),
  phone: phone(),
  email: optEmail(),
  website: opt(),
  taxOffice: opt(),
  taxNumber: z.preprocess((v) => (v === "" ? undefined : v), z.string().regex(/^\d{10,11}$/, "Vergi/TC no 10 veya 11 haneli olmalı.").optional()).transform((v) => v ?? null),
  invoiceTitle: opt(),
  sgkNo: opt(),
  discountRate: optMoney().refine((v) => v == null || Number(v) <= 100, "En fazla %100."),
  invoiceDueDays: optInt(),
  hasDifferentInvoiceAddress: checkbox(),
  invoiceCity: opt(),
  invoiceDistrict: opt(),
  invoiceAddress: opt(),
  isActive: checkbox(),
}).superRefine((v, ctx) => {
  if (v.hasDifferentInvoiceAddress) {
    if (!v.invoiceCity) ctx.addIssue({ code: "custom", path: ["invoiceCity"], message: "Fatura ili zorunlu." });
    if (!v.invoiceAddress) ctx.addIssue({ code: "custom", path: ["invoiceAddress"], message: "Fatura adresi zorunlu." });
  }
});

export async function saveCompany(id: number | null, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requirePerm(id ? "companies.update" : "companies.create");
  const p = parseForm(CompanySchema, fd);
  if (p.state) return p.state;
  const T = user.tenantId;
  const data = p.data.hasDifferentInvoiceAddress ? p.data : { ...p.data, invoiceCity: null, invoiceDistrict: null, invoiceAddress: null };
  let companyId = id;
  if (id) {
    const [before] = await db.select().from(schema.companies).where(and(eq(schema.companies.id, id), eq(schema.companies.tenantId, T)));
    if (!before) return { error: "Kayıt bulunamadı." };
    await db.update(schema.companies).set(data).where(eq(schema.companies.id, id));
    const d = diff(before, data);
    if (d.changed.length) await audit({ tenantId: T, entityType: "company", entityId: id, action: "updated", actorUserId: user.id, before: d.before, after: d.after });
  } else {
    const [r] = await db.insert(schema.companies).values({ ...data, tenantId: T, referrerType: "staff", referrerUserId: user.id }).returning({ id: schema.companies.id });
    companyId = r.id;
    await audit({ tenantId: T, entityType: "company", entityId: r.id, action: "created", actorUserId: user.id, after: data });
  }
  revalidatePath("/admin/companies");
  await flash("Kaydedildi.");
  redirect(`/admin/companies/${companyId}`);
}

export async function deleteCompany(id: number) {
  const user = await requirePerm("companies.delete");
  await db.update(schema.companies).set({ deletedAt: new Date() }).where(and(eq(schema.companies.id, id), eq(schema.companies.tenantId, user.tenantId)));
  await audit({ tenantId: user.tenantId, entityType: "company", entityId: id, action: "deleted", actorUserId: user.id });
  revalidatePath("/admin/companies");
  await flash("Silindi.");
  redirect("/admin/companies");
}

/* ───────── Şubeler ───────── */

const BranchSchema = z.object({
  name: req("Şube adı zorunludur."),
  code: opt(),
  sgkNo: opt(),
  phone: phone(),
  email: optEmail(),
  city: opt(),
  district: opt(),
  postalCode: opt(),
  address: opt(),
  isActive: checkbox(),
});

export async function saveBranch(companyId: number, id: number | null, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requirePerm(id ? "branches.update" : "branches.create");
  const p = parseForm(BranchSchema, fd);
  if (p.state) return p.state;
  const T = user.tenantId;
  const [c] = await db.select({ id: schema.companies.id }).from(schema.companies).where(and(eq(schema.companies.id, companyId), eq(schema.companies.tenantId, T)));
  if (!c) return { error: "Firma bulunamadı." };
  if (id) {
    await db.update(schema.companyBranches).set(p.data)
      .where(and(eq(schema.companyBranches.id, id), eq(schema.companyBranches.tenantId, T), eq(schema.companyBranches.companyId, companyId)));
    await audit({ tenantId: T, entityType: "company", entityId: companyId, action: "branch_updated", actorUserId: user.id, after: p.data, meta: { branchId: id } });
  } else {
    const [r] = await db.insert(schema.companyBranches).values({ ...p.data, tenantId: T, companyId }).returning({ id: schema.companyBranches.id });
    await audit({ tenantId: T, entityType: "company", entityId: companyId, action: "branch_created", actorUserId: user.id, after: p.data, meta: { branchId: r.id } });
  }
  revalidatePath(`/admin/companies/${companyId}`);
  return { ok: true, message: id ? "Şube güncellendi." : "Şube eklendi." };
}

export async function deleteBranch(companyId: number, id: number) {
  const user = await requirePerm("branches.delete");
  await db.update(schema.companyBranches).set({ deletedAt: new Date() })
    .where(and(eq(schema.companyBranches.id, id), eq(schema.companyBranches.tenantId, user.tenantId), eq(schema.companyBranches.companyId, companyId)));
  await audit({ tenantId: user.tenantId, entityType: "company", entityId: companyId, action: "branch_deleted", actorUserId: user.id, meta: { branchId: id } });
  revalidatePath(`/admin/companies/${companyId}`);
}
