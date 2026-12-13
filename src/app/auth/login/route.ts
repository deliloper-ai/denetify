import { cookies } from "next/headers";
import { GIRIS_HTML } from "@/lib/misafir/giris-sablon";
import { girisYap } from "@/lib/auth/giris-api";
import { ayniKaynak, csrfDegeri, govde, KAYNAK_HATASI } from "@/lib/auth/misafir-yanit";

/** Orijinal giriş sayfası (Blade çıktısı birebir) */
export async function GET() {
  const cerez = (await cookies()).get("sid");
  const html = GIRIS_HTML.replace("{{CSRF}}", csrfDegeri()).replace("{{HTML_ATTR}}", cerez ? 'data-oturum-cerezi="1"' : "");
  return new Response(html, { headers: { "Content-Type": "text/html; charset=UTF-8", "Cache-Control": "no-cache, no-store, must-revalidate", "X-Robots-Tag": "noindex, nofollow" } });
}

export async function POST(req: Request) {
  if (!ayniKaynak(req)) return KAYNAK_HATASI;
  const s = await girisYap(await govde(req));
  return Response.json(s.json, { status: s.status });
}
