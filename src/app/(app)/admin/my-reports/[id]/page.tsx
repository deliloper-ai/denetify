import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { PortalSayfa } from "@/components/portal/sayfa";
import { KirintiAdi } from "@/components/shell/kirinti";
import { PORTAL_RAPOR_ITIRAZ } from "@/components/portal/sablonlar";
import { raporDetayHtml } from "@/lib/portal/detay";
import { doldur } from "@/lib/portal/html";
import { itirazAcilabilir, portalRapor, raporItirazlari } from "@/lib/portal/rapor";
import { kalanGun, raporTarihi, trTarih } from "@/lib/portal/veri";
import { localDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Rapor Detayı" };

/** Orijinal /admin/my-reports/{id}: rapor özeti, ekipman/vade, PDF bağlantıları ve itiraz penceresi */
export default async function Page({ params }: PageProps<"/admin/my-reports/[id]">) {
  const u = await requirePerm("my_reports.view");
  const row = await portalRapor(u, Number((await params).id));
  if (!row) notFound();
  const { r } = row;
  const itirazlar = await raporItirazlari(u, r.id);
  const tarih = raporTarihi(r);
  return <><KirintiAdi ad={r.no} /><PortalSayfa html={raporDetayHtml({
    id: r.id, no: r.no, firma: row.firma, sonuc: r.result, tarih: trTarih(tarih) ?? "", hizmet: row.hizmet, dolduran: row.dolduran ?? "-",
    seri: r.equipmentSerial, yer: r.equipmentLocation, sonraki: trTarih(r.nextInspectionDate), kalan: r.nextInspectionDate ? kalanGun(r.nextInspectionDate) : null,
    token: r.publicToken, itirazEdebilir: u.can("my_reports.appeal") && itirazAcilabilir(r.result, itirazlar),
    itirazlar: itirazlar.map(({ a, kanitlar }) => ({ id: a.id, durum: a.status, gerekce: a.reason, yanit: a.response, tarih: trTarih(localDate(a.createdAt)) ?? "", kanitlar: kanitlar.map((k) => ({ sira: k.sira, ad: k.ad ?? `Kanıt ${k.sira}` })) })),
  }, doldur(PORTAL_RAPOR_ITIRAZ, { ID: String(r.id) }))} /></>;
}
