import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { PortalSayfa } from "@/components/portal/sayfa";
import { firmaBilgilerimHtml } from "@/lib/portal/detay";
import { anaFirma, sektorAdi, subeler } from "@/lib/portal/firma";

export const metadata: Metadata = { title: "Firma Bilgilerim" };

/** Orijinal /admin/my-company: yetkilinin bağlı olduğu firmaların salt okunur bilgileri */
export default async function Page({ searchParams }: PageProps<"/admin/my-company">) {
  const u = await requirePerm("companies.view_own");
  const { tumu, ana } = await anaFirma(u);
  const istenen = String((await searchParams).firma ?? "");
  const secili = tumu.find((c) => String(c.id) === istenen) ?? ana;
  if (!secili) return <PortalSayfa html={'<div class="bg-surface-0 shadow rounded-lg p-6 text-sm text-text-muted">Hesabınıza bağlı firma bulunamadı.</div>'} />;
  const [sektor, sb] = await Promise.all([sektorAdi(secili.sectorId), subeler(u, secili.id)]);
  return <PortalSayfa html={firmaBilgilerimHtml(secili, tumu, sektor, sb)} />;
}
