import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { loadReport } from "@/lib/reports";
import { auditOnce } from "@/lib/audit";
import { appUrl } from "@/lib/mail";
import { readStored } from "@/lib/storage";
import { reportPdfHtml } from "@/lib/report-pdf";
import { htmlToPdf, pdfResponse } from "@/lib/pdf";

/** Orijinal /r/{token}/download (?inline=1 → tarayıcıda aç): onaylı raporun PDF'i, oturum gerekmez */
export async function GET(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const inline = new URL(req.url).searchParams.get("inline") === "1";
  const d = await loadReport({ token });
  if (!d || d.r.cancelledAt || d.r.status !== "completed") return new Response("Bulunamadı", { status: 404 });
  await auditOnce({ tenantId: d.r.tenantId, entityType: "report", entityId: d.r.id, action: inline ? "viewed" : "downloaded", actorType: "customer", actorLabel: "Misafir bağlantısı" });
  if (d.r.isExternalPdf && d.r.externalPdfFileId) {
    const [f] = await db.select().from(schema.files).where(eq(schema.files.id, d.r.externalPdfFileId));
    if (!f) return new Response("Bulunamadı", { status: 404 });
    return pdfResponse(await readStored(f.storagePath), `${d.r.no}.pdf`, inline);
  }
  try { return pdfResponse(await htmlToPdf(await reportPdfHtml(d, appUrl(req.headers.get("host")))), `${d.r.no}.pdf`, inline); }
  catch (e) { console.error("Rapor PDF üretilemedi", e); return Response.json({ message: "PDF oluşturulamadı." }, { status: 500 }); }
}
