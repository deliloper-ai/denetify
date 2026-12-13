import { reportPdfResponse } from "@/lib/report-pdf";

/** Orijinal adres: /admin/reports/{id}/download-pdf → sunucuda üretilen rapor PDF'i (ek olarak indirilir) */
export async function GET(req: Request, ctx: RouteContext<"/admin/reports/[id]/download-pdf">) {
  return reportPdfResponse(req, Number((await ctx.params).id), false);
}
