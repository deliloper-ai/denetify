import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { appealGet } from "@/lib/appeals";
import { Crumbs } from "@/components/ui/page-header";
import { AppealDetail } from "./detail";

export const metadata = { title: "Rapor İtirazı" };

/** /admin/report-appeals/{id} — listedeki "İncele" bağlantısı */
export default async function Page({ params }: PageProps<"/admin/report-appeals/[id]">) {
  const user = await requirePerm("reports.handle_appeal");
  const a = await appealGet(user, Number((await params).id));
  if (!a) notFound();
  return <><Crumbs items={[{ label: "Rapor İtirazları", href: "/admin/report-appeals", muted: true }, { label: a.report.report_number || `#${a.report_id}` }]} /><AppealDetail init={JSON.parse(JSON.stringify(a))} /></>;
}
