import { getCurrentUser } from "@/lib/auth/session";
import { appUrl } from "@/lib/mail";
import { offerPdfHtml } from "@/lib/offer-pdf";
import { htmlToPdf, pdfResponse } from "@/lib/pdf";
import { portalTeklif } from "@/lib/portal/teklif";
import { teklifBul } from "@/lib/teklif-api";

/** Orijinal adres: /admin/offers/{id}/pdf/download → sunucuda üretilen "TEKLİF VE SÖZLEŞME FORMU" PDF'i */
export async function GET(req: Request, ctx: RouteContext<"/admin/offers/[id]/pdf/download">) {
  const user = await getCurrentUser();
  if (!user || !(user.can("offers.view") || user.can("offers.view_own"))) return Response.json({ message: "Yetkisiz" }, { status: 403 });
  const id = Number((await ctx.params).id);
  // view_own: personel yalnız hazırladığı, firma yetkilisi yalnız kendi firmasına gönderilmiş teklifi indirebilir
  if (!(await (user.kind === "company" ? portalTeklif(user, id) : teklifBul(user, id)))) return Response.json({ message: "Teklif bulunamadı." }, { status: 404 });
  const doc = await offerPdfHtml(user.tenantId, id, appUrl(req.headers.get("host")));
  if (!doc) return Response.json({ message: "Teklif bulunamadı." }, { status: 404 });
  try { return pdfResponse(await htmlToPdf(doc.html), `${doc.no}.pdf`, false); }
  catch (e) { console.error("Teklif PDF üretilemedi", e); return Response.json({ message: "PDF oluşturulamadı." }, { status: 500 }); }
}
