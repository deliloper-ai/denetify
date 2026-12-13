import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import QRCode from "qrcode";

/* Hızlı Etiket çizicisi.
   Orijinal sunucu her etiketi 10 px/mm (254 dpi) resme çevirip PDF'e yerleştiriyor.
   Biz, düzenleyicinin kendi çizim işlevlerini (orijinal quick-label betiği) Node içinde çalıştırıp
   tuvaldeki HTML'in aynısını üretiyoruz; bu HTML Chrome ile PNG/PDF'e basılıyor. */

const KOK = path.join(process.cwd(), "public/build/assets");
const BETIK = readFileSync(path.join(KOK, "quick-label-D2pAn7de.js"), "utf8");

/** Tuval öğeleri için orijinal CSS kuralları (düzenleyici çizgileri ve tutamaçlar hariç). */
const FONT_DIZINI = path.join(process.cwd(), "public/fonts/dejavu");
const YAZI_TIPI = ([["", 400, "normal"], ["-Bold", 700, "normal"], ["-Oblique", 400, "italic"], ["-BoldOblique", 700, "italic"]] as const)
  .map(([e, w, st]) => `@font-face{font-family:"DejaVu Sans";src:url("file://${FONT_DIZINI}/DejaVuSans${e}.ttf") format("truetype");font-weight:${w};font-style:${st}}`).join("");
const CSS = `${YAZI_TIPI}*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff}
.ql-canvas{color:#0f172a;background:#fff;font-family:"DejaVu Sans",Verdana,Arial,sans-serif;position:relative;overflow:hidden}
.ql-canvas.is-sb{filter:grayscale(1)}.ql-canvas.is-sb .ql-el-text,.ql-canvas.is-sb .ql-el-text *{color:#000!important}
.ql-cerceve{z-index:5;pointer-events:none;width:100%;height:100%;position:absolute;top:0;bottom:0;left:0;right:0;overflow:visible}
.ql-el-kutu{z-index:-1;pointer-events:none;width:100%;height:100%;position:absolute;top:0;bottom:0;left:0;right:0;overflow:visible}
.ql-el{box-sizing:border-box;display:flex;position:absolute}
.ql-el-text{word-break:break-word;flex-wrap:wrap;align-content:center;align-items:center;width:100%;height:100%;line-height:1.18;display:flex;overflow:hidden}
.ql-el-text.is-line{white-space:nowrap;flex-wrap:nowrap}
.ql-el-pre{color:inherit;white-space:pre;font-size:.8em;font-weight:400}
.ql-el-box{border:2px solid #475569;flex:1;align-self:stretch;margin-left:.4em}
.ql-el-logo{align-items:center;width:100%;height:100%;display:flex;overflow:hidden}
.ql-el-logo.is-orta{justify-content:center}.ql-el-logo.is-sag{justify-content:flex-end}
.ql-el-logo img{object-fit:contain;max-width:100%;max-height:100%}
.ql-el-qr{justify-content:center;align-items:center;width:100%;height:100%;display:flex;overflow:hidden}
.ql-el-qr img{display:block}
.ql-rot{display:flex;position:absolute;top:50%;left:50%}
.ql-el-svg{width:100%;height:100%;display:block;overflow:visible}
.ql-el-parcalar{display:inline}`;

type Bilesen = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
export type EtiketVerisi = Record<string, string>;
export type Etiket = { size: string; kategori: string; sablon: unknown; degerler: EtiketVerisi; renkli: boolean; logo: string | null; gorsel: (id: string) => string };

let pencere: Record<string, unknown> | null = null;
/** Orijinal betik bir kez derlenir; her çizimde güncel boot verisiyle yeni bileşen alınır. */
function bilesen(boot: unknown): Bilesen {
  if (!pencere) {
    const window: Record<string, unknown> = { addEventListener() {}, removeEventListener() {} };
    const ctx = vm.createContext({
      window, console, Math, JSON, Object, Array, String, Number, Boolean, Date, RegExp, Error, Promise, URL,
      parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent, setTimeout, clearTimeout,
      document: { querySelector: () => null, addEventListener() {}, createElement: () => ({ style: {} }) },
      localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    });
    vm.runInContext(BETIK, ctx, { filename: "quick-label.js" });
    pencere = window;
  }
  pencere.__QUICK_LABEL__ = boot;
  return (pencere.quickLabelWizard as () => Bilesen)();
}

