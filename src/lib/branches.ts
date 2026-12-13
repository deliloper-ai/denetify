import "server-only";
import { and, asc, count, eq, ilike, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";

const b = schema.companyBranches;

/** Orijinal GET /api/branches?start=&length=&search[value]=&company_id=&is_active= */
export async function branchesPage(tenantId: number, sp: URLSearchParams) {
  const f = (k: string) => (sp.get(k) ?? "").trim();
  const start = Math.max(0, Number(f("start")) || 0), length = Math.min(100, Math.max(1, Number(f("length")) || 25));
  const q = f("search[value]");
  const base = and(eq(b.tenantId, tenantId), isNull(b.deletedAt));
  const where = and(base,
    q ? or(ilike(b.name, `%${q}%`), ilike(b.phone, `%${q}%`), ilike(b.address, `%${q}%`)) : undefined,
    Number(f("company_id")) ? eq(b.companyId, Number(f("company_id"))) : undefined,
    f("is_active") === "1" ? eq(b.isActive, true) : f("is_active") === "0" ? eq(b.isActive, false) : undefined);
  const [rows, [{ total }], [{ filtered }]] = await Promise.all([
    db.select({ id: b.id, name: b.name, phone: b.phone, address: b.address, is_active: b.isActive, company_id: b.companyId, company_name: schema.companies.name })
      .from(b).leftJoin(schema.companies, eq(schema.companies.id, b.companyId)).where(where).orderBy(asc(b.name)).limit(length).offset(start),
    db.select({ total: count() }).from(b).where(base),
    db.select({ filtered: count() }).from(b).where(where),
  ]);
  const data = rows.map(({ company_name, ...r }) => ({ ...r, users_count: 0, company: company_name ? { id: r.company_id, name: company_name } : null }));
  return { status: "success", data: { data, recordsTotal: total, recordsFiltered: filtered } };
}
export type BranchRow = Awaited<ReturnType<typeof branchesPage>>["data"]["data"][number];

// Orijinal istemci boş alanları null gönderir (Laravel "nullable")
const s = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
const Body = z.object({
  company_id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(1, "Şube adı alanı zorunludur.").max(255),
  code: s(50), sgk_registration_no: s(50), phone: s(20),
  email: z.string().trim().max(255).nullish().refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Geçerli bir e-posta adresi girin.").transform((v) => v || null),
  address: s(500), city: s(64), district: s(64), postal_code: s(10),
  is_active: z.union([z.boolean(), z.number(), z.string()]).optional().transform((v) => v === undefined ? true : v === true || v === 1 || v === "1" || v === "true"),
});

/** POST /api/branches, PUT /api/branches/{id} — Laravel tarzı {status, message} / 422 {errors} */
export async function saveBranchJson(u: { tenantId: number; id: number }, id: number | null, raw: unknown) {
  const p = Body.safeParse(raw);
  if (!p.success) {
    const errors: Record<string, string[]> = {};
    for (const i of p.error.issues) (errors[String(i.path[0])] ??= []).push(i.message);
    return Response.json({ message: "Lütfen form hatalarını düzeltin.", errors }, { status: 422 });
  }
  const d = p.data;
  const T = u.tenantId;
  let companyId = d.company_id;
  if (id) {
    const [cur] = await db.select({ companyId: b.companyId }).from(b).where(and(eq(b.id, id), eq(b.tenantId, T), isNull(b.deletedAt)));
    if (!cur) return Response.json({ status: "error", message: "Şube bulunamadı." }, { status: 404 });
    companyId ??= cur.companyId;
  }
  if (!companyId) return Response.json({ message: "Lütfen form hatalarını düzeltin.", errors: { company_id: ["Firma alanı zorunludur."] } }, { status: 422 });
  const [c] = await db.select({ id: schema.companies.id }).from(schema.companies).where(and(eq(schema.companies.id, companyId), eq(schema.companies.tenantId, T), isNull(schema.companies.deletedAt)));
  if (!c) return Response.json({ message: "Lütfen form hatalarını düzeltin.", errors: { company_id: ["Seçilen firma geçersiz."] } }, { status: 422 });
  const vals = { companyId, name: d.name, code: d.code, sgkNo: d.sgk_registration_no, phone: d.phone, email: d.email, address: d.address, city: d.city, district: d.district, postalCode: d.postal_code, isActive: d.is_active };
  if (id) {
    await db.update(b).set(vals).where(and(eq(b.id, id), eq(b.tenantId, T)));
    await audit({ tenantId: T, entityType: "company", entityId: companyId, action: "branch_updated", actorUserId: u.id, after: vals, meta: { branchId: id } });
    return Response.json({ status: "success", message: "Şube başarıyla güncellendi." });
  }
  const [r] = await db.insert(b).values({ ...vals, tenantId: T }).returning({ id: b.id });
  await audit({ tenantId: T, entityType: "company", entityId: companyId, action: "branch_created", actorUserId: u.id, after: vals, meta: { branchId: r.id } });
  return Response.json({ status: "success", message: "Şube başarıyla oluşturuldu.", data: { id: r.id } }, { status: 201 });
}

export async function deleteBranchJson(u: { tenantId: number; id: number }, id: number) {
  const [r] = await db.update(b).set({ deletedAt: new Date() }).where(and(eq(b.id, id), eq(b.tenantId, u.tenantId), isNull(b.deletedAt))).returning({ companyId: b.companyId });
  if (!r) return Response.json({ success: false, message: "Şube bulunamadı." }, { status: 404 });
  await audit({ tenantId: u.tenantId, entityType: "company", entityId: r.companyId, action: "branch_deleted", actorUserId: u.id, meta: { branchId: id } });
  return Response.json({ success: true, message: "Şube başarıyla silindi!" });
}

export async function companyChoices(tenantId: number) {
  const c = schema.companies;
  return db.select({ id: c.id, name: c.name, city: c.city, district: c.district }).from(c).where(and(eq(c.tenantId, tenantId), isNull(c.deletedAt))).orderBy(asc(c.name));
}

export async function loadBranch(tenantId: number, id: number) {
  if (!Number.isInteger(id) || id <= 0) return null;
  const [r] = await db.select().from(b).where(and(eq(b.id, id), eq(b.tenantId, tenantId), isNull(b.deletedAt)));
  return r ?? null;
}
