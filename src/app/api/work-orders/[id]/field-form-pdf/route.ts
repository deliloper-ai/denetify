import { getCurrentUser } from "@/lib/auth/session";
import { htmlToPdf, pdfResponse } from "@/lib/pdf";
import { woFieldFormHtml } from "@/lib/wo-pdf";

export async function GET(_req: Request, ctx: RouteContext<"/api/work-orders/[id]/field-form-pdf">) {
  const user = await getCurrentUser();
  if (!user || !(user.can("work_orders.view") || user.can("work_orders.view_own"))) return Response.json({ message: "Yetkisiz" }, { status: 403 });
  const doc = await woFieldFormHtml(user.tenantId, Number((await ctx.params).id));
  if (!doc) return Response.json({ message: "İş emri bulunamadı." }, { status: 404 });
  try { return pdfResponse(await htmlToPdf(doc.html), `${doc.no}-saha-formu.pdf`); }
  catch (e) { console.error("PDF üretilemedi", e); return Response.json({ message: "PDF oluşturulamadı." }, { status: 500 }); }
}
