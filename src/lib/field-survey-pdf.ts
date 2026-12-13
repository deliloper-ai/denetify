import "server-only";
import { esc, pdfBrand } from "@/lib/pdf";

/** Orijinal POST /api/field-surveys/pdf: "SAHA GÖREV FORMU — KEŞİF VE TESPİT TUTANAĞI" (kayıt tutulmaz) */
export type FieldSurvey = {
  company_name: string; company_tax?: string; company_address?: string; company_phone?: string; visit_address?: string;
  officials?: string[]; personnel?: string[]; items?: { name: string; note?: string }[]; operations?: string; notes?: string;
};

const PINK = "#f2dcdb", GREY = "#f2f2f2";
const nl = (s?: string) => esc(s ?? "").replace(/\n/g, "<br>");

export async function fieldSurveyHtml(tenantId: number, d: FieldSurvey) {
  const brand = await pdfBrand(tenantId);
  const kv = (k: string, v: string, bold = false, h = "") => `<tr${h ? ` style="height:${h}"` : ""}><td class="k">${k}</td><td${bold ? ' class="b"' : ""}>${v}</td></tr>`;
  const items = (d.items ?? []).filter((i) => i.name);
  const rows = Array.from({ length: Math.max(6, items.length) }, (_, i) => `<tr><td class="c">${i + 1}</td><td>${esc(items[i]?.name ?? "")}</td><td>${esc(items[i]?.note ?? "")}</td></tr>`).join("");
  const personnel = (d.personnel ?? []).filter(Boolean);
  const date = "...... / ...... / ............";
  const logo = brand.logo ? `<img src="${brand.logo}" alt="">` : `<b class="lname">${esc(brand.name)}</b>`;
  return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>Saha Görev Formu</title><style>
@page { size: A4; margin: 8mm 10mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: Calibri, Carlito, "Segoe UI", Arial, sans-serif; font-size: 6pt; color: #111; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
table { width: 100%; border-collapse: collapse; }
td, th { border: 1px solid #222; padding: .9mm 1.4mm; vertical-align: middle; text-align: left; }
.wrap { border: 1.4px solid #222; }
.hd td { padding: 0; } .hd .lg { width: 17%; text-align: center; height: 18mm; } .hd .lg img { max-width: 30mm; max-height: 14mm; } .lname { font-size: 10pt; }
.hd .ti { text-align: center; } .hd .ti b { display: block; font-size: 10pt; margin-bottom: 1.6mm; } .hd .ti span { font-size: 5.4pt; letter-spacing: .3px; color: #444; }
.hd .meta { width: 25%; } .meta td { border-width: 0 0 1px 1px; padding: .8mm 1.4mm; font-size: 5.6pt; } .meta tr:last-child td { border-bottom: 0; } .meta td.v { font-weight: 700; width: 46%; }
.sec { background: ${PINK}; font-weight: 700; padding: 1.3mm 1.4mm; border: 1px solid #222; border-top-width: 2px; }
td.k { background: ${GREY}; width: 18%; } td.b { font-weight: 700; } td.c { text-align: center; width: 6%; }
th { background: ${GREY}; font-weight: 700; } th.c { text-align: center; }
.box { border: 1px solid #222; height: 18mm; padding: 1.4mm; vertical-align: top; }
.blk { background: #000; color: #fff; padding: 1.4mm; font-size: 5.6pt; border: 1px solid #000; }
.legal td { vertical-align: top; line-height: 1.75; } .legal .sg { width: 38%; text-align: center; position: relative; height: 20mm; }
.legal .sg span { position: absolute; left: 0; right: 0; bottom: 1.6mm; color: #444; }
.dt { text-align: right; font-weight: 700; border-top-width: 2px; }
</style></head><body><div class="wrap">
<table class="hd"><tr><td class="lg">${logo}</td><td class="ti"><b>SAHA GÖREV FORMU</b><span>KEŞİF VE TESPİT TUTANAĞI</span></td>
<td class="meta"><table>${[["Doküman No", "—"], ["Sayfa", "1/1"], ["Yayın Tarihi", "—"], ["Revizyon No", "0"], ["Revizyon Tarihi", "—"]].map(([k, v]) => `<tr><td>${k}</td><td class="v">${v}</td></tr>`).join("")}</table></td></tr></table>
<div class="sec">SAHA GÖREVİ YAPILAN FİRMANIN;</div>
<table>${kv("Firma Adı", esc(d.company_name), true)}${kv("Vergi Dairesi / No", esc(d.company_tax))}${kv("Adresi", esc(d.company_address))}${kv("Telefon", esc(d.company_phone))}${kv("Saha Görevi Adresi", esc(d.visit_address))}${kv("Saha Görevi Tarihi", `<b>${date}</b>`)}</table>
<div class="sec">SAHA GÖREVİNDE BULUNANLARIN;</div>
<table>${kv("Firma Yetkilileri", esc((d.officials ?? []).filter(Boolean).join(", ")))}${kv("Görevli Personelimiz", esc(personnel.join(", ")))}</table>
<div class="sec">TALEP EDİLEN MUAYENE / HİZMETLER;</div>
<table><tr><th class="c">S.No</th><th style="width:40%">Muayene / Hizmet</th><th>Açıklama</th></tr>${rows}</table>
<div class="sec">SAHADA YAPILAN TESPİTLER VE YAPILACAK İŞLEMLER;</div>
<table><tr><td class="box">${nl(d.operations)}</td></tr></table>
<div class="sec">NOTLAR / ÖZEL DURUMLAR;</div>
<table><tr><td class="box">${nl(d.notes)}</td></tr></table>
<div class="blk">Yukarıda belirtilen tarihte iş yerimizde saha keşfi yapılmış; tespit edilen ekipman, talep edilen muayene ve hizmetler tarafımca kontrol edilerek doğruluğu kabul edilmiştir. Keşif sonrasında ekipman sayısı, türü veya çalışma koşullarında değişiklik olması hâlinde durumu yazılı olarak bildireceğimi kabul ve beyan ederim.</div>
<table>${kv("Firma Yetkilisi Ad Soyad", "")}${kv("Görevi", "")}${kv("İmza / Kaşe", "", false, "13mm")}</table>
<div class="sec">KEŞFİ YAPAN YETKİLİNİN;</div>
<table>${kv("Ad Soyad", esc(personnel[0] ?? ""), true)}${kv("Görevi", "")}</table>
<table class="legal" style="border-top:2px solid #222"><tr><td>Bu form, yukarıda bilgileri verilen firmada belirtilen tarihte ${esc(brand.name)} tarafından yerinde yapılan saha keşfi sırasında düzenlenmiştir. Formda yer alan tespitler keşif anındaki mevcut durumu yansıtır; fiyatlandırma ve iş planlaması bu tespitler esas alınarak yapılacaktır. Keşif sırasında firmanın İş Sağlığı ve Güvenliği kurallarına uyulmuş olup, görevli personelimiz işe uygun kişisel koruyucu donanıma sahiptir. Bu form bir teklif ve sözleşme yerine geçmez.</td>
<td class="sg"><b>${esc(brand.name)}</b><span>Kaşe / İmza</span></td></tr>
<tr><td colspan="2" class="dt">${date}</td></tr></table>
</div></body></html>`;
}
