import { getCurrentUser } from "@/lib/auth/session";
import * as tk from "@/lib/takvim";

/* Orijinal /api/takvim uç noktaları (takvim.js ile aynı yol ve yanıtlar) */

type Ctx = { params: Promise<{ yol?: string[] }> };
const J = (json: unknown, status = 200) => Response.json(json, { status });
const tarihMi = (s: string | null) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

async function kullanici() {
  const u = await getCurrentUser();
  if (!u) return { hata: J({ success: false, message: "Oturum süresi doldu." }, 401) };
  if (!u.can("calendar.view")) return { hata: J({ success: false, message: "Bu işlem için yetkiniz yok." }, 403) };
  return { u: { id: u.id, tenantId: u.tenantId, name: u.name, can: u.can } };
}
const govde = async (req: Request) => { try { return (await req.json()) as Record<string, unknown>; } catch { return {}; } };

export async function GET(req: Request, { params }: Ctx) {
  const yol = (await params).yol ?? [];
  if (yol[0] === "ical" && yol[1]) {
    const ics = await tk.icalAkis(yol[1].replace(/\.ics$/, ""));
    if (!ics) return new Response("Bulunamadı", { status: 404 });
    return new Response(ics, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, max-age=3600" } });
  }
  const { u, hata } = await kullanici(); if (hata) return hata;
  const q = new URL(req.url).searchParams;
  if (!yol.length) {
    const bas = q.get("baslangic"), bit = q.get("bitis");
    if (!tarihMi(bas) || !tarihMi(bit) || bas! > bit!) return J({ success: false, message: "Geçerli bir tarih aralığı girin." }, 422);
    if ((Date.parse(bit!) - Date.parse(bas!)) / 864e5 > 45) return J({ success: false, message: "En fazla 45 günlük aralık istenebilir." }, 422);
    return J({ success: true, data: await tk.takvimVeri(u, bas!, bit!, q.get("kisi"), q.get("ekip") === "1") });
  }
  if (yol[0] === "yaklasanlar") return J({ success: true, data: await tk.yaklasanlar(u) });
  if (yol[0] === "personel") return J({ success: true, data: await tk.personel(u.tenantId) });
  if (yol[0] === "renk-paleti") return J({ success: true, data: { renkEtiketleri: await tk.paletGetir(u.tenantId) } });
  if (yol[0] === "abonelik") return J({ success: true, data: await tk.abonelikDurum(u) });
  return J({ success: false, message: "Bulunamadı." }, 404);
}

export async function POST(req: Request, { params }: Ctx) {
  const yol = (await params).yol ?? [];
  const { u, hata } = await kullanici(); if (hata) return hata;
  if (yol[0] === "etkinlik" && !yol[1]) { const r = await tk.etkinlikKaydet(u, null, await govde(req)); return J(r.json, r.status); }
  if (yol[0] === "abonelik") return J({ success: true, data: await tk.abonelikOlustur(u, new URL(req.url).origin) });
  if (yol[0] === "teklif-yenileme") return J({ success: false, message: "Teklif yenileme kaydı bulunamadı." }, 404);
  return J({ success: false, message: "Bulunamadı." }, 404);
}

export async function PUT(req: Request, { params }: Ctx) {
  const yol = (await params).yol ?? [];
  const { u, hata } = await kullanici(); if (hata) return hata;
  const g = await govde(req);
  if (yol[0] === "etkinlik" && yol[1]) { const r = await tk.etkinlikKaydet(u, Number(yol[1]), g); return J(r.json, r.status); }
  if (yol[0] === "renk") { const r = await tk.renkVer(u, String(g.varlik ?? ""), Number(g.id), g.anahtar == null ? null : String(g.anahtar)); return J(r.json, r.status); }
  if (yol[0] === "renk-paleti") {
    const r = await tk.paletKaydet(u, g.etiketler);
    return r.ok ? J({ success: true, message: "Durum renkleri kaydedildi.", data: { renkEtiketleri: r.palet } }) : J({ success: false, message: r.message, errors: r.errors }, r.status);
  }
  return J({ success: false, message: "Bulunamadı." }, 404);
}

export async function PATCH(req: Request, { params }: Ctx) {
  const yol = (await params).yol ?? [];
  const { u, hata } = await kullanici(); if (hata) return hata;
  if (yol[0] === "is-emri" && yol[1] && yol[2] === "tarih") { const r = await tk.isEmriTarih(u, Number(yol[1]), await govde(req)); return J(r.json, r.status); }
  if (yol[0] === "teklif-yenileme") return J({ success: false, message: "Teklif yenileme kaydı bulunamadı." }, 404);
  return J({ success: false, message: "Bulunamadı." }, 404);
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const yol = (await params).yol ?? [];
  const { u, hata } = await kullanici(); if (hata) return hata;
  if (yol[0] === "etkinlik" && yol[1]) { const r = await tk.etkinlikSil(u, Number(yol[1])); return J(r.json, r.status); }
  if (yol[0] === "abonelik") { await tk.abonelikIptal(u); return J({ success: true, message: "Abonelik iptal edildi." }); }
  return J({ success: false, message: "Bulunamadı." }, 404);
}
