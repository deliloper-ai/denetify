import { ayniKaynak } from "@/lib/auth/misafir-yanit";
import { sayfa, unuttumGonder } from "@/lib/misafir/sifre";
import { HATA_419_HTML } from "@/lib/hata/sayfa-419";

/** Orijinal Şifremi Unuttum sayfası (GET) ve form gönderimi (POST) */
export function GET() { return sayfa("unuttum", {}); }
export async function POST(req: Request) {
  if (!ayniKaynak(req)) return new Response(HATA_419_HTML, { status: 419, headers: { "Content-Type": "text/html; charset=UTF-8" } });
  return unuttumGonder(await req.formData().catch(() => new FormData()));
}
