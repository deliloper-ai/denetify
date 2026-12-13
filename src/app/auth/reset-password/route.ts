import { ayniKaynak } from "@/lib/auth/misafir-yanit";
import { sifirlaGonder } from "@/lib/misafir/sifre";
import { HATA_405_HTML } from "@/lib/hata/sayfa-405";
import { HATA_419_HTML } from "@/lib/hata/sayfa-419";

/** Orijinal: GET → çıplak 405 sayfası; POST → yeni şifreyi kaydet */
export function GET() { return new Response(HATA_405_HTML, { status: 405, headers: { "Content-Type": "text/html; charset=UTF-8", Allow: "POST" } }); }
export async function POST(req: Request) {
  if (!ayniKaynak(req)) return new Response(HATA_419_HTML, { status: 419, headers: { "Content-Type": "text/html; charset=UTF-8" } });
  return sifirlaGonder(await req.formData().catch(() => new FormData()));
}
