import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { loadReport } from "@/lib/reports";
import { staffOptions } from "@/lib/queries";
import { PageHeader } from "@/components/ui/page-header";
import { ExternalPdfForm } from "./pdf-form";

export default async function Page({ params }: PageProps<"/admin/reports/[id]/external-pdf">) {
  const user = await requirePerm("reports.upload_external_pdf");
  const id = Number((await params).id);
  const d = await loadReport({ id, tenantId: user.tenantId });
  if (!d) notFound();
  return (
    <>
      <PageHeader title={`${d.r.no} — Dış Kaynak PDF Yükle`} crumbs={[{ label: "Raporlar", href: "/admin/reports" }, { label: d.r.no, href: `/admin/reports/${id}` }, { label: "PDF yükle" }]} />
      <ExternalPdfForm id={id} approvers={(await staffOptions(user.tenantId)).filter((s) => s.value !== user.id)} mustApprove={!user.can("reports.upload_external_pdf_approved")} />
    </>
  );
}