const kebap = (k: string) => k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
/** Stil nesnesi → öznitelik için kaçışlı CSS metni */
const stil = (o: Record<string, unknown> | string) => esc(typeof o === "string" ? o : Object.entries(o).filter(([, v]) => v !== "" && v != null).map(([k, v]) => `${kebap(k)}:${v}`).join(";"));
/** Etiket karekodu: kenar boşluksuz, EC=L (orijinal etiketlerde 28 karakter 25×25 modüle sığıyor) */
function qrSvg(text: string) {
  const q = QRCode.create(text, { errorCorrectionLevel: "L" }), n = q.modules.size;
  let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; ) {
    if (!q.modules.get(y, x)) { x++; continue; }
    let e = x; while (e < n && q.modules.get(y, e)) e++;
    d += `M${x} ${y}h${e - x}v1h-${e - x}z`; x = e;
  }
  return { n, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path d="${d}" fill="#000"/></svg>` };
}
const svgUri = (svg: string) => "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");

/** Bir etiketin tuval HTML'i (olcek = px/mm). */
export function etiketHtml(boot: unknown, e: Etiket, olcek = 10) {
  const c = bilesen(boot);
  Object.assign(c, { size: e.size, kategori: e.kategori, sablon: e.sablon, olcek, secili: null, renkli: e.renkli, logo: e.logo, onizlemeRapor: "" });
  c.degerler = () => e.degerler;
  const alan = c.alan();
  /** Siyah-beyaz baskıda orijinal konturları siyah basıyor */
  const kr = (r: string) => (e.renkli || !r || r === "none" ? r : "#000");
  let ic = "";
  for (const k of c.katmanlar() as { id: string }[]) {
    const id = k.id, o = c.oge(id), tur = c.tur(id);
    let d = "";
    if (c.kutuGorunur(id)) d += `<svg class="ql-el-kutu" viewBox="${c.svgKutu(id)}" preserveAspectRatio="none"><path d="${c.kutuYolu(id)}" fill="${o.zemin || "none"}" stroke="${o.kenar > 0 ? kr(o.kenarRenk) : "none"}" stroke-width="${o.kenar || 0}" stroke-dasharray="${c.kenarDizisi(id)}" stroke-linecap="${o.kenarDesen === "noktali" ? "round" : "butt"}" stroke-linejoin="${o.kose ? "round" : "miter"}"/></svg>`;
    if (tur === "logo" && e.logo) d += `<span class="ql-el-logo is-${esc(o.hiza)}"><img src="${e.logo}" alt=""/></span>`;
    if (c.kareMi(id)) {
      const icerik = tur === "kod" ? String(o.icerik || "") : String(e.degerler.qr || "");
      if (icerik) {
        // orijinal: 10 px/mm'de modül = ⌊kutu / (n + 4)⌋ piksel, ortalanmış
        const q = qrSvg(icerik), kutu = (Math.min(o.w, o.h) - 2 * c.icBosluk(id)) * 10;
        const boy = (Math.max(1, Math.floor(kutu / (q.n + 4))) * q.n / 10) * olcek;
        d += `<span class="ql-el-qr"><img src="${svgUri(q.svg)}" style="width:${boy}px;height:${boy}px" alt=""/></span>`;
      }
    }
    if (tur === "resim") { const u = e.gorsel(String(o.gorsel || "")); if (u) d += `<span class="ql-el-logo is-${esc(o.hiza)}"><img src="${u}" alt=""/></span>`; }
    if (tur === "cizgi") { const y = c.cizgiYolu(id); d += `<svg class="ql-el-svg" viewBox="${c.svgKutu(id)}" preserveAspectRatio="none"><path d="${y.cizgi}" fill="none" stroke="${kr(o.renk)}" stroke-width="${c.cizgiEni(id)}" stroke-dasharray="${c.desenDizisi(id)}" stroke-linecap="${o.desen === "noktali" ? "round" : "butt"}"/><path d="${y.ok}" fill="${kr(o.renk)}"/></svg>`; }
    if (tur === "sekil" && Number(o.kalinlik) > 0 || tur === "sekil" && o.zemin) {
      const k2 = c.sekilKenar(id);
      d += `<svg class="ql-el-svg" viewBox="${c.svgKutu(id)}" preserveAspectRatio="none"><path d="${c.sekilYolu(id)}" fill="${o.zemin || "none"}" stroke="${Number(o.kalinlik) > 0 ? kr(k2.renk) : "none"}" stroke-width="${k2.en}" stroke-dasharray="${k2.desen}" stroke-linejoin="${(o.bicim || "dikdortgen") === "dikdortgen" ? "miter" : "round"}" stroke-linecap="${o.desen === "noktali" ? "round" : "butt"}"/></svg>`;
    }
    if (c.yaziMi(id)) {
      let m = "";
      if (o.etiket) m += `<span class="ql-el-pre" style="${stil(c.onekStili(id))}">${esc(o.etiket + " ")}</span>`;
      if (tur === "kutu") m += `<span class="ql-el-box"></span>`;
      else if (tur === "yazi" && o.parcalar && o.parcalar.length) m += `<span class="ql-el-parcalar">${(c.parcalarGoster(id) as { p: unknown; m: string }[]).map((pp) => `<span style="${stil(c.parcaStili(pp.p, id))}">${esc(pp.m)}</span>`).join("")}</span>`;
      else m += `<span>${esc(c.deger(id) || "")}</span>`;
      d += `<span class="ql-rot" style="${stil(c.donukStili(id))}"><span class="ql-el-text${o.etiket !== undefined ? " is-line" : ""}" style="${stil(c.yaziStili(id))}">${m}</span></span>`;
    }
    ic += `<div class="ql-el" style="${stil(c.ogeStili(id))}">${d}</div>`;
  }
  if (c.sablon.cerceve) ic += `<svg class="ql-cerceve" viewBox="0 0 ${alan.w} ${alan.h}" preserveAspectRatio="none"><path d="${c.cerceveYolu()}" fill="none" stroke="${kr(c.sablon.cerceveRenk || "#94a3b8")}" stroke-width="${Math.max(c.sablon.cerceveKalinlik || 0.25, 1 / olcek)}"/></svg>`;
  return { w: alan.w as number, h: alan.h as number, html: `<div class="ql-canvas${e.renkli ? "" : " is-sb"}" lang="tr" style="${stil(c.tuvalStili())}">${ic}</div>` };
}

