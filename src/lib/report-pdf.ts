import { cozulmusCevaplar } from "@/lib/report-yer-tutucu";
import "server-only";
import QRCode from "qrcode";
import type { Category, Question, TemplateSchema } from "@/lib/report-template/types";
import { asPassFail, computeDefects, FAIL, PASS, type Answers } from "@/lib/report-template/evaluate";
import { cleanHtml } from "@/lib/html";
import { companyProfile } from "@/lib/settings";
import { esc, pdfBrand } from "@/lib/pdf";
import { imzaBaskisi, imzaImg, type ImzaBaski } from "@/lib/islak-imza";
import { verifyUrl, type LoadedReport } from "@/lib/reports";

/**
 * Orijinal muayene raporu PDF'i (dompdf). Görünüm:
 * çerçeveli başlık (logo | firma adı, iletişim, rapor başlığı), pembe numaralı bölüm şeritleri,
 * mavi-gri etiket hücreleri, ■/○ seçimler, 9. bölümde muayene personeli + karekod, sabit alt bilgi ve "Sayfa x / y".
 */
const PINK = "#f2dcdb", BLUE = "#dce6f1";
const SEL = "■", UNSEL = "○";
const CODE: Record<string, string> = { [PASS]: "U", [FAIL]: "UD", "Uygulaması Yok": "UY", "Görülemedi": "G", "Diğer": "D" };
const CONFORMITY: Record<string, string> = {
  suitable: "Yapılan kontroller sonucunda ve mevcut şartlar altında, bir sonraki kontrol tarihine kadar kullanılmasında teknik yönden sakınca yoktur.",
  conditional: "Yapılan kontroller sonucunda belirtilen eksiklikler giderilmek şartıyla kullanılmasında teknik yönden sakınca yoktur.",
  unsuitable: "Yapılan kontroller sonucunda tespit edilen kusurlar nedeniyle kullanılması teknik yönden uygun değildir.",
  pending: "",
};
const pad = (n: number) => String(n).padStart(2, "0");
const ist = (d: Date) => Object.fromEntries(new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
  .formatToParts(d).map((x) => [x.type, x.value]));
