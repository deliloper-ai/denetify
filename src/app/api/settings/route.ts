import { ayarDosya, ayarlarHepsi } from "@/lib/system-settings";
import { ayarKullanici, J } from "./_ortak";

/** Orijinal GET /api/settings (gruplanmış ayarlar) ve POST /api/settings (multipart: name, file — logo yükleme) */
export async function GET() {
  const { u, hata } = await ayarKullanici(); if (hata) return hata;
  return J({ success: true, data: await ayarlarHepsi(u.tenantId) });
}
export async function POST(req: Request) {
  const { u, hata } = await ayarKullanici("settings.update"); if (hata) return hata;
  const fd = await req.formData().catch(() => null);
  if (!fd) return J({ success: false, message: "Geçersiz istek." }, 400);
  const f = fd.get("file");
  const r = await ayarDosya(u, String(fd.get("name") ?? ""), f instanceof File ? f : null);
  return r.ok ? J({ success: true, message: r.message, data: r.data }) : J({ success: false, message: r.message, ...("errors" in r ? { errors: r.errors } : {}) }, r.status);
}
