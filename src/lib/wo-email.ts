import "server-only";

/* Orijinal "Raporları gönder" e-postası (POST /api/settings/eposta-onizleme çıktısıyla birebir). */
export const EPOSTA_VARSAYILAN = "<p>Sayın _yetkili_,</p><p>_isEmriNo_ numaralı iş emrinize ait muayene raporlarınız aşağıdadır. Raporu açmak için giriş yapmanıza gerek yoktur.</p><p>_ozetKarti_</p><p>_raporTablosu_</p><p>_dugmeler_</p><p>Tüm raporlarınıza istediğiniz zaman müşteri portalından ulaşabilirsiniz.</p>";
const SUTUNLAR = ["no", "ad", "adet", "sonuc", "ac"] as const;
type Sutun = (typeof SUTUNLAR)[number];
const BASLIK_VARS: Record<Sutun, string> = { no: "Rapor No", ad: "Ekipman / Hizmet", adet: "Adet", sonuc: "Sonuç", ac: "Rapor" };

export type EpostaRapor = { no: string; ad: string; adet: number; sonuc: "uygun" | "sartli" | "degil" | null; url: string | null };
export type EpostaVeri = {
  firma: { ad: string; adres: string; telefon: string; eposta: string; logo: string | null; logoW?: number };
  isEmriNo: string; tarih: string; musteri: string; sube: string; yetkili: string;
  raporlar: EpostaRapor[]; ozetUrl: string; portalUrl: string;
};

const F = "-apple-system,&#039;Segoe UI&#039;,Helvetica,Arial,sans-serif";
const e = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[c]!);
const ROZET: Record<string, [string, string, string]> = { uygun: ["Uygun", "#166534", "#dcfce7"], sartli: ["Şartlı Uygun", "#92400e", "#fef3c7"], degil: ["Uygun Değil", "#9f1239", "#ffe4e6"], bekle: ["Beklemede", "#475569", "#f1f5f9"] };
const rozet = (k: string, ek = "") => { const [l, c, b] = ROZET[k]; return `<span style="display:inline-block;padding:2px 8px;border-radius:10px;font-size:12px;line-height:16px;font-weight:600;color:${c};background-color:${b};${ek}">${l}`; };

function sutunlar(ham: string): { k: Sutun; baslik: string }[] {
  let l: { k: Sutun; baslik: string; acik: boolean }[] = [];
  const h = (ham || "").trim();
  if (h.startsWith("[")) { try { l = (JSON.parse(h) as { k: Sutun; baslik?: string; acik?: boolean }[]).filter((c) => SUTUNLAR.includes(c?.k)).map((c) => ({ k: c.k, baslik: String(c.baslik || ""), acik: c.acik !== false })); } catch { l = []; } }
  else if (h) l = h.split(",").map((k) => k.trim() as Sutun).filter((k) => SUTUNLAR.includes(k)).map((k) => ({ k, baslik: "", acik: true }));
  if (!l.some((c) => c.acik)) l = SUTUNLAR.map((k) => ({ k, baslik: "", acik: true }));
  const g = new Set<string>();
  return l.filter((c) => c.acik && !g.has(c.k) && g.add(c.k)).map((c) => ({ k: c.k, baslik: c.baslik.trim() || BASLIK_VARS[c.k] }));
}

function ozetKarti(v: EpostaVeri) {
  const say = { uygun: 0, sartli: 0, degil: 0, bekle: 0 };
  v.raporlar.forEach((r) => { say[r.sonuc ?? "bekle"]++; });
  const sat = (l: string, d: string, wrap = true) => `<tr>
<td width="38%" style="padding:3px 0;color:#64748b;font-family:${F};font-size:12px;line-height:18px;text-transform:uppercase;letter-spacing:0.5px;vertical-align:top;">${l}</td>
<td style="padding:3px 0;color:#0f172a;font-family:${F};font-size:14px;line-height:18px;font-weight:600;${wrap ? "word-wrap:break-word;" : ""}">${d}</td>
</tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px 0;border:1px solid #dbe3ec;border-radius:6px;"><tr><td bgcolor="#f8fafc" style="background-color:#f8fafc;border-radius:6px;padding:12px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${sat("İş Emri No", e(v.isEmriNo))}
${sat("İş Emri Tarihi", e(v.tarih))}
${sat("Firma", e(v.musteri))}
${v.sube ? sat("Şube", e(v.sube)) + "\n" : ""}${sat("Toplam Rapor", `${v.raporlar.length} adet`, false)}
</table>
<div style="margin-top:10px;font-size:0;line-height:0;">
${(Object.keys(say) as (keyof typeof say)[]).filter((k) => say[k] > 0).map((k) => `${rozet(k, `margin:0 6px 6px 0;font-family:${F};`).replace(/>([^<]*)$/, `>$1: ${say[k]}`)}</span>`).join("\n")}
</div>
</td></tr></table>`;
}

