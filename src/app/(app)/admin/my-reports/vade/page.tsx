import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { PortalSayfa } from "@/components/portal/sayfa";
import { PORTAL_CFG, PORTAL_VADE } from "@/components/portal/sablonlar";
import { doldur, e, jsJson } from "@/lib/portal/html";
import { firmaAdi } from "@/lib/portal/firma";
import { vadeListe } from "@/lib/portal/veri";

export const metadata: Metadata = { title: "Vade Takvimi" };

/** Orijinal /admin/my-reports/vade: onaylı raporlardaki sonraki muayene tarihleri */
export default async function Page() {
  const u = await requirePerm("my_reports.vade");
  const [ilkYuk, firma] = await Promise.all([vadeListe(u, { start: "0", length: "25" }), firmaAdi(u)]);
  return <PortalSayfa html={doldur(PORTAL_VADE, { CFG: jsJson({ ...PORTAL_CFG.vade, ilkYuk }), OZET: jsJson(ilkYuk.ozet), FIRMA: e(firma) })} />;
}
