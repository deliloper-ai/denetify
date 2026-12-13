import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth/session";
import { audit } from "@/lib/audit";

/** Orijinal DELETE /api/companies/{id} → {success, message} (yumuşak silme) */
export async function DELETE(_: Request, ctx: RouteContext<"/api/companies/[id]">) {
  const u = await getCurrentUser();
  if (!u || !u.can("companies.delete")) return Response.json({ success: false, message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  const id = Number((await ctx.params).id);
  const [r] = await db.update(schema.companies).set({ deletedAt: new Date() })
    .where(and(eq(schema.companies.id, id || -1), eq(schema.companies.tenantId, u.tenantId), isNull(schema.companies.deletedAt))).returning({ id: schema.companies.id });
  if (!r) return Response.json({ success: false, message: "Firma bulunamadı." }, { status: 404 });
  await audit({ tenantId: u.tenantId, entityType: "company", entityId: id, action: "deleted", actorUserId: u.id });
  revalidatePath("/admin/companies");
  return Response.json({ success: true, message: "Firma başarıyla silindi!" });
}

/** Orijinal POST /api/companies/{id} (FormData, _method=PUT) — firma güncelleme */
export async function POST(req: Request, ctx: RouteContext<"/api/companies/[id]">) {
  const u = await getCurrentUser();
  if (!u || !u.can("companies.update")) return Response.json({ success: false, message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  const id = Number((await ctx.params).id);
  const { updateCompanyJson } = await import("@/lib/company-create");
  const r = await updateCompanyJson(u, id, await req.formData());
  if (r.ok) { revalidatePath("/admin/companies"); revalidatePath(`/admin/companies/${id}`); }
  return r;
}
export const PUT = POST;
