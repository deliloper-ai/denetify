import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { PortalSayfa } from "@/components/portal/sayfa";
import { PORTAL_CFG, PORTAL_IS_EMIRLERI } from "@/components/portal/sablonlar";
import { doldur, e, jsJson } from "@/lib/portal/html";
import { firmaAdi } from "@/lib/portal/firma";
import { isEmriSatirlari } from "@/lib/portal/veri";
import { localDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Firmama Ait İş Emirleri" };

const AY = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

/** Orijinal /admin/my-work-orders: özet kartları + son 6 ay trendi + liste (ilk yük istemciden, orijinaldeki gibi) */
export default async function Page() {
  const u = await requirePerm("my_work_orders.view");
  const [rows, firma] = await Promise.all([isEmriSatirlari(u), firmaAdi(u)]);
  const buAy = localDate().slice(0, 7);
  const aylar = Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5 + i); return { k: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, ad: `${AY[d.getMonth()]} ${d.getFullYear()}` }; });
  const html = doldur(PORTAL_IS_EMIRLERI, {
    CFG: jsJson({ ...PORTAL_CFG.isEmirleri, ilkYuk: null }), FIRMA: e(firma),
    TOPLAM: String(rows.length), BU_AY: String(rows.filter((r) => (r.tarih_iso ?? "").startsWith(buAy)).length),
    TAMAM: String(rows.filter((r) => r.durum === "completed").length), DEVAM: String(rows.filter((r) => r.durum === "pending").length),
    ETIKET: JSON.stringify(aylar.map((a) => a.ad)).replace(/[\u0080-￿]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0")),
    VERI: JSON.stringify(aylar.map((a) => rows.filter((r) => (r.tarih_iso ?? "").startsWith(a.k)).length)),
  });
  return <PortalSayfa html={html} />;
}
