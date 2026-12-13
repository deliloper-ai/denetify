import "server-only";
import { nit } from "@/lib/nitelik";
/* Orijinal /api/roles uçları ve rol ekranlarına gömülen roleData / allPermissions.
   İzinler orijinaldeki sayısal kimlikle taşınır (IZIN_KIMLIK). */
import { and, asc, count, eq, ilike, isNull, ne, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";
import { IZIN_KIMLIK } from "@/lib/auth/izin-kimlik";

const R = schema.roles, RP = schema.rolePermissions, P = schema.permissions, Us = schema.users;
const lt = (d: Date) => d.toISOString().replace(/\.(\d{3})Z$/, ".$1000Z");
const benzer = (v: string) => `%${v.replace(/[\\%_]/g, (x) => "\\" + x)}%`;

type Izin = { id: number; name: string; slug: string; category: string };
let onbellek: { liste: Izin[]; slug: Map<string, Izin>; id: Map<number, Izin> } | null = null;

/** Orijinal allPermissions: orijinal sıra ve kimlikler; orijinalde olmayan yeni izinler sona, 1000+ kimlikle. */
export async function tumIzinler() {
  if (onbellek) return onbellek;
  const ad = new Map((await db.select({ k: P.key, n: P.name }).from(P)).map((r) => [r.k, r.n]));
  const liste: Izin[] = [];
  for (const [slug, id, category] of IZIN_KIMLIK) if (ad.has(slug)) liste.push({ id, name: ad.get(slug)!, slug, category });
  let ek = 1000;
  for (const [slug, n] of [...ad].sort(([a], [b]) => a.localeCompare(b))) if (!liste.some((x) => x.slug === slug)) liste.push({ id: ek++, name: n, slug, category: slug.split(".")[0] });
  onbellek = { liste, slug: new Map(liste.map((x) => [x.slug, x])), id: new Map(liste.map((x) => [x.id, x])) };
  return onbellek;
}

// Alt sorguda ${R.id} niteliksiz "id" olarak yazılır ve users.id'ye bağlanır: nit() ile "roles"."id"
const kullaniciSay = sql<number>`(select count(*)::int from ${Us} where ${Us.roleId} = ${nit(R.id)} and ${Us.deletedAt} is null)`;
const izinSay = sql<number>`(select count(*)::int from ${RP} where ${RP.roleId} = ${nit(R.id)})`;
const temel = (r: typeof R.$inferSelect) => ({
  id: r.id, name: r.name, slug: r.slug, description: r.description, is_default: r.isDefault, is_active: r.isActive,
  created_at: lt(r.createdAt), updated_at: lt(r.updatedAt),
});

export async function rolListe(T: number, q: Record<string, string>) {
  const start = Math.max(0, Number(q.start) || 0), length = Math.min(100, Math.max(1, Number(q.length) || 25));
  const s = (q["search[value]"] ?? "").trim();
  const taban = eq(R.tenantId, T);
  const k = and(taban, s ? or(ilike(R.name, benzer(s)), ilike(R.description, benzer(s))) : undefined,
    q.is_active === "1" || q.is_active === "0" ? eq(R.isActive, q.is_active === "1") : undefined);
  const [[{ t }], [{ f }], rows] = await Promise.all([
    db.select({ t: count() }).from(R).where(taban),
    db.select({ f: count() }).from(R).where(k),
    db.select({ r: R, u: kullaniciSay, p: izinSay }).from(R).where(k).orderBy(asc(R.id)).limit(length).offset(start),
  ]);
  return {
    status: "success", message: "Roller başarıyla listelendi",
    data: { data: rows.map(({ r, u, p }) => ({ ...temel(r), permissions_count: p, users_count: u })), recordsTotal: Number(t), recordsFiltered: Number(f), draw: Number(q.draw) || 0 },
  };
}

/** Sayfalara gömülen roleData: detay tam izin nesneleriyle + users_count, düzenle/kopya yalnız {id}. */
export async function rolSayfaVerisi(T: number, id: number, tur: "detay" | "form") {
  const [r] = await db.select().from(R).where(and(eq(R.id, id), eq(R.tenantId, T)));
  if (!r) return null;
  const iz = await tumIzinler();
  const anahtar = (await db.select({ k: RP.permissionKey }).from(RP).where(eq(RP.roleId, id))).map((x) => x.k).sort();
  const izinler = anahtar.map((k) => iz.slug.get(k)).filter((x): x is Izin => !!x);
  if (tur === "form") return { ...temel(r), deleted_at: null, permissions: izinler.map((x) => ({ id: x.id })) };
  const [{ u }] = await db.select({ u: kullaniciSay }).from(R).where(eq(R.id, id));
  return { ...temel(r), deleted_at: null, users_count: u, permissions: izinler };
}

type Govde = { name?: unknown; slug?: unknown; description?: unknown; is_active?: unknown; permissions?: unknown };

async function dogrula(T: number, g: Govde, haric?: number) {
  const errors: Record<string, string[]> = {};
  const ad = typeof g.name === "string" ? g.name.trim() : "";
  const slug = typeof g.slug === "string" ? g.slug.trim() : "";
  const aciklama = typeof g.description === "string" ? g.description.trim() : "";
  if (!ad) errors.name = ["Rol adı alanı zorunludur."];
  else if (ad.length > 255) errors.name = ["Rol adı en fazla 255 karakter olabilir."];
  if (!slug) errors.slug = ["Slug alanı zorunludur."];
  else if (slug.length > 64) errors.slug = ["Slug en fazla 64 karakter olabilir."];
  else if (!/^[a-z0-9_-]+$/.test(slug)) errors.slug = ["Slug yalnızca küçük harf, rakam, tire ve alt çizgi içerebilir."];
  else {
    const [d] = await db.select({ id: R.id }).from(R).where(and(eq(R.tenantId, T), eq(R.slug, slug), haric ? ne(R.id, haric) : undefined));
    if (d) errors.slug = ["Bu slug zaten kullanılıyor."];
  }
  const iz = await tumIzinler();
  const ham = g.permissions === undefined ? [] : g.permissions;
  const anahtar: string[] = [];
  if (!Array.isArray(ham)) errors.permissions = ["İzinler bir dizi olmalıdır."];
  else for (const [i, v] of ham.entries()) {
    const x = iz.id.get(Number(v));
    if (!x) { errors[`permissions.${i}`] = ["Seçilen izin geçersiz."]; break; }
    anahtar.push(x.slug);
  }
  if (Object.keys(errors).length) return { hata: { durum: 422, json: { success: false, message: Object.values(errors)[0][0], errors } } };
  return { veri: { name: ad, slug, description: aciklama || null, isActive: g.is_active === undefined ? true : !!g.is_active }, anahtar: [...new Set(anahtar)] };
}

const izinYaz = async (tx: Parameters<Parameters<typeof db.transaction>[0]>[0], id: number, anahtar: string[]) => {
  await tx.delete(RP).where(eq(RP.roleId, id));
  if (anahtar.length) await tx.insert(RP).values(anahtar.map((k) => ({ roleId: id, permissionKey: k })));
};

export async function rolEkle(T: number, userId: number, g: Govde) {
  const d = await dogrula(T, g);
  if (d.hata) return d.hata;
  const r = await db.transaction(async (tx) => {
    const [r] = await tx.insert(R).values({ tenantId: T, ...d.veri, scope: "staff" }).returning();
    await izinYaz(tx, r.id, d.anahtar);
    return r;
  });
  await audit({ tenantId: T, entityType: "role", entityId: r.id, action: "created", actorUserId: userId, after: { ...d.veri, permissions: d.anahtar } });
  return { durum: 201, json: { success: true, message: "Rol başarıyla oluşturuldu.", data: { ...temel(r), permissions_count: d.anahtar.length } } };
}

export async function rolGuncelle(T: number, userId: number, userRoleId: number | null, id: number, g: Govde) {
  const [once] = await db.select().from(R).where(and(eq(R.id, id), eq(R.tenantId, T)));
  if (!once) return { durum: 404, json: { success: false, message: "Rol bulunamadı." } };
  const d = await dogrula(T, g, id);
  if (d.hata) return d.hata;
  // kendi rolünü pasifleştirip kendini kilitlemeyi önle
  if (id === userRoleId) d.veri.isActive = true;
  const eski = (await db.select({ k: RP.permissionKey }).from(RP).where(eq(RP.roleId, id))).map((x) => x.k).sort();
  const r = await db.transaction(async (tx) => {
    const [r] = await tx.update(R).set(d.veri).where(eq(R.id, id)).returning();
    await izinYaz(tx, id, d.anahtar);
    return r;
  });
  await audit({ tenantId: T, entityType: "role", entityId: id, action: "updated", actorUserId: userId,
    before: { name: once.name, slug: once.slug, description: once.description, isActive: once.isActive, permissions: eski },
    after: { ...d.veri, permissions: [...d.anahtar].sort() } });
  return { durum: 200, json: { success: true, message: "Rol başarıyla güncellendi.", data: { ...temel(r), permissions_count: d.anahtar.length } } };
}

export async function rolSil(T: number, userId: number, id: number) {
  const [r] = await db.select().from(R).where(and(eq(R.id, id), eq(R.tenantId, T)));
  if (!r) return { durum: 404, json: { success: false, message: "Rol bulunamadı." } };
  if (r.isSystem) return { durum: 422, json: { success: false, message: "Sistem rolleri silinemez." } };
  const [{ n }] = await db.select({ n: count() }).from(Us).where(and(eq(Us.roleId, id), isNull(Us.deletedAt)));
  if (n > 0) return { durum: 422, json: { success: false, message: "Bu role atanmış kullanıcılar var. Önce kullanıcıları başka bir role taşıyın." } };
  await db.delete(R).where(eq(R.id, id));
  await audit({ tenantId: T, entityType: "role", entityId: id, action: "deleted", actorUserId: userId, before: { name: r.name, slug: r.slug } });
  return { durum: 200, json: { success: true, message: "Rol başarıyla silindi." } };
}

