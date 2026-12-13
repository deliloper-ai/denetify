import "server-only";
import { and, eq, gte, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { localDate } from "@/lib/utils";
import { hatirlatmalar, TUR_ADLARI } from "@/lib/takvim";
import { ayarDegerleri } from "@/lib/system-settings";

/* Orijinaldeki günlük hatırlatma bildirimleri (group "reminder"):
   "İş Emri Teslimi Hatırlatması" — "IE.26.00001 — FİRMA — 3 gün gecikti (08.12.2026)"
   "Yazılacak Rapor Hatırlatması" — "4 kayıt için vade yaklaşıyor. En yakını: M.26.00001 — FİRMA — 3 gün gecikti."
   Orijinal bunları zamanlanmış görevle üretir; burada zil listesi ilk açıldığında kullanıcı başına günde bir kez üretilir. */

type U = { id: number; tenantId: number; name: string; can: (k: string) => boolean };
const N = schema.notifications;
// Sıra = ekleme sırası; zil en son ekleneni üstte gösterir (orijinalde rapor hatırlatması iş emrininkinin üstünde).
const LISTE_URL: Record<string, string> = { work_order_due: "/admin/work-orders", offer_decision: "/admin/offers", next_inspection: "/admin/reports", report_pending: "/admin/reports" };
const trTarih = (t: string) => `${t.slice(8, 10)}.${t.slice(5, 7)}.${t.slice(0, 4)}`;
const durum = (k: number) => (k === 0 ? "bugün" : k < 0 ? `${-k} gün gecikti` : `${k} gün kaldı`);
const sayilar = (s: string | null | undefined) => (s ?? "").split(",").map((x) => parseInt(x.trim(), 10)).filter((n) => n >= 0);
const gunBasi = (t: string) => new Date(t + "T00:00:00+03:00");
const islenen = new Map<string, string>();

export async function gunlukHatirlatmalar(u: U) {
  const bugun = localDate(), anahtar = `${u.tenantId}:${u.id}`;
  if (islenen.get(anahtar) === bugun) return;
  islenen.set(anahtar, bugun);
  const a = await ayarDegerleri(u.tenantId);
  if (a.reminder_inapp_enabled === "0") return;
  const gecikmis = a.reminder_include_overdue !== "0", tekrar = Math.max(1, Number(a.reminder_repeat_days) || 7);
  const turler = Object.keys(LISTE_URL).filter((t) => a[`reminder_${t}_enabled`] !== "0");
  if (!turler.length) return;
  const esik = Object.fromEntries(turler.map((t) => [t, sayilar(a[`reminder_${t}_thresholds`])]));
  const enUzak = Math.max(0, ...turler.flatMap((t) => esik[t]));
  const bit = new Date(Date.parse(bugun + "T00:00:00Z") + enUzak * 864e5).toISOString().slice(0, 10);
  const hepsi = (await hatirlatmalar(u, null, bit, () => null, null)).filter((h) => turler.includes(h.tur));
  const tetik = (h: (typeof hepsi)[number]) => h.kalan_gun === 0 || esik[h.tur].includes(h.kalan_gun) || (gecikmis && h.gecikmis && -h.kalan_gun <= tekrar);
  const yeni: { title: string; body: string; url: string; level: string }[] = [];
  for (const tur of turler) {
    const l = hepsi.filter((h) => h.tur === tur && (h.kalan_gun >= 0 ? h.kalan_gun <= Math.max(0, ...esik[tur]) : gecikmis && h.gecikmis)).sort((x, y) => x.kalan_gun - y.kalan_gun);
    if (!l.length) continue;
    const title = `${TUR_ADLARI[tur]} Hatırlatması`;
    if (l.length > 1 && tur === "report_pending") {
      const e = l[0];
      if (!l.some(tetik)) continue;
      yeni.push({ title, body: `${l.length} kayıt için vade yaklaşıyor. En yakını: ${e.baslik} — ${durum(e.kalan_gun)}.`, url: LISTE_URL[tur], level: e.kalan_gun < 0 ? "warning" : "info" });
    } else for (const h of l.filter(tetik))
      yeni.push({ title, body: `${h.baslik} — ${durum(h.kalan_gun)} (${trTarih(h.tarih)})`, url: h.url, level: h.kalan_gun < 0 ? "warning" : "info" });
  }
  if (!yeni.length) return;
  const var_ = await db.select({ title: N.title, url: N.url }).from(N)
    .where(and(eq(N.tenantId, u.tenantId), eq(N.userId, u.id), eq(N.type, "reminder"), gte(N.createdAt, gunBasi(bugun)), inArray(N.title, [...new Set(yeni.map((y) => y.title))])));
  const eklenecek = yeni.filter((y) => !var_.some((v) => v.title === y.title && v.url === y.url));
  if (eklenecek.length) await db.insert(N).values(eklenecek.map((y) => ({ tenantId: u.tenantId, userId: u.id, type: "reminder", level: y.level, title: y.title, body: y.body, url: y.url })));
}
