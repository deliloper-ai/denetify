import "server-only";
import QRCode from "qrcode";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { cleanHtml, fillVars } from "@/lib/html";
import { loadOffer } from "@/lib/offers";
import { esc, pdfBrand } from "@/lib/pdf";
import { companyProfile } from "@/lib/settings";
import { formatDate } from "@/lib/utils";

const money = (v: number) => `${new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v)} TL`;

/**
 * Orijinal /admin/offers/{id}/pdf/view → "TEKLİF VE SÖZLEŞME FORMU" (dompdf).
 * Her sayfada başlık + teklif bilgi şeridi; altta adres/tel/e-posta + teklif no + "Sayfa x / y".
 * 2. sayfa "TEKLİF ONAYI" (satıcı / alıcı, onay karekodu).
 */
export async function offerPdfHtml(tenantId: number, id: number, base: string, sablon?: typeof schema.offerTemplates.$inferSelect) {
  const d = await loadOffer({ id, tenantId });
  if (!d) return null;
  // taslak önizlemesi: örnek teklif, seçilen taslağın metinleriyle
  const { offer, company, items, totals } = d;
  const template = sablon ?? d.template;
  const [brand, profile] = await Promise.all([pdfBrand(tenantId), companyProfile(tenantId)]);
  const [mail] = d.offer.contactUserId ? await db.select({ e: schema.userEmails.email }).from(schema.userEmails)
    .where(and(eq(schema.userEmails.userId, d.offer.contactUserId), eq(schema.userEmails.isPrimary, true))) : [];
  const vars = {
    yetkili_kisi: d.contactName ?? "Yetkili", hazirlayan: d.preparerName ?? "", teklif_no: offer.no, firma_adi: company.name,
    teklif_tarihi: formatDate(offer.offerDate), gecerlilik_tarihi: formatDate(offer.validUntil),
  };
  const fill = (h: string | null | undefined) => cleanHtml(fillVars(h ?? "", vars));
  const qr = await QRCode.toDataURL(`${base}/o/${offer.publicToken}`, { margin: 0, width: 220 });
  const days = Math.round((new Date(offer.validUntil).getTime() - new Date(offer.offerDate).getTime()) / 86400000);
  const vatRates = [...new Set(items.map((i) => Number(i.taxRate)))];
  const vatLabel = vatRates.length === 1 ? ` (%${vatRates[0]})` : "";
  const disc = Number(offer.discountValue);
  const discLabel = offer.discountType === "percent" ? `İSKONTO (%${disc % 1 ? disc : disc.toFixed(0)})` : "İSKONTO";

  const rows = items.map((it, i) => {
    const line = it.quantity * Number(it.unitPrice) + it.extraPoints * Number(it.extraPointPrice);
    return `<tr><td class="c">${i + 1}</td><td><b>${esc(it.name)}</b></td><td class="c">${it.quantity}</td><td class="r">${money(Number(it.unitPrice))}</td>${offer.showVat ? `<td class="c">%${Number(it.taxRate)}</td>` : ""}<td class="r">${money(line)}</td></tr>`;
  }).join("");
  const tot: [string, string][] = [["ARA TOPLAM", money(totals.gross)]];
  if (totals.discount) tot.push([discLabel, `−${money(totals.discount)}`]);
  if (totals.transport) tot.push(["YOL VE ULAŞIM BEDELİ", `+${money(totals.transport)}`]);
  tot.push(["NET TOPLAM", money(totals.subtotal)]);
  if (offer.showVat) tot.push([`TOPLAM KDV${vatLabel}`, money(totals.vat)]);
  const notes = (offer.notes ?? "").split(/\r?\n/).filter(Boolean).map((l) => `<div>${esc(l)}</div>`).join("");

  const head = `<div class="hd"><div class="lg">${brand.logo ? `<img src="${brand.logo}" alt="">` : `<span class="nm">${esc(brand.name)}</span>`}</div><div class="tt">TEKLİF VE SÖZLEŞME FORMU</div><div class="lg"></div></div>
<table class="meta"><tr><td class="k">Teklif No</td><td>${esc(offer.no)}</td><td class="k">Teklif Tarihi</td><td>${formatDate(offer.offerDate)}</td><td class="k">Geçerlilik Tarihi</td><td>${formatDate(offer.validUntil)}</td></tr></table>`;
  const foot = `<div class="ft"><div><b>Adres:</b> ${esc(profile.address)}<br><b>E-posta:</b> ${esc(profile.email)}</div><div class="mid"><b>Tel:</b> ${esc(profile.phone)}</div><div class="no">${esc(offer.no)}</div></div>`;

  const page1 = `
<div class="sh">MÜŞTERİ BİLGİLERİ</div>
<table class="kv">
<tr><td class="k">FİRMA ADI</td><td>${esc(company.tradeTitle || company.name)}</td></tr>
<tr><td class="k">YETKİLİ</td><td>${esc(d.contactName ?? "-")}</td></tr>
<tr><td class="k">E-POSTA</td><td>${esc(mail?.e ?? company.email ?? "-")}</td></tr>
<tr><td class="k">TELEFON</td><td>${esc(company.phone ?? "-")}</td></tr>
<tr><td class="k">ADRES</td><td>${esc(company.address)}</td></tr>
<tr><td class="k">KONU</td><td>Periyodik Muayene Teklifi</td></tr></table>
${template?.coverLetterHtml ? `<div class="sh">ÖN YAZI</div><div class="box">${fill(template.coverLetterHtml)}</div>` : ""}
<div class="sh">TEKLİF KALEMLERİ</div>
<table class="it"><thead><tr><th class="c" style="width:28px">NO</th><th class="l">ÜRÜN / HİZMET</th><th class="c" style="width:58px">MİKTAR</th><th class="r" style="width:90px">BİRİM FİYAT</th>${offer.showVat ? `<th class="c" style="width:52px">KDV</th>` : ""}<th class="r" style="width:105px">TOPLAM</th></tr></thead><tbody>${rows}</tbody></table>
<table class="split"><tr><td style="width:56%;padding-right:14px">${notes ? `<div class="sh" style="margin-top:0">AÇIKLAMALAR VE KOŞULLAR</div><div class="box sm">${notes}</div>` : ""}</td>
<td style="width:44%"><table class="tot">${tot.map(([k, v]) => `<tr><td class="k">${k}</td><td class="v">${v}</td></tr>`).join("")}<tr class="g"><td class="k">GENEL TOPLAM</td><td class="v">${money(offer.showVat ? totals.total : totals.subtotal)}</td></tr></table></td></tr></table>
<div class="valid">Teklif geçerlilik periyodu ${days} gün.</div>
${template?.termsHtml ? `<div class="sh">ŞARTLAR VE SÖZLEŞME METNİ</div><div class="box">${fill(template.termsHtml)}</div>` : ""}`;
  const page2 = `<div style="break-before:page"></div>
<div class="sh">TEKLİF ONAYI</div>
<table class="ap"><tr><th>SATICI</th><th>ALICI / MÜŞTERİ</th></tr>
<tr><td><table class="ak"><tr><td class="k">Firma</td><td>${esc(brand.name)}</td></tr><tr><td class="k">Ad Soyad</td><td>${esc(d.preparerName ?? "")}</td></tr><tr><td class="k">Tarih</td><td></td></tr></table>
<div class="qr"><img src="${qr}" alt=""><div>Onay için karekodu okutun</div></div></td>
<td><table class="ak"><tr><td class="k">Firma</td><td>${esc(company.tradeTitle || company.name)}</td></tr><tr><td class="k">Ad Soyad</td><td>${esc(d.contactName ?? "")}</td></tr><tr><td class="k">Tarih</td><td></td></tr></table>
<div class="sig">İmza / Kaşe</div></td></tr></table>`;

  return { no: offer.no, html: `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>TEKLİF VE SÖZLEŞME FORMU — ${esc(offer.no)}</title><style>
@page { size: A4; margin: 12mm 12mm 13mm 12mm;
  @bottom-right { content: "Sayfa " counter(page) " / " counter(pages); vertical-align: top; margin-top: -3.4mm; font: 5.2pt "Open Sans", Arial, sans-serif; color: #6b7280; } }
* { box-sizing: border-box; }
html { zoom: 1.1; }
body { margin: 0; font-family: "Open Sans", "Segoe UI", Arial, sans-serif; font-size: 8.5px; color: #1f2937; }
.pg { width: 100%; border-collapse: collapse; } .pg > tfoot > tr > td { height: 13mm; } .pg > thead > tr > td, .pg > tbody > tr > td { padding: 0; }
.hd { display: table; width: 100%; border-bottom: 1.5px solid #1e3a5f; padding-bottom: 8px; }
.hd > div { display: table-cell; vertical-align: middle; } .hd .lg { width: 28%; } .hd .lg img { max-height: 30px; max-width: 150px; } .hd .nm { font-size: 12px; font-weight: 700; }
.hd .tt { text-align: center; font-size: 14px; font-weight: 700; color: #1e3a5f; letter-spacing: .3px; }
table { border-collapse: collapse; width: 100%; }
.meta { margin: 9px 0 22px; border: 1px solid #d1d9e6; } .meta td { padding: 6px 7px; border-right: 1px solid #d1d9e6; font-size: 8px; } .meta td.k { background: #eef3f8; font-weight: 700; width: 15%; }
.sh { background: #1e3a5f; color: #fff; font-weight: 700; font-size: 9px; padding: 9px 7px 6px; margin-top: 8px; }
.kv { border: 1px solid #d1d9e6; border-top: 0; } .kv td { padding: 5px 7px; border-bottom: 1px solid #e5e7eb; font-size: 8px; } .kv td.k { background: #f5f7fa; width: 20%; font-weight: 700; font-size: 7.5px; border-right: 1px solid #e5e7eb; }
.box { border: 1px solid #d1d9e6; border-top: 0; padding: 4px 7px; line-height: 1.85; font-size: 8px; } .box p { margin: 4px 0 6px; } .box.sm { font-size: 7px; line-height: 2; padding: 4px 7px; }
.it { border: 1px solid #d1d9e6; } .it th { background: #1e3a5f; color: #fff; font-size: 7.5px; padding: 6px; border-right: 1px solid #36507a; border-top: 1px solid #fff; }
.it td { padding: 6px; border-bottom: 1px solid #e5e7eb; border-right: 1px solid #e5e7eb; font-size: 7.5px; }
.c { text-align: center; } .r { text-align: right; } .l { text-align: left; }
.split { margin-top: 6px; } .split > tbody > tr > td, .split > tr > td { vertical-align: top; padding: 0; }
.tot { border: 1px solid #d1d9e6; } .tot td { padding: 6px; border-bottom: 1px solid #e5e7eb; font-size: 8.5px; } .tot td.k { text-align: right; font-weight: 700; background: #f5f7fa; border-right: 1px solid #e5e7eb; width: 58%; } .tot td.v { text-align: right; font-weight: 700; }
.tot tr.g td { background: #1e3a5f; color: #fff; font-size: 10.5px; padding: 8px 6px; }
.valid { margin: 18px 0 8px; font-size: 7px; color: #1e3a5f; }
.ap { border: 1px solid #d1d9e6; border-top: 0; } .ap th { font-size: 7.5px; padding: 6px; background: #f5f7fa; border-bottom: 1px solid #e5e7eb; width: 50%; }
.ap > tbody > tr > td, .ap > tr > td { width: 50%; vertical-align: top; padding: 4px 7px 7px; } .ap td + td { border-left: 1px solid #d1d9e6; }
.ak td { padding: 5px 0; font-size: 7.5px; } .ak td.k { color: #6b7280; width: 33%; }
.qr { text-align: center; margin-top: 4px; } .qr img { width: 50px; height: 50px; } .qr div { font-size: 6.5px; color: #6b7280; margin-top: 3px; }
.sig { text-align: center; font-size: 6.5px; color: #6b7280; margin-top: 28px; }
.ft { position: fixed; bottom: 0; left: 0; right: 0; display: table; width: 100%; border-top: 1px solid #e5e7eb; padding-top: 7px; font-size: 6.5px; color: #6b7280; line-height: 1.9; }
.ft > div { display: table-cell; vertical-align: top; } .ft b { color: #1f2937; } .ft .mid { width: 32%; } .ft .no { text-align: right; font-weight: 700; color: #1f2937; width: 22%; }
</style></head><body>
<table class="pg"><thead><tr><td>${head}</td></tr></thead><tfoot><tr><td></td></tr></tfoot><tbody><tr><td>${page1}${page2}</td></tr></tbody></table>
${foot}
</body></html>` };
}
