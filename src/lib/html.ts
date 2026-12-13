import "server-only";
import sanitize from "sanitize-html";

/** Zengin metin editöründen gelen HTML'i güvenli hale getirir */
export function cleanHtml(html: string | null | undefined): string {
  if (!html) return "";
  return sanitize(html, {
    allowedTags: ["p", "br", "b", "strong", "i", "em", "u", "s", "h1", "h2", "h3", "h4", "ul", "ol", "li", "blockquote",
      "table", "thead", "tbody", "tr", "th", "td", "a", "span", "div", "hr", "img"],
    allowedAttributes: { a: ["href", "target"], span: ["style", "data-var", "class"], div: ["style", "class"], p: ["style"], td: ["colspan", "rowspan", "style"], th: ["colspan", "rowspan", "style"], img: ["src", "alt", "width"] },
    allowedStyles: { "*": { "text-align": [/^(left|right|center|justify)$/], "font-weight": [/^\w+$/], color: [/^#[0-9a-f]{3,6}$/i], "page-break-before": [/^always$/] } },
    allowedSchemes: ["http", "https", "mailto", "data"],
  });
}

/** Orijinal teklif taslağı değişkenleri (_yetkili_ …) → bizim {anahtar} karşılıkları */
const ORIJINAL_DEGISKEN: Record<string, string> = {
  _yetkili_: "yetkili_kisi", _hazirlayan_: "hazirlayan", _teklifNo_: "teklif_no", _firma_: "firma_adi", _proposalDownloadUrl_: "teklif_link", _imza_: "eposta_imzasi",
};
/** Orijinal toEditorHtml: düz metin (\n ile paragraflar) → HTML; zaten HTML ise olduğu gibi */
export function metinHtml(text: string | null | undefined): string {
  const t = (text ?? "").replace(/\r\n|\r/g, "\n").trim();
  if (!t) return "";
  if (/<(p|br|ul|ol|li|strong|em|b|i|u|span|h[1-6]|div)\b[^>]*>/i.test(t)) return t;
  const e = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return t.split(/\n{2,}/).filter((b) => b.trim() !== "").map((b) => "<p>" + e(b).replace(/\n/g, "<br>") + "</p>").join("");
}

/** {degisken} yer tutucularını değerlerle doldurur (değerler HTML-escape edilir).
 *  Orijinal biçim de desteklenir: düz metin, _yetkili_ gibi değişkenler ve [yeni_sayfa] sayfa sonu. */
export function fillVars(html: string, vars: Record<string, string | number | null | undefined>, raw: string[] = []) {
  const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  html = metinHtml(html).replace(/\[yeni_sayfa\]/g, '<div style="page-break-before:always"></div>')
    .replace(/_(yetkili|hazirlayan|teklifNo|firma|proposalDownloadUrl|imza)_/g, (m) => `{${ORIJINAL_DEGISKEN[m]}}`);
  return html.replace(/\{([a-z_]+)\}/g, (m, k) => (k in vars ? (raw.includes(k) ? String(vars[k] ?? "") : esc(String(vars[k] ?? ""))) : m));
}
