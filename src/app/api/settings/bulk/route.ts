import { ayarlarKaydet } from "@/lib/system-settings";
import { ayarKullanici, J } from "../_ortak";

/** Orijinal POST /api/settings/bulk — { settings: [{ name, value }] } */
export async function POST(req: Request) {
  const { u, hata } = await ayarKullanici("settings.view"); if (hata) return hata;
  const b = (await req.json().catch(() => ({}))) as { settings?: unknown };
  const r = await ayarlarKaydet(u, b.settings);
  return r.ok ? J({ success: true, message: r.message, data: r.data }) : J({ success: false, message: r.message, ...("errors" in r ? { errors: r.errors } : {}) }, r.status);
}
