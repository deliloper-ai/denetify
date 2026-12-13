import { readFile } from "node:fs/promises";
import { DOGRULA_KOD, dogrulaSonuc } from "@/lib/front/dogrula";
import { front404, frontDonustur, frontDosya, frontSun } from "@/lib/front/sun";

/** Proxy, aynada olan ön yüz adreslerini ve araç dışa aktarımlarını buraya yönlendirir (src/proxy.ts → FRONT_YOLLAR). */
export async function GET(req: Request, ctx: { params: Promise<{ yol: string[] }> }) {
  const { yol } = await ctx.params;
  const parca = yol.map(decodeURIComponent);
  // /dogrula/{kod}: orijinaldeki canlandırma sonucu (src/lib/front/dogrula.ts)
  if (parca[0] === "dogrula" && parca.length === 2) {
    if (!DOGRULA_KOD.test(parca[1])) return front404();
    const dosya = frontDosya("/dogrula");
    const html = dosya ? await readFile(dosya, "utf8").catch(() => null) : null;
    if (!html) return front404();
    return new Response(frontDonustur(dogrulaSonuc(html, parca[1])), { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" } });
  }
  const sp = new URL(req.url).searchParams;
  return (await frontSun("/" + parca.join("/"), sp)) ?? front404();
}

/** Orijinal: POST /dogrula → 303 /dogrula/{KOD} (kod boşsa formun kendisine döner). */
export async function POST(req: Request, ctx: { params: Promise<{ yol: string[] }> }) {
  const { yol } = await ctx.params;
  if (yol.length !== 1 || yol[0] !== "dogrula") return new Response(null, { status: 405 });
  const form = await req.formData().catch(() => null);
  const kod = String(form?.get("kod") ?? "").trim().toUpperCase();
  const hedef = kod ? `/dogrula/${encodeURIComponent(kod)}` : "/dogrula";
  return new Response(null, { status: 303, headers: { Location: hedef } });
}
