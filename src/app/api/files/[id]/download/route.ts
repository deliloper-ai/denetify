import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { apiUser } from "@/lib/api-auth";

/** Orijinal GET /api/files/{id}/download?mod=adres → { url } (indirme oturumlu /files/{id} adresinden yapılır) */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { u, r } = await apiUser();
  if (r) return r;
  const id = Number((await ctx.params).id);
  const [f] = await db.select({ id: schema.files.id }).from(schema.files)
    .where(and(eq(schema.files.id, id), eq(schema.files.tenantId, u.tenantId), isNull(schema.files.deletedAt)));
  if (!f) return Response.json({ success: false, message: "Dosya bulunamadı." }, { status: 404 });
  return Response.json({ success: true, url: `/files/${f.id}` });
}
