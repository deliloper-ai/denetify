import { requirePerm } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/page-header";
import { Designer } from "../designer";
import { designerOptions } from "../load";

export const metadata = { title: "Yeni Rapor Taslağı" };

export default async function Page() {
  const user = await requirePerm("report_templates.create");
  return (
    <>
      <PageHeader title="Yeni rapor taslağı" crumbs={[{ label: "Rapor Taslakları", href: "/admin/report-templates" }, { label: "Yeni" }]} />
      <Designer {...await designerOptions(user.tenantId)} />
    </>
  );
}
