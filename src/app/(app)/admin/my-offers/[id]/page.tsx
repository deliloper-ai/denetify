import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { PortalSayfa } from "@/components/portal/sayfa";
import { KirintiAdi } from "@/components/shell/kirinti";
import { PORTAL_TEKLIF_KARAR } from "@/components/portal/sablonlar";
import { teklifDetayHtml } from "@/lib/portal/detay";
import { portalTeklif } from "@/lib/portal/teklif";
import { tl, trTarih } from "@/lib/portal/veri";
import { localDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Teklif Detayı" };

/** Orijinal /admin/my-offers/{id}: teklif özeti, karar kutusu ve PDF önizlemesi */
export default async function Page({ params }: PageProps<"/admin/my-offers/[id]">) {
  const u = await requirePerm("offers.view_own");
  const t = await portalTeklif(u, Number((await params).id));
  if (!t) notFound();
  const { o, firma, hazirlayan } = t;
  const durum = o.status === "sent" && o.validUntil < localDate() ? "expired" : o.status;
  const karar = durum === "sent";
  return <><KirintiAdi ad={o.no} /><PortalSayfa html={teklifDetayHtml({
    id: o.id, no: o.no, durum, firma, toplam: tl(o.total), araToplam: tl(o.subtotal), tarih: trTarih(o.offerDate) ?? "", gecerlilik: trTarih(o.validUntil) ?? "",
    hazirlayan: hazirlayan ?? "-", onaylayabilir: karar && u.can("offers.approve_own"), reddedebilir: karar && u.can("offers.reject_own"),
  }, PORTAL_TEKLIF_KARAR)} /></>;
}
