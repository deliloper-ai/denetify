import { requirePerm } from "@/lib/auth/session";
import { analiz, type Filtre } from "@/lib/analytics";
import { analizPdfHtml } from "@/lib/analytics-pdf";
import { htmlToPdf, pdfBrand, pdfResponse } from "@/lib/pdf";
import { localDate } from "@/lib/utils";

/** Orijinal GET /admin/analytics/pdf → sistem-analizi-{dönem}-{YYYYMMDD-HHmm}.pdf */
export async function GET(req: Request) {
  const user = await requirePerm("analytics.export");
  const q = new URL(req.url).searchParams;
  const num = (k: string) => { const n = Number(q.get(k)); return Number.isInteger(n) && n > 0 ? n : undefined; };
  const f: Filtre = { sector_id: num("sector_id"), company_id: num("company_id"), user_id: num("user_id"), product_id: num("product_id"), city: q.get("city") || undefined };
  const a = await analiz(user.tenantId, { period: q.get("period") ?? undefined, from: q.get("from") ?? undefined, to: q.get("to") ?? undefined }, f, localDate());
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  const olusturma = `${p.day}.${p.month}.${p.year} ${p.hour}:${p.minute}`;
  const html = analizPdfHtml({ a, marka: await pdfBrand(user.tenantId), olusturma, revenue: user.can("analytics.revenue") });
  return pdfResponse(await htmlToPdf(html), `sistem-analizi-${a.d.period.replace(/_/g, "-")}-${p.year}${p.month}${p.day}-${p.hour}${p.minute}.pdf`);
}