function raporTablosu(v: EpostaVeri, cols: { k: Sutun; baslik: string }[], baslik: string) {
  const sag = (k: Sutun) => k === "adet" || k === "ac";
  const td = `padding:9px 6px;color:#1f2937;font-family:${F};font-size:13px;line-height:18px;vertical-align:top;border-bottom:1px solid #eef1f5;word-wrap:break-word;`;
  const hucre = (r: EpostaRapor, k: Sutun, son: boolean) => {
    const s = td + (son ? "border-bottom:0;" : "");
    if (k === "no") return `<td style="${s}font-weight:600;color:#0f172a;">${e(r.no)}</td>`;
    if (k === "ad") return `<td style="${s}color:#334155;">${e(r.ad)}</td>`;
    if (k === "adet") return `<td style="${s}text-align:right;white-space:nowrap;">${r.adet}</td>`;
    if (k === "sonuc") return `<td style="${s}">${rozet(r.sonuc ?? "bekle")}</span></td>`;
    return `<td style="${s}text-align:right;white-space:nowrap;">${r.url ? `<a href="${e(r.url)}" rel="noopener noreferrer nofollow" style="color:#1e3a5f;font-weight:600;text-decoration:underline;" aria-label="${e(r.no)} Raporu aç">Aç</a>` : `<span style="color:#64748b;font-size:12px;">Hazırlanıyor</span>`}</td>`;
  };
  const th = `padding:9px 6px;color:#64748b;font-family:${F};font-size:11px;line-height:14px;text-transform:uppercase;letter-spacing:0.4px;text-align:left;border-bottom:1px solid #dbe3ec;`;
  return `<p style="margin:0 0 8px 0;color:#1e3a5f;font-family:${F};font-size:15px;line-height:20px;font-weight:600;">${e(baslik)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px 0;border:1px solid #dbe3ec;border-radius:6px;border-collapse:separate;">
<tr bgcolor="#f1f5f9">
${cols.map((c) => `<td style="${th}${sag(c.k) ? "text-align:right;" : ""}">${e(c.baslik)}</td>`).join("\n")}
</tr>
${v.raporlar.map((r, i) => `<tr bgcolor="${i % 2 ? "#fafbfc" : "#ffffff"}">\n${cols.map((c) => hucre(r, c.k, i === v.raporlar.length - 1)).join("\n")}\n</tr>`).join("\n")}
</table>${v.raporlar.some((r) => !r.url) ? `\n<p style="margin:0 0 16px 0;color:#92400e;font-family:${F};font-size:13px;line-height:19px;">Bazı raporların PDF&#039;i hâlâ hazırlanıyor. Kısa süre içinde müşteri portalından erişebilirsiniz.</p>` : ""}`;
}

const dugme = (href: string, l: string, dolu: boolean) => `<a href="${e(href)}" rel="noopener noreferrer nofollow" style="display:inline-block;box-sizing:border-box;min-height:44px;padding:13px 24px;margin:0 10px 10px 0;border-radius:6px;font-size:15px;line-height:18px;font-weight:600;text-align:center;text-decoration:none;font-family:${F};background-color:${dolu ? "#1e3a5f" : "#ffffff"};border:2px solid #1e3a5f;color:${dolu ? "#ffffff" : "#1e3a5f"};">${l}</a>`;
const dugmeler = (v: EpostaVeri) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 8px 0;border-top:1px solid #e2e8f0;"><tr><td style="padding-top:18px;">
${dugme(v.ozetUrl, "Özet Raporu İndir", true)}${dugme(v.portalUrl, "Müşteri Portalına Git", false)}</td></tr></table>`;

export function isEmriEpostasi(v: EpostaVeri, ayar: { sablon?: string | null; sutunlar?: string | null; baslik?: string | null }) {
  const cols = sutunlar(ayar.sutunlar ?? "");
  const baslik = (ayar.baslik || "Raporlar (_raporSayisi_)").replace(/_raporSayisi_/g, String(v.raporlar.length));
  const bloklar: Record<string, string> = { _ozetKarti_: ozetKarti(v), _raporTablosu_: "\n" + raporTablosu(v, cols, baslik), _dugmeler_: "\n" + dugmeler(v) + "\n" };
  let h = (ayar.sablon && ayar.sablon.replace(/<[^>]+>/g, "").trim()) ? ayar.sablon : EPOSTA_VARSAYILAN;
  h = h.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/\son\w+="[^"]*"/gi, "");
  if (!h.includes("_raporTablosu_")) h += "<p>_raporTablosu_</p>";
  for (const [k, b] of Object.entries(bloklar)) h = h.replace(new RegExp(`<p>\\s*${k}\\s*</p>`, "g"), b).split(k).join(b);
  const deg: Record<string, string> = {
    _yetkili_: e(v.yetkili || "Yetkili"), _isEmriNo_: e(v.isEmriNo), _firma_: e(v.musteri), _sube_: e(v.sube), _tarih_: e(v.tarih),
    _raporSayisi_: String(v.raporlar.length),
    _ozetRaporLinki_: `<a href="${e(v.ozetUrl)}" style="color:#1e3a5f;font-weight:600;text-decoration:underline;">Özet raporu indir</a>`,
    _portalLinki_: `<a href="${e(v.portalUrl)}" style="color:#1e3a5f;font-weight:600;text-decoration:underline;">Müşteri portalı</a>`,
  };
  for (const [k, d] of Object.entries(deg)) h = h.split(k).join(d);
  const fi = v.firma;
  const iletisim = [fi.telefon, fi.eposta].filter(Boolean).map(e).join(" · ");
  return `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${e(fi.ad)} — ${e(v.isEmriNo)}</title>
</head>
<body style="margin:0;padding:0;background-color:#eef1f5;color:#1f2937;font-family:${F};font-size:15px;line-height:1.55;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#eef1f5" style="background-color:#eef1f5;">
<tr><td align="center" style="padding:20px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">
<tr><td bgcolor="#ffffff" style="background-color:#ffffff;border-top:4px solid #1e3a5f;border-bottom:1px solid #e2e8f0;border-radius:8px 8px 0 0;padding:16px 24px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
${fi.logo ? `<td valign="middle" style="padding:0 14px 0 0;"><img src="${fi.logo}" alt="${e(fi.ad)}" width="${fi.logoW ?? 91}" height="44" style="display:block;border:0;width:${fi.logoW ?? 91}px;height:auto;max-width:200px;"></td>\n` : ""}<td valign="middle" style="color:#1e3a5f;font-family:${F};font-size:18px;line-height:24px;font-weight:600;letter-spacing:0.2px;">${e(fi.ad)}<br><span style="color:#64748b;font-size:13px;line-height:18px;font-weight:400;">Muayene Raporları</span></td>
</tr></table>
</td></tr>
<tr><td bgcolor="#ffffff" style="background-color:#ffffff;color:#1f2937;padding:22px 24px 12px 24px;font-family:${F};font-size:15px;line-height:1.55;">

${h}
</td></tr>
<tr><td bgcolor="#f8fafc" style="background-color:#f8fafc;color:#64748b;padding:16px 24px;border-top:1px solid #e2e8f0;border-radius:0 0 8px 8px;font-family:${F};font-size:12px;line-height:18px;">
<strong style="color:#475569;">${e(fi.ad)}</strong>
${fi.adres ? `<br>${e(fi.adres)}\n` : ""}${iletisim ? `<br>${iletisim}\n` : ""}<br><span style="color:#94a3b8;">Bu e-posta ${e(fi.ad)} tarafından ${e(v.isEmriNo)} numaralı iş emri için gönderilmiştir.</span>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

/** Ayarlar ekranındaki "Önizle": orijinaldeki örnek veriler */
export function ornekVeri(firma: EpostaVeri["firma"], bugun: string): EpostaVeri {
  const u = "https://ornek.denetify.com";
  return {
    firma, isEmriNo: "IE.26.00001", tarih: bugun, musteri: "ÖRNEK FİRMA A.Ş.", sube: "", yetkili: "Yetkili", ozetUrl: `${u}/ozet`, portalUrl: `${u}/portal`,
    raporlar: [
      { no: "M.26.00001", ad: "Topraklama Ölçümü", adet: 1, sonuc: "uygun", url: `${u}/r/onizleme1` },
      { no: "M.26.00002", ad: "Paratoner Kontrolü", adet: 1, sonuc: "sartli", url: `${u}/r/onizleme2` },
      { no: "M.26.00003", ad: "Elektrik Tesisatı", adet: 3, sonuc: "degil", url: `${u}/r/onizleme3` },
      { no: "M.26.00004", ad: "Kaldırma Ekipmanı", adet: 1, sonuc: null, url: null },
    ],
  };
}
