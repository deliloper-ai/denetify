import "server-only";
import path from "node:path";

/* Orijinal /api/files biçimi: çoğul kategori anahtarları, uzantı olarak file_type, "1,2 MB" biçiminde boyut */
export const KAT_ORJ: Record<string, string> = { document: "documents", image: "images", contract: "contracts", certificate: "certificates", report: "reports", other: "other" };
export const KAT_BIZ: Record<string, string> = Object.fromEntries(Object.entries(KAT_ORJ).map(([a, b]) => [b, a]));
/* ?offer_id=… gibi sahip anahtarları → files.owner_type */
export const SAHIP: Record<string, string> = { offer_id: "offer", company_id: "company", work_order_id: "work_order", report_id: "report", device_id: "device", vehicle_id: "vehicle", user_id: "user" };

export function boyut(n: number | null) {
  const b = n ?? 0;
  if (b >= 1073741824) return `${(b / 1073741824).toFixed(2)} GB`;
  if (b >= 1048576) return `${(b / 1048576).toFixed(2)} MB`;
  if (b >= 1024) return `${(b / 1024).toFixed(2)} KB`;
  return `${b} bytes`;
}
type Satir = { id: number; name: string; originalName: string | null; category: string | null; size: number | null; description: string | null; isPublic: boolean; createdAt: Date };
export const dosyaJson = (f: Satir, kullanici: { id: number; name: string } | null) => ({
  id: f.id, name: f.name, file_name: f.originalName ?? f.name, file_type: path.extname(f.originalName ?? f.name).slice(1).toLowerCase(),
  category: KAT_ORJ[f.category ?? "other"] ?? "other", size: f.size ?? 0, formatted_size: boyut(f.size), description: f.description, is_public: f.isPublic,
  user: kullanici, created_at: f.createdAt.toISOString().replace(/\.\d{3}Z$/, ".000000Z"), view_url: `/files/${f.id}?inline=1`,
});
