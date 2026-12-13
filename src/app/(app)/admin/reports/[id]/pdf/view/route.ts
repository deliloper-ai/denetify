import { reportPdfResponse } from "@/lib/report-pdf";

/** Rapor detayındaki PDF görüntüleyici (inline) */
export async function GET(req: Request, ctx: RouteContext<"/admin/reports/[id]/pdf/view">) {
  return reportPdfResponse(req, Number((await ctx.params).id), true);
}
