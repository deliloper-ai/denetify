import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { PortalSayfa } from "@/components/portal/sayfa";
import { PORTAL_CFG, PORTAL_TEKLIFLER } from "@/components/portal/sablonlar";
import { doldur, jsJson } from "@/lib/portal/html";
import { teklifListe } from "@/lib/portal/veri";

export const metadata: Metadata = { title: "Tekliflerim" };

/** Orijinal /admin/my-offers: firma yetkilisine gönderilen teklifler (portal liste bileşeni) */
export default async function Page() {
  const u = await requirePerm("offers.view_own");
  const ilkYuk = await teklifListe(u, { start: "0", length: "25" });
  return <PortalSayfa html={doldur(PORTAL_TEKLIFLER, { CFG: jsJson({ ...PORTAL_CFG.teklifler, ilkYuk }) })} />;
}
