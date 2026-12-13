import { and, count, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { apiUser } from "@/lib/api-auth";
import { audit } from "@/lib/audit";
import { isFile, storeFile } from "@/lib/storage";
import { KAT_BIZ, SAHIP, dosyaJson } from "@/lib/dosya-api";

const sahipBul = (p: URLSearchParams | FormData) => {
  for (const [k, t] of Object.entries(SAHIP)) { const v = Number(p.get(k)); if (Number.isInteger(v) && v > 0) return { tur: t, id: v }; }
  return null;
};

/** Orijinal GET /api/files?offer_id=…&page&per_page&search&category → { data, total } */
export async function GET(req: Request) {
  const { u, r } = await apiUser();
  if (r) return r;
  if (u.kind !== "staff") return Response.json({ success: false, message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  const q = new URL(req.url).searchParams;
  const sahip = sahipBul(q);
  const F = schema.files;
  const sayfa = Math.max(1, Number(q.get("page")) || 1), adet = Math.min(100, Math.max(1, Number(q.get("per_page")) || 25));
  const ara = (q.get("search") ?? "").trim(), kat = KAT_BIZ[q.get("category") ?? ""];
  const kosul = and(eq(F.tenantId, u.tenantId), isNull(F.deletedAt),
    sahip ? and(eq(F.ownerType, sahip.tur), eq(F.ownerId, sahip.id)) : undefined,
    kat ? eq(F.category, kat) : undefined,
    ara ? or(ilike(F.name, `%${ara}%`), ilike(F.originalName, `%${ara}%`)) : undefined);
  const [[t], satirlar] = await Promise.all([
    db.select({ n: count() }).from(F).where(kosul),
    db.select({ f: F, uid: schema.users.id, uad: schema.users.name }).from(F).leftJoin(schema.users, eq(schema.users.id, F.uploadedBy))
      .where(kosul).orderBy(desc(F.createdAt), desc(F.id)).limit(adet).offset((sayfa - 1) * adet),
  ]);
  return Response.json({ success: true, data: satirlar.map((s) => dosyaJson(s.f, s.uid ? { id: s.uid, name: s.uad ?? "" } : null)), total: t.n, current_page: sayfa, per_page: adet });
}

/** Orijinal POST /api/files (multipart: file, name, description, category, is_public, offer_id…) */
export async function POST(req: Request) {
  const { u, r } = await apiUser();
  if (r) return r;
  if (u.kind !== "staff") return Response.json({ success: false, message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  const fd = await req.formData();
  const dosya = fd.get("file"), ad = String(fd.get("name") ?? "").trim();
  const hatalar: Record<string, string[]> = {};
  if (!isFile(dosya)) hatalar.file = ["Lütfen bir dosya seçin."];
  if (!ad) hatalar.name = ["Dosya adı zorunludur."];
  const sahip = sahipBul(fd);
  if (!sahip) hatalar.file = [...(hatalar.file ?? []), "Dosyanın ekleneceği kayıt bulunamadı."];
  if (Object.keys(hatalar).length || !isFile(dosya) || !sahip) return Response.json({ success: false, message: Object.values(hatalar)[0][0], errors: hatalar }, { status: 422 });
  try {
    const f = await storeFile({ tenantId: u.tenantId, file: dosya, ownerType: sahip.tur, ownerId: sahip.id, name: ad, category: KAT_BIZ[String(fd.get("category"))] ?? "other",
      description: String(fd.get("description") ?? "").trim() || null, isPublic: fd.get("is_public") === "1", uploadedBy: u.id });
    await audit({ tenantId: u.tenantId, entityType: sahip.tur, entityId: sahip.id, action: "file_uploaded", actorUserId: u.id, meta: { names: [dosya.name] } });
    return Response.json({ success: true, message: "Dosya başarıyla yüklendi.", data: dosyaJson(f, { id: u.id, name: u.name }) }, { status: 201 });
  } catch (e) {
    return Response.json({ success: false, message: e instanceof Error ? e.message : "Yüklenemedi." }, { status: 422 });
  }
}
