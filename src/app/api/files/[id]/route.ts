import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { apiUser } from "@/lib/api-auth";
import { audit } from "@/lib/audit";

/** Orijinal DELETE /api/files/{id} (yumuşak silme) */
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { u, r } = await apiUser();
  if (r) return r;
  if (u.kind !== "staff") return Response.json({ success: false, message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  const id = Number((await ctx.params).id);
  const [f] = await db.update(schema.files).set({ deletedAt: new Date() })
    .where(and(eq(schema.files.id, id), eq(schema.files.tenantId, u.tenantId), isNull(schema.files.deletedAt))).returning();
  if (!f) return Response.json({ success: false, message: "Dosya bulunamadı." }, { status: 404 });
  if (f.ownerType && f.ownerId) await audit({ tenantId: u.tenantId, entityType: f.ownerType, entityId: f.ownerId, action: "file_deleted", actorUserId: u.id, meta: { names: [f.name] } });
  return Response.json({ success: true, message: "Dosya başarıyla silindi." });
}
