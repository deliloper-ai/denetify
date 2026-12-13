import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { requirePerm } from "@/lib/auth/session";
import { mergeDesign, type Question, type TemplateSchema } from "@/lib/report-template/types";
import { companyProfile } from "@/lib/settings";
import { localDate } from "@/lib/utils";
import { ReportDocument } from "@/components/reports/report-document";
import { loadTemplate } from "@/app/(app)/admin/report-templates/load";
import { PrintBar } from "../../print-button";

export const metadata = { title: "Rapor taslağı önizleme" };

/** Önizlemenin dolu görünmesi için örnek cevaplar */
function sample(s: TemplateSchema) {
  const a: Record<string, unknown> = {};
  const val = (q: Question) =>
    q.type === "pass_fail" ? { v: "Uygun" } : q.type === "number" ? 12.5 : q.type === "choice" ? (q.options?.[0] ?? "") : q.type === "long_text" ? "<p>Örnek açıklama</p>" : q.presetAnswer || "Örnek";
  for (const sec of s.sections) {
    if (sec.kind === "text") a[sec.id] = sec.defaultHtml || "<p>Örnek not metni.</p>";
    for (const c of sec.categories) {
      if (c.layout === "table") a[c.id] = [0, 1].map(() => Object.fromEntries(c.questions.map((q) => [q.id, val(q)])));
      else for (const q of c.questions) a[q.id] = val(q);
    }
  }
  return a;
}

export default async function Page({ params }: PageProps<"/print/report-templates/[id]">) {
  const user = await requirePerm("report_templates.view");
  const r = await loadTemplate(user.tenantId, Number((await params).id));
  if (!r) notFound();
  const { t } = r;
  const profile = await companyProfile(user.tenantId);
  return (
    <>
      <PrintBar title={`Önizleme — ${t.name} (kaydedilmiş taslak)`} />
      <ReportDocument design={mergeDesign(t.draftDesign)} schema={t.draftSchema} answers={sample(t.draftSchema)} profile={profile}
        logoUrl={profile.logoFileId ? `/files/${profile.logoFileId}?inline=1` : null}
        qrDataUrl={await QRCode.toDataURL("https://ornek/verify?code=ORNEK", { margin: 0, width: 160 })} verifyCode="ÖRNEK"
        meta={{ no: "M.26.00000", title: t.name, formNo: t.formNo, controlFormNo: t.controlFormNo, companyName: "Örnek Firma A.Ş.", companyAddress: "Örnek Mah. 1. Cad. No:1, Gebze / Kocaeli",
          inspectionAddress: "Örnek Mah. 1. Cad. No:1, Gebze / Kocaeli", workOrderNo: "IE.26.00000", inspectionAt: new Date(), reportDate: localDate(), nextInspectionDate: localDate(new Date(), 365) }}
        inspector={{ name: "Muayene Personeli", regNo: "12345" }} approver={{ name: "Onaylayıcı" }} status="completed" result="suitable" />
    </>
  );
}
