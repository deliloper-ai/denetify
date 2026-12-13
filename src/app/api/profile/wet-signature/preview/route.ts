import { imzaBaskisi, normalize, ornekRaporId } from "@/lib/islak-imza";
import { htmlToPdf } from "@/lib/pdf";
import { reportPdfHtml } from "@/lib/report-pdf";
import { loadReport } from "@/lib/reports";
import { J, profilKullanici, yok } from "../../_ortak";

/* Orijinal: örnek verili gerçek rapor PDF'i + ölçülen alanlar (pdf.js ile çizilir).
   Bizde pdf.js yok: canlı önizleme istenirse başarısız döner, sayfa temsili çizime geçer.
   "İmzalı PDF olarak gör" (imzali=1) gerçek PDF üretir. */
export async function GET(req: Request) {
  const k = await profilKullanici(); if (!k) return yok();
  const q = new URL(req.url).searchParams;
  if (q.get("imzali") !== "1") return J({ success: false, message: "Canlı önizleme bu sunucuda kullanılamıyor." }, 501);
  const ornek = await ornekRaporId(k.tenantId, Number(q.get("template_id")) || null);
  if (!ornek) return J({ success: false, message: "Önizleme için bu şablonla oluşturulmuş bir rapor bulunamadı." }, 404);
  const d = await loadReport({ id: ornek.id, tenantId: k.tenantId });
  if (!d) return J({ success: false, message: "Rapor bulunamadı." }, 404);
  const b = await imzaBaskisi(k.id, true);
  if (!b) return J({ success: false, message: "Önce bir imza görseli yükleyin." }, 422);
  b.ayar = normalize(Object.fromEntries(q.entries()));
  const base = new URL(req.url).origin;
  const pdf = await htmlToPdf(await reportPdfHtml(d, base, { imza: b, onayli: true }));
  return J({ success: true, data: { pdf: pdf.toString("base64"), alanlar: {}, sayfa_sayisi: 1, sablon_id: ornek.sablon, sablonlar: [] } });
}
