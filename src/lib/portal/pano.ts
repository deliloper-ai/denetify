import "server-only";
import type { CurrentUser } from "@/lib/auth/session";
import { PORTAL_PANO } from "@/components/portal/sablonlar";
import { localDate } from "@/lib/utils";
import { panoRolSatiri } from "./detay";
import { doldur, e, uzunTarih } from "./html";
import { isEmriSatirlari, raporSatirlari, teklifSatirlari } from "./veri";

/** Orijinal firma yetkilisi /dashboard gövdesi: karşılama, /api/my-dashboard kartları ve rol widget'ları */
export async function portalPanoHtml(u: NonNullable<CurrentUser>) {
  const [ie, tk, rp] = await Promise.all([
    u.can("widget.company_work_orders") ? isEmriSatirlari(u) : null,
    u.can("widget.company_pending_offers") ? teklifSatirlari(u) : null,
    u.can("widget.company_recent_reports") ? raporSatirlari(u) : null,
  ]);
  const bugun = new Date(), gun = (bugun.getDay() + 6) % 7;
  const haftaBasi = localDate(new Date(bugun.getFullYear(), bugun.getMonth(), bugun.getDate() - gun)), ay = localDate().slice(0, 7);
  const rol = panoRolSatiri({
    isEmri: ie && { acik: ie.filter((w) => w.durum === "pending").length, buHafta: ie.filter((w) => (w.tarih_iso ?? "") >= haftaBasi).length, buAyBiten: ie.filter((w) => w.durum === "completed" && (w.tarih_iso ?? "").startsWith(ay)).length, toplam: ie.length },
    bekleyen: tk && tk.filter((o) => o.durum === "sent" && !o.is_expired).map((o) => ({ id: o.id, no: o.no, tutar: o.tutar, gecerlilik: o.valid_until ?? "" })),
    raporlar: rp && rp.slice(0, 5).map((r) => ({ id: r.id, no: r.no, hizmet: r.hizmet, sonuc: r.sonuc, tarih: r.tarih ?? "" })),
  });
  return doldur(PORTAL_PANO, { TARIH: uzunTarih(), HOSGELDIN: e(`Hoş Geldiniz, ${u.name}`), ROL_SATIRI: rol });
}
