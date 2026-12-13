import { getCurrentUser } from "@/lib/auth/session";
import { appUrl } from "@/lib/mail";
import { offerPdfHtml } from "@/lib/offer-pdf";
import { htmlToPdf, pdfResponse } from "@/lib/pdf";
import { portalTeklif } from "@/lib/portal/teklif";

/** Orijinal /admin/my-offers/{id}/pdf/download: yalnız yetkilinin firmasına ait teklifin PDF'i */
export async function GET(req: Request, ctx: RouteContext<"/admin/my-offers/[id]/pdf/download">) {
  const user = await getCurrentUser();
  if (!user || !user.can("offers.view_own")) return Response.json({ message: "Yetkisiz" }, { status: 403 });
  const t = await portalTeklif(user, Number((await ctx.params).id));
  if (!t) return Response.json({ message: "Teklif bulunamadı." }, { status: 404 });
  const doc = await offerPdfHtml(user.tenantId, t.o.id, appUrl(req.headers.get("host")));
  if (!doc) return Response.json({ message: "Teklif bulunamadı." }, { status: 404 });
  try { return pdfResponse(await htmlToPdf(doc.html), `${doc.no}.pdf`, false); }
  catch (e) { console.error("Teklif PDF üretilemedi", e); return Response.json({ message: "PDF oluşturulamadı." }, { status: 500 }); }
}
