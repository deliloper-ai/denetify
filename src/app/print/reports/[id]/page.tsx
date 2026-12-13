import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { loadReport, reportDocProps } from "@/lib/reports";
import { appUrl } from "@/lib/mail";
import { audit } from "@/lib/audit";
import { ReportDocument } from "@/components/reports/report-document";
import { PrintBar } from "../../print-button";

export const metadata = { title: "Rapor PDF" };

export default async function Page({ params }: PageProps<"/print/reports/[id]">) {
  const user = await requireUser();
  const id = Number((await params).id);
  const d = await loadReport({ id, tenantId: user.tenantId });
  if (!d) notFound();
  const company = user.kind === "company";
  const allowed = company ? d.r.companyId === user.companyId && user.can("my_reports.view") && d.r.status === "completed"
    : user.can("reports.view") || user.can("reports.download") || d.r.assignedUserId === user.id || d.r.approverUserId === user.id;
  if (!allowed) notFound();
  await audit({ tenantId: user.tenantId, entityType: "report", entityId: id, action: company ? "downloaded" : "pdf_opened", actorUserId: user.id, actorType: company ? "customer" : "user" });
  const props = await reportDocProps(d, appUrl((await headers()).get("host")));
  return (<><PrintBar title={`${d.r.no} — ${d.company.name}`} /><ReportDocument {...props} /></>);
}