const hm = (d: Date) => { const p = ist(d); return `${p.hour}:${p.minute}`; };
const day = (v?: string | null) => (v ? v.slice(0, 10).split("-").reverse().join(".") : "-");
const css = (v: unknown) => String(v ?? "").replace(/[\\"\n<]/g, "");
const dash = (v: unknown) => (v == null || v === "" ? "-" : esc(v));

function value(q: Question, v: unknown): string {
  if (q.type === "choice" && q.options?.length && !q.printOnlySelected) {
    const sel = (Array.isArray(v) ? v.map(String) : v == null ? [] : [String(v)]).map((x) => x.trim());
    return `<div class="opts">${q.options.map((o) => `<span class="opt">${sel.includes(o.trim()) ? SEL : UNSEL} ${esc(o.trim())}</span>`).join(" ")}</div>`;
  }
  if (q.type === "pass_fail") {
    const pf = asPassFail(v);
    return pf.v ? `${esc(CODE[pf.v] ?? pf.v)}${pf.note ? ` <span class="note">${esc(pf.note)}</span>` : ""}` : "-";
  }
  if (q.type === "long_text") return cleanHtml(String(v ?? "")) || "-";
  if (Array.isArray(v)) return dash(v.join(", "));
  return dash(v == null || v === "" ? "" : `${v}${q.unit ? ` ${q.unit}` : ""}`);
}
const pfCls = (q: Question, v: unknown) => {
  if (q.type !== "pass_fail") return "";
  const x = asPassFail(v).v;
  return x === PASS ? " ok" : x === FAIL ? " bad" : "";
};

/** Liste kategorisi: perRow sütun, sorular sütun sütun (yukarıdan aşağı) yerleşir */
function listHtml(c: Category, a: Answers, wide = false) {
  // firma bölümünde %…% değişkenli sorular üstteki sabit firma/metot satırlarıyla basılır (orijinal düzen)
  const qs = c.questions.filter((q) => !q.hideInPrint && !(wide && q.presetAnswer?.includes("%")));
  if (!qs.length) return "";
  const per = Math.max(1, Math.min(12, c.perRow || 1));
  if (per === 1) return `<table class="t">${qs.map((q) => `<tr><td class="l ${wide ? "w4" : "w1"}">${esc(q.text)}</td><td>${value(q, a[q.id])}</td></tr>`).join("")}</table>`;
  const rows = Math.ceil(qs.length / per);
  const cols = Array.from({ length: per }, (_, i) => qs.slice(i * rows, i * rows + rows));
  return `<table class="t grid">${Array.from({ length: rows }, (_, r) => `<tr>${cols.map((col) => {
    const q = col[r];
    return q ? `<td class="l">${esc(q.text)}</td><td>${value(q, a[q.id])}</td>` : `<td class="l"></td><td></td>`;
  }).join("")}</tr>`).join("")}</table>`;
}

function tableHtml(c: Category, a: Answers) {
  const qs = c.questions.filter((q) => !q.hideInPrint);
  const rows = (a[c.id] as Record<string, unknown>[] | undefined) ?? [];
  return `<table class="t tb"><tr>${qs.map((q) => `<th>${esc(q.text)}${q.unit ? ` (${esc(q.unit)})` : ""}</th>`).join("")}</tr>${
    (rows.length ? rows : [{}]).map((r) => `<tr>${qs.map((q) => `<td class="c${pfCls(q, r[q.id])}">${value(q, r[q.id])}</td>`).join("")}</tr>`).join("")}</table>`;
}

const approvedBadge = `<span class="onay"><svg width="22" height="26" viewBox="0 0 24 28"><path fill="#1f8a3b" d="M6 16l-3 10 5-2 3 4 2-8zM18 16l3 10-5-2-3 4-2-8z"/><circle cx="12" cy="10" r="9" fill="#1f8a3b"/><path fill="none" stroke="#fff" stroke-width="2.2" d="M7.5 10.2l3 3 6-6"/></svg>ONAYLIDIR</span>`;

export async function reportPdfHtml(d: LoadedReport, base: string, opt: { imza?: ImzaBaski | null; onayli?: boolean } = {}) {
  const [brand, profile] = await Promise.all([pdfBrand(d.r.tenantId), companyProfile(d.r.tenantId)]);
  const schemaV: TemplateSchema = d.version?.schema ?? { sections: [] };
  const a: Answers = cozulmusCevaplar(d);
  const title = (d.template?.name ?? d.product).toLocaleUpperCase("tr-TR");
  const qr = await QRCode.toDataURL(verifyUrl(base, d.r.verifyCode), { margin: 0, width: 220 });
  const start = d.r.inspectionAt, end = start ? new Date(start.getTime() + (d.durationMin ?? 60) * 60000) : null;
  const contact = [profile.phone, profile.email, profile.address].filter(Boolean).map(esc).join(" · ");
  const done = opt.onayli || d.r.status === "completed";
  /* Islak imza: yalnız onaylı raporda, muayene personelinin "raporlarda kullan" ayarı açıksa */
  const imza = opt.imza !== undefined ? opt.imza : done && d.assignee?.id ? await imzaBaskisi(d.assignee.id) : null;
  const ia = imza?.ayar.anchor, img = imza ? imzaImg(imza) : "";
  const defects = computeDefects(schemaV, a);

  let n = 0;
  const sec = (t: string, inner: string, imzaYeri = false) => `<div class="sec"${imzaYeri ? ' style="position:relative"' : ""}><div class="h">${++n}. ${esc(t)}</div>${inner}${imzaYeri ? img : ""}</div>`;
  const firmRows = `<table class="t">
    <tr><td class="l w1">Firma Adı</td><td>${dash(d.company.name)}</td></tr>
    <tr><td class="l w1">Periyodik Kontrol Adresi</td><td>${dash(d.wo.inspectionAddress)}</td></tr></table>
  <table class="t">
    <tr><td class="l w2">İSG-KATİP Sözleşme ID</td><td class="w3">${dash(d.contractNo)}</td><td class="l w2">SGK Sicil No</td><td>${dash(d.company.sgkNo)}</td></tr>
    <tr><td class="l w2">Rapor Numarası</td><td class="w3">${esc(d.r.no)}</td><td class="l w2">Rapor Tarihi</td><td>${day(d.r.reportDate)}</td></tr>
    <tr><td class="l w2">Periyodik Kontrol Başlangıç ve Bitiş Tarih ve Saati</td><td class="w3">${start && end ? `${hm(start)} - ${hm(end)}` : "-"}</td><td class="l w2">Bir Sonraki Periyodik Kontrol Tarihi</td><td>${day(d.r.nextInspectionDate)}</td></tr></table>`;
  const methodRow = `<table class="t"><tr><td class="l w4">Periyodik Kontrol Metodu ve Kapsamı</td><td>${dash(d.docs.map((x) => x.name).join(", "))}</td></tr></table>`;
  const devices = `<table class="t tb"><tr><th>Cihaz Adı</th><th>Seri No</th><th>Kalibrasyon Tarihi</th><th>Kalibrasyon Geçerlilik Tarihi</th></tr>${
    (d.devices.length ? d.devices : [null]).map((x) => {
      const s = (x?.snapshot ?? {}) as { calibration?: string; calibrationValidUntil?: string };
      return `<tr><td class="c">${dash(x?.name)}</td><td class="c">${dash(x?.serial)}</td><td class="c">${x ? day(s.calibration) : "-"}</td><td class="c">${x ? day(s.calibrationValidUntil) : "-"}</td></tr>`;
    }).join("")}</table>`;

  const body: string[] = [];
  const sections = schemaV.sections.filter((s) => !s.hidden);
  const firstIsFirm = /FİRMA/i.test(sections[0]?.title ?? "");
  const olcumBolumu = sections.findIndex((s) => /ÖLÇÜM ALETLERİ/i.test(s.title));
  if (!firstIsFirm) body.push(sec("FİRMA BİLGİLERİ", firmRows + methodRow));
  sections.forEach((s, i) => {
    const sub = (c: Category, j: number) => `${c.title ? `<div class="h2">${n}.${j + 1} ${esc(c.title.toLocaleUpperCase("tr-TR"))}</div>` : ""}${c.layout === "table" ? tableHtml(c, a) : listHtml(c, a, i === 0 && firstIsFirm)}`;
    let inner = "";
    if (i === olcumBolumu) inner = devices;
    else if (s.kind === "text") inner = `<div class="txt">${cleanHtml(String(a[s.id] ?? s.defaultHtml ?? "")) || "&nbsp;"}</div>`;
    else if (s.kind === "image") inner = `<div class="txt">&nbsp;</div>`;
    else {
      const cats = s.categories.filter((c) => !c.hidden);
      // bölüm numarası sec() içinde artacağı için alt başlıklar bir sonraki numarayla yazılır
      n++; inner = cats.map(sub).join(""); n--;
    }
    if (i === 0 && firstIsFirm) inner = firmRows + inner + methodRow;
    body.push(sec(s.title, inner));
    if (olcumBolumu < 0 && i === (firstIsFirm ? 1 : 0)) body.push(sec("ÖLÇÜM ALETLERİ BİLGİLERİ", devices));
  });
  body.push(sec("KUSUR AÇIKLAMALARI", `<div class="box">${defects.map((x) => `${x.no}. ${esc(x.question)}${x.row ? ` (satır ${x.row})` : ""}${x.note ? ` — ${esc(x.note)}` : ""}`).join("<br>") || "&nbsp;"}</div>`));
  body.push(sec("SONUÇ VE KANAAT", `<div class="res ${d.r.result}">${esc(d.r.customConformityText || CONFORMITY[d.r.result] || "")}${d.r.findings ? `<div class="fnd">${esc(d.r.findings)}</div>` : ""}</div>`));
  body.push(sec("PERİYODİK KONTROLLERİ YAPMAYA YETKİLİ KİŞİ BİLGİLERİ ve ONAY", `<table class="t sig">
    <tr><td class="l w5 blank"></td><th>Muayene Personeli</th><th class="qrh">Kare Kod</th></tr>
    <tr><td class="l w5">Adı Soyadı / Mesleği</td><td class="c">${dash(d.assignee?.name)}</td><td class="qr" rowspan="4"><img src="${qr}" alt=""></td></tr>
    <tr><td class="l w5">Bakanlık Kayıt No</td><td class="c">${dash(d.assignee?.regNo)}</td></tr>
    <tr><td class="l w5">Diploma No / Tarih</td><td class="c">${dash(d.assignee?.diploma)}</td></tr>
    <tr><td class="l w5">İmza</td><td class="c imza"${ia === "hucre" ? ' style="position:relative"' : ""}>${done ? approvedBadge : ""}${ia === "hucre" ? img : ""}</td></tr></table>`, ia === "tablo"));
  if (ia === "bosluk") body.push(`<div style="position:relative;height:14mm">${img}</div>`);

  const logo = brand.logo ? `<img src="${brand.logo}" alt="">` : `<div class="lname">${esc(brand.name)}</div>`;
  return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>${esc(d.r.no)}</title><style>
@page { size: A4; margin: 2mm 2mm 2mm 2mm;
  @bottom-left { content: "Sayfa " counter(page) " / " counter(pages); vertical-align: bottom; padding: 0 0 1.2mm 2.2mm; font: 6.6pt Calibri, Carlito, Arial, sans-serif; color: #333; }
  @bottom-right { content: "Rapor Formu No: ${css(d.template?.formNo)} | Kontrol Formu No: ${css(d.template?.controlFormNo)}"; vertical-align: bottom; padding: 0 2.2mm 1.2mm 0; font: 6.6pt Calibri, Carlito, Arial, sans-serif; color: #333; } }
* { box-sizing: border-box; }
html, body { margin: 0; font-family: Calibri, Carlito, "Segoe UI", Arial, sans-serif; font-size: 5.2pt; color: #111; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.wrap { padding: 0 2.2mm; }
.pg { width: 100%; border-collapse: collapse; } .pg > tbody > tr > td, .pg > thead > tr > td { padding: 0; } .pg > tfoot > tr > td { height: 13mm; padding: 0; }
.hdr { display: table; width: 100%; border: 1.2px solid #222; margin: 0 0 1.2mm; padding: 3.6mm 3mm; }
.hdr > div { display: table-cell; vertical-align: middle; }
.hdr .lg { width: 46mm; text-align: center; } .hdr .lg img { max-height: 16mm; max-width: 42mm; }
.hdr .lname { font-size: 13pt; font-weight: 800; }
.hdr .nm { font-size: 9.4pt; font-weight: 700; margin-bottom: 3.2mm; } .hdr .ct { font-size: 6.6pt; margin-bottom: 3mm; } .hdr .ti { font-size: 10.6pt; font-weight: 700; }
.sec { border: 1px solid #222; border-top: 0; } .sec:first-of-type { border-top: 1px solid #222; }
.h, .h2 { background: ${PINK}; padding: 0.6mm 1.2mm; border-top: 1px solid #222; } .h { font-weight: 700; } .h2 { font-weight: 400; }
.t { width: 100%; border-collapse: collapse; }
.t td, .t th { border: 1px solid #222; padding: 0.55mm 1.2mm; vertical-align: middle; text-align: left; }
.t tr > :first-child { border-left: 0; } .t tr > :last-child { border-right: 0; }
.t td.l { background: ${BLUE}; font-weight: 700; } .t td.blank { background: #fff; }
.t th { background: ${BLUE}; font-weight: 700; text-align: center; }
.t .w1 { width: 17%; } .t .w2 { width: 30%; } .t .w3 { width: 20%; } .t .w4 { width: 23.8%; } .t .w5 { width: 14%; }
.t.grid { table-layout: fixed; } .t.grid td.l { width: 15%; } .t.grid td { width: 10%; }
.t .c { text-align: center; } .t td.ok { color: #1f8a3b; background: #e2efda; font-weight: 700; } .t td.bad { color: #c00000; background: #fde2e2; font-weight: 700; }
.opts .opt { display: inline-block; margin-right: 1.4mm; } .note { font-weight: 400; color: #333; }
.txt { padding: 0.8mm 1.2mm; line-height: 1.45; border-top: 1px solid #222; } .txt p { margin: 0; }
.box { min-height: 9mm; padding: 1mm 1.2mm; border-top: 1px solid #222; }
.res { padding: 1.2mm; border-top: 1px solid #222; font-size: 6.8pt; } .res.suitable { color: #1f8a3b; } .res.conditional { color: #b45309; } .res.unsuitable { color: #c00000; } .res .fnd { color: #111; margin-top: 1mm; white-space: pre-line; }
.sig .qr { width: 13%; text-align: center; } .sig .qr img { width: 14mm; height: 14mm; } .sig th.qrh { width: 13%; } .sig td { height: 5.6mm; }
.onay { display: inline-flex; align-items: center; gap: 1.6mm; color: #1f8a3b; font-weight: 700; letter-spacing: 0.3px; } .onay svg { width: 5mm; height: 6mm; }
.ft { position: fixed; bottom: 0; left: 0; right: 0; padding: 1.6mm 2.2mm 0; border-top: 1px solid #ddd; font-size: 6pt; color: #333; line-height: 1.75; }
</style></head><body>
<div class="ft"><div>Sonuçlar yalnızca incelenen ürün, parti veya proses için geçerlidir. <b>${esc(brand.name)}</b> ve müşteri izni olmadan rapor çoğaltılamaz veya paylaşılamaz.</div><div>İmzasız nüshalar geçerli değildir.</div><div>&nbsp;</div>${ia === "altbilgi" ? img : ""}</div>${ia === "sayfa" ? img : ""}
<table class="pg"><tfoot><tr><td></td></tr></tfoot><tbody><tr><td><div class="wrap">
<div class="hdr"><div class="lg">${logo}</div><div><div class="nm">${esc(brand.name)}</div><div class="ct">${contact}</div><div class="ti">${esc(title)}</div></div></div>
${body.join("\n")}
</div></td></tr></tbody></table>
</body></html>`;
}

/** /admin/reports/{id}/download-pdf ve /pdf/view ortak: yetki + üretim + yanıt */
export async function reportPdfResponse(req: Request, id: number, inline: boolean) {
  const { getCurrentUser } = await import("@/lib/auth/session");
  const { loadReport } = await import("@/lib/reports");
  const { appUrl } = await import("@/lib/mail");
  const { audit } = await import("@/lib/audit");
  const { htmlToPdf, pdfResponse } = await import("@/lib/pdf");
  const user = await getCurrentUser();
  if (!user) return Response.json({ message: "Yetkisiz" }, { status: 401 });
  const d = await loadReport({ id, tenantId: user.tenantId });
  if (!d) return Response.json({ message: "Rapor bulunamadı." }, { status: 404 });
  const company = user.kind === "company";
  const allowed = company ? d.r.companyId === user.companyId && user.can("my_reports.view") && d.r.status === "completed"
    : user.can("reports.view") || user.can("reports.download") || d.r.assignedUserId === user.id || d.r.approverUserId === user.id;
  if (!allowed) return Response.json({ message: "Yetkisiz" }, { status: 403 });
  if (!inline) await audit({ tenantId: user.tenantId, entityType: "report", entityId: id, action: company ? "downloaded" : "pdf_opened", actorUserId: user.id, actorType: company ? "customer" : "user" });
  try { return pdfResponse(await htmlToPdf(await reportPdfHtml(d, appUrl(req.headers.get("host")))), `${d.r.no}.pdf`, inline); }
  catch (e) { console.error("Rapor PDF üretilemedi", e); return Response.json({ message: "PDF oluşturulamadı." }, { status: 500 }); }
}
