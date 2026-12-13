import "server-only";
import { nit } from "@/lib/nitelik";
/* Orijinal /api/documentations uçları: liste ({success, data:[...], pagination}), ekle (multipart), sil.
   Liste yanıtındaki `data` dizi olduğundan orijinal tag-multi-select de aynı ucu kullanır. */
import { and, inArray, asc, count, desc, eq, ilike, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";
import { isFile, storeFile } from "@/lib/storage";

const Dk = schema.documentations, F = schema.files, A = schema.auditLogs, U = schema.users;
export const TIP_TR = { standard: "Standart", instruction: "Talimat", procedure: "Prosedür", other: "Diğer" } as const;
const TR_TIP = Object.fromEntries(Object.entries(TIP_TR).map(([k, v]) => [v, k])) as Record<string, keyof typeof TIP_TR>;
const lt = (d: Date) => d.toISOString().replace(/\.(\d{3})Z$/, ".$1000Z");
const benzer = (v: string) => `%${v.replace(/[\\%_]/g, (x) => "\\" + x)}%`;

export async function dokumanListe(T: number, q: Record<string, string>) {
  const per = Math.min(100, Math.max(1, Number(q.per_page) || 25)), page = Math.max(1, Number(q.page) || 1);
  const s = (q.search ?? "").trim();
  const k = and(eq(Dk.tenantId, T), isNull(Dk.deletedAt), s ? ilike(Dk.name, benzer(s)) : undefined,
    TR_TIP[q.type ?? ""] ? eq(Dk.type, TR_TIP[q.type]) : undefined, q.is_active === "1" || q.is_active === "0" ? eq(Dk.isActive, q.is_active === "1") : undefined,
    // rapor formu: ?ids=1,2 (kayıtlı seçimler)
    q.ids ? inArray(Dk.id, q.ids.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0).concat(0)) : undefined);
  // oluşturan: kaydın "created" denetim kaydındaki kullanıcı
  const olusturan = sql<string | null>`(select ${U.name} from ${A} join ${U} on ${U.id} = ${A.actorUserId} where ${A.entityType} = 'documentation' and ${A.entityId} = ${nit(Dk.id)} and ${A.action} = 'created' order by ${A.id} limit 1)`;
  const [[{ n }], rows] = await Promise.all([
    db.select({ n: count() }).from(Dk).where(k),
    db.select({ d: Dk, dosya: F.originalName, dosyaAd: F.name, olusturan }).from(Dk).leftJoin(F, eq(F.id, Dk.fileId)).where(k)
      .orderBy(q.search !== undefined && q.page === undefined ? asc(Dk.name) : desc(Dk.createdAt)).limit(per).offset((page - 1) * per),
  ]);
  const total = Number(n);
  return {
    success: true,
    data: rows.map(({ d, dosya, dosyaAd, olusturan: o }) => ({
      id: d.id, name: d.name, type: TIP_TR[d.type], description: d.description, is_active: d.isActive,
      file_name: d.fileId ? dosya ?? dosyaAd : null, download_url: d.fileId ? `/files/${d.fileId}` : null, upload_status: d.fileId ? "completed" : null,
      creator: o ? { name: o } : null, created_at: lt(d.createdAt), updated_at: lt(d.updatedAt),
    })),
    pagination: { current_page: page, last_page: Math.max(1, Math.ceil(total / per)), per_page: per, total },
  };
}

export async function dokumanEkle(T: number, userId: number, fd: FormData | null) {
  const errors: Record<string, string[]> = {};
  const ad = String(fd?.get("name") ?? "").trim();
  if (!ad) errors.name = ["Dokümantasyon adı zorunludur."];
  else if (ad.length > 255) errors.name = ["Dokümantasyon adı en fazla 255 karakter olabilir."];
  const tip = TR_TIP[String(fd?.get("type") ?? "")];
  if (!tip) errors.type = ["Geçerli bir tip seçin."];
  const dosya = fd?.get("file") ?? null;
  if (isFile(dosya)) {
    if (dosya.size > 10 * 1024 * 1024) errors.file = ["Dosya boyutu 10MB'dan küçük olmalıdır."];
    else if (!/\.(pdf|docx?|xlsx?|pptx?|txt|jpe?g|png)$/i.test(dosya.name)) errors.file = ["Desteklenmeyen dosya türü."];
  }
  if (Object.keys(errors).length) return { durum: 422, json: { success: false, message: Object.values(errors)[0][0], errors } };
  const aciklama = String(fd?.get("description") ?? "").trim() || null;
  const [r] = await db.insert(Dk).values({ tenantId: T, name: ad, type: tip, description: aciklama, isActive: String(fd?.get("is_active")) === "1" }).returning({ id: Dk.id });
  if (isFile(dosya)) {
    const f = await storeFile({ tenantId: T, file: dosya, ownerType: "documentation", ownerId: r.id, category: "document", uploadedBy: userId });
    await db.update(Dk).set({ fileId: f.id }).where(eq(Dk.id, r.id));
  }
  await audit({ tenantId: T, entityType: "documentation", entityId: r.id, action: "created", actorUserId: userId });
  return { durum: 201, json: { success: true, message: "Dokümantasyon başarıyla oluşturuldu.", data: { id: r.id } } };
}

export async function dokumanSil(T: number, userId: number, id: number) {
  const [r] = await db.update(Dk).set({ deletedAt: new Date() }).where(and(eq(Dk.id, id), eq(Dk.tenantId, T), isNull(Dk.deletedAt))).returning({ id: Dk.id });
  if (!r) return { durum: 404, json: { success: false, message: "Dokümantasyon bulunamadı." } };
  await audit({ tenantId: T, entityType: "documentation", entityId: id, action: "deleted", actorUserId: userId });
  return { durum: 200, json: { success: true, message: "Dokümantasyon başarıyla silindi." } };
}
