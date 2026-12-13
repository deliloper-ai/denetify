import { yakitAyari, yakitKaydet } from "@/lib/system-settings";
import { TR_DISTRICTS } from "@/lib/tr-districts";
import { ayarKullanici, J } from "../settings/_ortak";

/** Orijinal GET/POST /api/fuel-settings — merkez il/ilçe ve yakıt birim fiyatları */
export async function GET() {
  const { u, hata } = await ayarKullanici(); if (hata) return hata;
  return J({ success: true, data: await yakitAyari(u.tenantId) });
}
export async function POST(req: Request) {
  const { u, hata } = await ayarKullanici("settings.update"); if (hata) return hata;
  const b = (await req.json().catch(() => ({}))) as { province?: unknown; district?: unknown };
  const r = await yakitKaydet(u, b, TR_DISTRICTS);
  return r.ok ? J({ success: true, message: r.message, data: r.data }) : J({ success: false, message: r.message, ...("errors" in r ? { errors: r.errors } : {}) }, r.status);
}
