import { pdfBrand } from "@/lib/pdf";
import { ayarDegerleri } from "@/lib/system-settings";
import { localDate } from "@/lib/utils";
import { isEmriEpostasi, ornekVeri } from "@/lib/wo-email";
import { ayarKullanici, J } from "../_ortak";

/** Orijinal POST /api/settings/eposta-onizleme — { sablon, sutunlar, baslik } → { success, html } (örnek verilerle; gönderilmez) */
export async function POST(req: Request) {
  const { u, hata } = await ayarKullanici(); if (hata) return hata;
  const b = (await req.json().catch(() => ({}))) as { sablon?: string; sutunlar?: string; baslik?: string };
  const [marka, d] = await Promise.all([pdfBrand(u.tenantId), ayarDegerleri(u.tenantId)]);
  const [y, m, g] = localDate().split("-");
  const html = isEmriEpostasi(ornekVeri({ ad: marka.name, adres: d.company_address ?? "", telefon: d.company_phone ?? "", eposta: d.company_email ?? "", logo: marka.logo }, `${g}.${m}.${y}`),
    { sablon: typeof b.sablon === "string" ? b.sablon : "", sutunlar: typeof b.sutunlar === "string" ? b.sutunlar : "", baslik: typeof b.baslik === "string" ? b.baslik : "" });
  return J({ success: true, html });
}
