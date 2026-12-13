import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { slugify } from "@/lib/slug";

/** Firma formundaki "Yeni sektör" hızlı ekleme (orijinal POST /admin/sectors/create JSON) */
export async function POST(req: Request) {
  const u = await getCurrentUser();
  if (!u) return Response.json({ message: "Oturum gerekli." }, { status: 401 });
  if (!u.can("sectors.all")) return Response.json({ success: false, message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const name = String(b.name ?? "").trim();
  if (!name) return Response.json({ success: false, message: "Sektör adı zorunludur.", errors: { name: ["Sektör adı zorunludur."] } }, { status: 422 });
  if (name.length > 255) return Response.json({ success: false, message: "Sektör adı en fazla 255 karakter olabilir.", errors: { name: ["Sektör adı en fazla 255 karakter olabilir."] } }, { status: 422 });
  const [dup] = await db.select({ id: schema.sectors.id }).from(schema.sectors).where(and(eq(schema.sectors.tenantId, u.tenantId), eq(schema.sectors.slug, slugify(name))));
  if (dup) return Response.json({ success: false, message: "Bu sektör zaten mevcut.", errors: { name: ["Bu sektör zaten mevcut."] } }, { status: 422 });
  const values = { name, slug: slugify(name), isActive: b.is_active !== false };
  const [r] = await db.insert(schema.sectors).values({ ...values, tenantId: u.tenantId }).returning({ id: schema.sectors.id, name: schema.sectors.name });
  await audit({ tenantId: u.tenantId, entityType: "sector", entityId: r.id, action: "created", actorUserId: u.id, after: values });
  revalidatePath("/admin/sectors");
  return Response.json({ success: true, message: "Sektör eklendi.", data: r });
}