/** Tek etiket → bağımsız HTML belgesi (PNG için). */
export function etiketBelgesi(boot: unknown, e: Etiket, olcek = 10) {
  const t = etiketHtml(boot, e, olcek);
  return { ...t, belge: `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${t.html}</body></html>` };
}

/** Çok etiketli baskı belgesi: rulo boyutlarda sayfa başına bir etiket, A4'te ızgara. */
export function baskiBelgesi(boot: unknown, etiketler: Etiket[], izgara: [number, number, number, number, number] | null) {
  const olcek = 3.7795275591; // CSS px / mm → tuval birimleri mm ile birebir
  const parca = etiketler.map((e) => etiketHtml(boot, e, olcek));
  if (!parca.length) return { belge: "", sayfa: 0 };
  const { w, h } = parca[0];
  let govde = "", sayfa = 0;
  if (!izgara) {
    sayfa = parca.length;
    govde = parca.map((p) => `<section class="s">${p.html}</section>`).join("");
    return { sayfa, belge: `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><style>@page{size:${w}mm ${h}mm;margin:0}${CSS}.s{width:${w}mm;height:${h}mm;overflow:hidden;page-break-after:always;break-after:page}.s:last-child{page-break-after:auto;break-after:auto}</style></head><body>${govde}</body></html>` };
  }
  const [x0, y0, ax, ay, sutun] = izgara;
  const satir = Math.round((/a4x(\d+)/.exec(etiketler[0].size)?.[1] ? Number(/a4x(\d+)/.exec(etiketler[0].size)![1]) : sutun) / sutun);
  const sayfaBasina = sutun * satir;
  for (let i = 0; i < parca.length; i += sayfaBasina) {
    sayfa++;
    govde += `<section class="a4">${parca.slice(i, i + sayfaBasina).map((p, j) => `<div class="hucre" style="left:${x0 + (j % sutun) * ax}mm;top:${y0 + Math.floor(j / sutun) * ay}mm;width:${w}mm;height:${h}mm">${p.html}</div>`).join("")}</section>`;
  }
  return { sayfa, belge: `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><style>@page{size:A4;margin:0}${CSS}.a4{position:relative;width:210mm;height:297mm;overflow:hidden;page-break-after:always;break-after:page}.a4:last-child{page-break-after:auto;break-after:auto}.hucre{position:absolute;overflow:hidden}</style></head><body>${govde}</body></html>` };
}

/** Tek etiket → SVG resmi (foreignObject içinde tuval HTML'i). Önizleme ve galeri/kütüphane küçük resimleri için. */
export function etiketSvg(boot: unknown, e: Etiket, olcek = 10) {
  const t = etiketHtml(boot, e, olcek);
  const W = t.w * olcek, H = t.h * olcek;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><foreignObject x="0" y="0" width="${W}" height="${H}"><div xmlns="http://www.w3.org/1999/xhtml"><style>${CSS}</style>${t.html}</div></foreignObject></svg>`;
  return { w: W, h: H, svg };
}
