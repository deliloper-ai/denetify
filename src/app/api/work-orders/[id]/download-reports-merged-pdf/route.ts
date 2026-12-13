import { and, asc, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth/session";
import { loadReport } from "@/lib/reports";
import { appUrl } from "@/lib/mail";
import { reportPdfHtml } from "@/lib/report-pdf";
import { htmlToPdf, pdfResponse } from "@/lib/pdf";

/** Orijinal "Tüm Raporları Birleştir": iş emrindeki hazır (tamamlanmış) raporlar tek PDF'te; atlanan sayısı X-Atlanan-Rapor başlığında.
    Her rapor belgesinin gövdesi sayfa sonuyla art arda basılır (stil ilk belgeden; sabit alt bilgi tek kez). */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || !(user.can("work_orders.view") || user.can("work_orders.view_own"))) return Response.json({ message: "Yetkisiz" }, { status: 403 });
  const id = Number((await ctx.params).id);
  const [w] = await db.select({ no: schema.workOrders.no }).from(schema.workOrders).where(and(eq(schema.workOrders.id, id), eq(schema.workOrders.tenantId, user.tenantId), isNull(schema.workOrders.deletedAt)));
  if (!w) return Response.json({ message: "İş emri bulunamadı." }, { status: 404 });
  const reps = await db.select({ id: schema.reports.id, status: schema.reports.status }).from(schema.reports)
    .where(and(eq(schema.reports.workOrderId, id), isNull(schema.reports.deletedAt))).orderBy(asc(schema.reports.id));
  const hazir = reps.filter((r) => r.status === "completed");
  if (!hazir.length) return Response.json({ message: "Birleştirilecek hazır rapor yok." }, { status: 422 });
  const base = appUrl(req.headers.get("host"));
  let head = "";
  const govdeler: string[] = [];
  for (const [i, r] of hazir.entries()) {
    const d = await loadReport({ id: r.id, tenantId: user.tenantId });
    if (!d) continue;
    const html = await reportPdfHtml(d, base);
    if (!head) head = html.slice(0, html.indexOf("<body>"));
    let govde = html.slice(html.indexOf("<body>") + 6, html.lastIndexOf("</body>"));
    if (i > 0) govde = govde.replace(/<div class="ft">[\s\S]*?<\/div><\/div>/, "");
    govdeler.push(`<div style="break-after:page">${govde}</div>`);
  }
  try {
    const res = pdfResponse(await htmlToPdf(`${head}<body>${govdeler.join("\n")}</body></html>`), `is-emri-${id}-tum-raporlar.pdf`);
    res.headers.set("X-Atlanan-Rapor", String(reps.length - hazir.length));
    return res;
  } catch (e) { console.error("Birleşik PDF üretilemedi", e); return Response.json({ message: "Raporlar birleştirilemedi." }, { status: 500 }); }
}
