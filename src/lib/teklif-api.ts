import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CurrentUser } from "@/lib/auth/session";
type SessionUser = NonNullable<CurrentUser>;

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("tr-TR", { ...o, timeZone: "Europe/Istanbul" });
const g = fmt({ day: "2-digit", month: "2-digit", year: "numeric" });
const gs = fmt({ day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
/** Orijinal API tarih biçimleri: "07.12.2026" ve "07.12.2026 15:13" */
export const trGun = (d: Date | string | null) => (d ? g.format(typeof d === "string" ? new Date(`${d}T12:00:00+03:00`) : d) : null);
export const trGunSaat = (d: Date | null) => (d ? gs.format(d).replace(",", "") : null);

/** Teklifi kiracı ve görme yetkisine göre bulur (view_own: yalnız hazırladığı teklifler) */
export async function teklifBul(u: SessionUser, id: number) {
  if (!Number.isInteger(id) || id <= 0) return null;
  const [o] = await db.select().from(schema.offers).where(and(eq(schema.offers.id, id), eq(schema.offers.tenantId, u.tenantId), isNull(schema.offers.deletedAt)));
  if (!o || (!u.can("offers.view") && o.preparedBy !== u.id)) return null;
  return o;
}
export const yok = () => Response.json({ success: false, message: "Teklif bulunamadı." }, { status: 404 });
/** DataTables sorgu parametreleri */
export const dt = (req: Request) => {
  const q = new URL(req.url).searchParams;
  return { q, start: Math.max(0, Number(q.get("start")) || 0), length: Math.min(100, Math.max(1, Number(q.get("length")) || 25)), ara: (q.get("search[value]") ?? "").trim(), draw: Number(q.get("draw")) || 1 };
};
