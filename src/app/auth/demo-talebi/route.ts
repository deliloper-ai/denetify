import { cookies } from "next/headers";
import { z } from "zod";
import { sendMail } from "@/lib/mail";
import { CAPTCHA_CEREZ, captchaDogru } from "@/lib/misafir/captcha";
import { esc } from "@/lib/pdf";
import { ILETISIM } from "@/lib/tanitim-bilgi";

/** Tanıtım sitesi demo talebi. /auth altında: captcha çerezi yalnız /auth yolunda gönderiliyor. */
const Talep = z.object({
  ad: z.string().trim().min(2, "Adınızı ve soyadınızı yazın.").max(120),
  kurulus: z.string().trim().min(2, "Kuruluşunuzun adını yazın.").max(160),
  eposta: z.email("Geçerli bir e-posta adresi yazın.").max(160),
  telefon: z.string().trim().max(40).regex(/^[\d\s()+-]*$/, "Telefonu yalnız rakamlarla yazın."),
  personel: z.enum(["", "1-5", "6-20", "21-50", "50+"]),
  mesaj: z.string().trim().max(3000, "Mesaj en fazla 3000 karakter olabilir."),
  onay: z.literal("on", { error: "Devam etmek için onay kutusunu işaretleyin." }),
});

// Kullanılmış captcha çerezleri (bitiş zamanına kadar): aynı kodla tekrar tekrar gönderimi engeller.
// shortcut: süreç belleğinde; birden çok sunucu kopyasına çıkılırsa ortak depoya (DB/Redis) taşınmalı
const kullanilan = new Map<string, number>();

export async function POST(req: Request) {
  const f = await req.formData();
  // Bot tuzağı: gizli alan doluysa sessizce başarılı dön
  if (String(f.get("web_sitesi") ?? "")) return Response.json({ ok: true });

  const al = (k: string) => String(f.get(k) ?? "");
  const r = Talep.safeParse({ ad: al("ad"), kurulus: al("kurulus"), eposta: al("eposta").trim(), telefon: al("telefon"), personel: al("personel"), mesaj: al("mesaj"), onay: al("onay") });
  const hatalar: Record<string, string> = {};
  if (!r.success) for (const i of r.error.issues) hatalar[String(i.path[0])] ??= i.message;
  const kod = al("captcha"), cerez = (await cookies()).get(CAPTCHA_CEREZ)?.value;
  const simdi = Date.now();
  for (const [c, bitis] of kullanilan) if (bitis < simdi) kullanilan.delete(c);
  if (!kod.trim()) hatalar.captcha = "Güvenlik kodunu yazın.";
  else if (!cerez || kullanilan.has(cerez) || !captchaDogru(cerez, kod)) hatalar.captcha = "Güvenlik kodu hatalı ya da süresi doldu. Yeni kodu yazın.";
  if (Object.keys(hatalar).length || !r.success) return Response.json({ hatalar }, { status: 422 });
  kullanilan.set(cerez!, Number(cerez!.split(".")[0]));

  const d = r.data;
  const satir = (k: string, v: string) => (v ? `<tr><td style="padding:4px 12px 4px 0;color:#5f5480">${k}</td><td style="padding:4px 0"><b>${esc(v)}</b></td></tr>` : "");
  try {
    await sendMail({
      to: ILETISIM.eposta ? [ILETISIM.eposta] : [],
      replyTo: d.eposta,
      subject: `Demo talebi: ${d.kurulus.replace(/[\r\n]+/g, " ")}`,
      html: `<p>Tanıtım sitesinden yeni demo talebi:</p><table>${satir("Ad soyad", d.ad)}${satir("Kuruluş", d.kurulus)}${satir("E-posta", d.eposta)}${satir("Telefon", d.telefon)}${satir("Personel", d.personel)}</table>${d.mesaj ? `<p style="white-space:pre-wrap">${esc(d.mesaj)}</p>` : ""}`,
    });
  } catch (e) {
    console.error("demo talebi gönderilemedi", e);
    return Response.json({ mesaj: "Talebiniz şu an iletilemedi. Lütfen biraz sonra yeniden deneyin." }, { status: 502 });
  }
  return Response.json({ ok: true });
}
