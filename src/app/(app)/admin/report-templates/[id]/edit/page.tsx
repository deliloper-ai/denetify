import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/page-header";
import { mergeDesign } from "@/lib/report-template/types";
import { Designer } from "../../designer";
import { designerOptions, loadTemplate } from "../../load";

export const metadata = { title: "Rapor Taslağı Düzenle" };

export default async function Page({ params, searchParams }: PageProps<"/admin/report-templates/[id]/edit">) {
  const saveAs = (await searchParams).save_as === "1";
  const user = await requirePerm(saveAs ? "report_templates.create" : "report_templates.update");
  const id = Number((await params).id);
  const r = await loadTemplate(user.tenantId, id);
  if (!r) notFound();
  const { t } = r;
  return (
    <>
      <PageHeader title={`${t.name} — ${saveAs ? "Farklı Kaydet" : "Düzenle"}`} crumbs={[{ label: "Rapor Taslakları", href: "/admin/report-templates" }, { label: t.name }]}
        actions={<a href={`/print/report-templates/${id}`} target="_blank" className="btn-secondary">Önizle</a>} />
      <Designer key={`${id}${saveAs}`} saveAs={saveAs} {...await designerOptions(user.tenantId)} init={{
        id, name: t.name, inspectionType: t.inspectionType, description: t.description, formNo: t.formNo, controlFormNo: t.controlFormNo,
        schema: t.draftSchema, design: mergeDesign(t.draftDesign),
        deviceIds: r.deviceIds, documentationIds: r.documentationIds, hasExcel: !!t.excelFileId, version: saveAs ? null : r.version,
      }} />
    </>
  );
}
