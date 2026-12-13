import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { PortalSayfa } from "@/components/portal/sayfa";
import { PORTAL_CFG, PORTAL_RAPORLAR } from "@/components/portal/sablonlar";
import { doldur, e, jsJson } from "@/lib/portal/html";
import { firmaAdi } from "@/lib/portal/firma";
import { raporListe, raporOzeti } from "@/lib/portal/veri";

export const metadata: Metadata = { title: "Firmama Ait Raporlar" };

/** Orijinal /admin/my-reports: firmaya ait onaylı muayene raporları, özet kartları ve grafikler */
export default async function Page() {
  const u = await requirePerm("my_reports.view");
  const [ilkYuk, ozet, firma] = await Promise.all([raporListe(u, { start: "0", length: "25" }), raporOzeti(u), firmaAdi(u)]);
  return <PortalSayfa html={doldur(PORTAL_RAPORLAR, { CFG: jsJson({ ...PORTAL_CFG.raporlar, ilkYuk }), OZET: jsJson(ozet), FIRMA: e(firma) })} />;
}
