import type { Metadata } from "next";
import { KirintiAdi } from "@/components/shell/kirinti";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { companyDetail } from "@/lib/company-detail";
import { Crumbs } from "@/components/ui/page-header";
import { CompanyDetailView } from "./detail";

export const metadata: Metadata = { title: "Firma Detayı" };

/** Orijinal /admin/companies/{id} — başlık kartı + 7 sekme + şube/dosya pencereleri (?active_tab=) */
export default async function Page({ params, searchParams }: PageProps<"/admin/companies/[id]">) {
  const user = await requirePerm("companies.view");
  const d = await companyDetail(user.tenantId, Number((await params).id));
  if (!d) notFound();
  const tab = String((await searchParams).active_tab ?? "info");
  return (
    <>
      <Crumbs items={[{ label: "Firmalar", href: "/admin/companies", muted: true }, { label: d.company.name }]} />
      <KirintiAdi ad={d.company.name} />
      <CompanyDetailView key={tab} d={d} initialTab={tab} />
    </>
  );
}
