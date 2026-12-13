import { imzaGorseli } from "@/lib/islak-imza";
import { J, profilKullanici, yok } from "../../_ortak";

export async function GET() {
  const k = await profilKullanici(); if (!k) return yok();
  const b = await imzaGorseli(k);
  if (!b) return J({ success: false, message: "İmza görseli bulunamadı." }, 404);
  return new Response(new Uint8Array(b), { headers: { "Content-Type": "image/png", "Cache-Control": "private, no-store" } });
}
