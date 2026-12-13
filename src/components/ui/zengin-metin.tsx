"use client";
/* eslint-disable react-hooks/refs, react-hooks/immutability -- contentEditable editörü DOM düğümlerini (seçim, görsel, tablo hücresi) doğrudan değiştirir */

/**
 * Orijinal DÜZLEM "zengin metin" editörü (rapor Not / Metin alanı) — aynı DOM, aynı sınıflar (dz-zm-*), aynı metinler.
 * Orijinal TipTap kullanıyor; burada aynı araç çubuğu contentEditable üzerine kuruldu (ek paket yok).
 */
import { createContext, Fragment, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { deleteSnippet, listSnippets, saveSnippet } from "@/app/(app)/admin/reports/snippet-actions";

const FONTS: [string, string | null][] = [["Varsayılan", null], ["Arial", "arial"], ["Calibri", "calibri"], ["Georgia", "georgia"], ["Tahoma", "tahoma"], ["Times New Roman", '"times new roman"'], ["Verdana", "verdana"], ["Eş aralıklı", '"dejavu sans mono"']];
const SIZES = [null, 8, 10, 12, 14, 18, 24];
const SPACING: [string, string | null][] = [["Varsayılan", null], ["1", "1"], ["1,15", "1.15"], ["1,5", "1.5"], ["2", "2"]];
const COLORS = ["#000000", "#434343", "#666666", "#999999", "#cccccc", "#ffffff", "#c00000", "#e60000", "#ff9900", "#ffff00", "#00b050", "#008a00", "#00b0f0", "#0066cc", "#002060", "#7030a0", "#f4cccc", "#fce5cd", "#fff2cc", "#d9ead3", "#cfe2f3", "#d9d2e9"];
const CHARS = "©®™°±×÷≤≥≠≈µΩ∑√∞€₺$£§¶•…–—«»‰½¼¾²³αβγΔπØ→←↑↓✓✗".split("");
const FIELDS: [string, [string, string][]][] = [
  ["Rapor", [["%work_order_reports.report_number%", "Rapor numarası"], ["%work_order_reports.report_date%", "Rapor tarihi"], ["%work_order_reports.inspection_date%", "Muayene tarihi"], ["%work_order_reports.next_inspection_date%", "Sonraki muayene tarihi"], ["%work_order_reports.start_time%", "Muayene başlangıç saati"], ["%work_order_reports.end_time%", "Muayene bitiş saati"], ["%work_order_reports.service_name%", "Hizmet / rapor adı"], ["%work_order_reports.service_code%", "Hizmet kodu"], ["%work_order_reports.contract_id%", "Sözleşme no"]]],
  ["İş emri", [["%work_orders.number%", "İş emri no"], ["%work_orders.date%", "İş emri tarihi"], ["%work_orders.inspection_address%", "Muayene adresi"]]],
  ["Firma", [["%companies.name%", "Firma adı"], ["%companies.trade_name%", "Ticari unvan"], ["%companies.address%", "Firma adresi"], ["%companies.city%", "Firma il"], ["%companies.district%", "Firma ilçe"], ["%companies.phone%", "Firma telefon"], ["%companies.email%", "Firma e-posta"], ["%companies.tax_number%", "Vergi no"], ["%companies.tax_office%", "Vergi dairesi"], ["%companies.sgk_registration_no%", "SGK sicil no"], ["%company_officials.name%", "Firma yetkilisi"], ["%company_officials.title%", "Firma yetkilisi unvanı"]]],
  ["Personel", [["%inspectors.name%", "Muayene personeli"], ["%inspectors.title%", "Muayene personeli unvanı"], ["%assigned_users.name%", "Raporu dolduran"], ["%approvers.name%", "Rapor onaylayıcısı"]]],
  ["Ölçüm cihazı / doküman", [["%devices.name%", "Cihaz adı"], ["%devices.manufacturer%", "Cihaz markası"], ["%devices.model%", "Cihaz modeli"], ["%devices.serial_number%", "Cihaz seri no"], ["%devices.last_calibration_date%", "Kalibrasyon tarihi"], ["%devices.next_calibration_date%", "Kalibrasyon geçerlilik tarihi"], ["%documentations.name%", "Doküman adı"]]],
];

type MenuKey = "para" | "font" | "size" | "color" | "hilite" | "align" | "spacing" | "link" | "grid" | "table" | "chars" | "field" | "snip" | "find" | "more";
const BLOCKS = "P,H1,H2,H3,H4,H5,H6,LI,BLOCKQUOTE,TD,TH,DIV";

const Ikon = ({ n }: { n: string }) => <span className="material-icons dz-zm-ikon" aria-hidden="true">{n}</span>;
const Ok = () => <span className="material-icons dz-zm-ok" aria-hidden="true">arrow_drop_down</span>;
const noBlur = (e: React.MouseEvent) => e.preventDefault();

type Ctx = { menu: { k: MenuKey; x: number; y: number } | null; openMenu: (k: MenuKey, e: React.MouseEvent<HTMLElement>) => void; close: () => void };
const ZmCtx = createContext<Ctx>({ menu: null, openMenu: () => {}, close: () => {} });

function Btn({ t, n, on, pressed, dis }: { t: string; n: string; on: () => void; pressed?: boolean; dis?: boolean }) {
  return <button type="button" className={`dz-zm-dugme${pressed ? " dz-zm-aktif" : ""}`} title={t} aria-label={t} {...(pressed !== undefined ? { "aria-pressed": pressed } : {})} disabled={dis} onMouseDown={noBlur} onClick={on}><Ikon n={n} /></button>;
}
function Drop({ k, t, n, text, wide, dis, children }: { k: MenuKey; t: string; n?: string; text?: string; wide?: boolean; dis?: boolean; children: React.ReactNode }) {
  const { menu, openMenu } = useContext(ZmCtx);
  return (
    <div className="dz-zm-acilir">
      <button type="button" className={`dz-zm-dugme dz-zm-acilir-dugme${wide ? " dz-zm-genis" : ""}`} title={t} aria-label={t} aria-haspopup="true" aria-expanded={menu?.k === k} disabled={dis} onMouseDown={noBlur} onClick={(e) => openMenu(k, e)}>
        {n && <Ikon n={n} />}{text && <span className="dz-zm-dugme-metin">{text}</span>}<Ok />
      </button>
      {menu?.k === k && createPortal(<div className="dz-zm-menu" role="menu" style={{ left: menu.x, top: menu.y }} onMouseDown={(e) => { if (!(e.target as HTMLElement).matches("input")) e.preventDefault(); }}>{children}</div>, document.body)}
    </div>
  );
}
function Oge({ children, on, cls, dis, title, style }: { children: React.ReactNode; on: () => void; cls?: string; dis?: boolean; title?: string; style?: React.CSSProperties }) {
  return <button type="button" role="menuitem" className={`dz-zm-oge${cls ? ` ${cls}` : ""}`} disabled={dis} title={title} style={style} onClick={on}>{children}</button>;
}
const M = ({ children }: { children: React.ReactNode }) => <span className="dz-zm-dugme-metin">{children}</span>;
function Palet({ on, clear }: { on: (c: string | null) => void; clear: string }) {
  const { close } = useContext(ZmCtx);
  return (<>
    <div className="dz-zm-palet">{COLORS.map((c) => <button key={c} type="button" role="menuitem" className="dz-zm-renk" title={c} aria-label={c} style={{ backgroundColor: c }} onClick={() => { on(c); close(); }} />)}</div>
    <div className="dz-zm-palet-alt"><span className="dz-zm-etiket">Özel:</span><input type="color" className="dz-zm-ozel-renk" title="Özel renk" aria-label="Özel renk seç" onChange={(e) => on(e.target.value)} /><button type="button" className="dz-zm-oge" onClick={() => { on(null); close(); }}>{clear}</button></div>
  </>);
}

export type ZmDegisken = { belirtec: string; etiket: string; aciklama: string };
export type ZmKontrol = { degiskenEkle: (b: string) => void; htmlYaz: (h: string) => void };

export function ZenginMetin({ name, defaultValue = "", onChange, upload, readOnly, height, kip = "rapor", degiskenler = [], etiket = "Not / metin içeriği", kontrol, dataField }: {
  name: string; defaultValue?: string; onChange?: (html: string) => void;
  /** "eposta": orijinal duzlemZenginMetinOlustur(…, { kip: 'eposta' }) — görsel/hazır metin yok, "Değişken" menüsü */
  kip?: "rapor" | "eposta"; degiskenler?: ZmDegisken[]; etiket?: string; kontrol?: React.RefObject<ZmKontrol | null>; dataField?: string;
  /** görsel ekleme: dosyayı yükleyip adresini döner; yoksa görsel düğmesi uyarı verir */
  upload?: (f: File) => Promise<string | { error: string }>; readOnly?: boolean; height?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const ed = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const fileIn = useRef<HTMLInputElement>(null);
  const range = useRef<Range | null>(null);
  const hist = useRef<{ list: string[]; i: number }>({ list: [defaultValue], i: 0 });
  const histT = useRef(0);
  const [html, setHtml] = useState(defaultValue);
  const [menu, setMenu] = useState<{ k: MenuKey; x: number; y: number } | null>(null);
  const [st, setSt] = useState({ b: false, i: false, u: false, s: false, sub: false, sup: false, ul: false, ol: false, q: false, block: "P", align: "left", inTable: false, undo: false, redo: false });
  const [source, setSource] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [imgBox, setImgBox] = useState<{ l: number; t: number; w: number; h: number } | null>(null);
  const [hidden, setHidden] = useState(0); // taşan grup sayısı
  const grupGen = useRef<number[]>([]); // araç grubu genişlikleri (taşma hesabı)
  const [grid, setGrid] = useState<[number, number]>([0, 0]);
  const [linkV, setLinkV] = useState("");
  const [msg, setMsg] = useState("");
  const [q, setQ] = useState(""); const [rep, setRep] = useState("");
  const [snips, setSnips] = useState<{ id: number; metin: string }[]>([]);
  const [confirmDel, setConfirmDel] = useState<number | null>(null);

  useEffect(() => { if (ed.current) ed.current.innerHTML = defaultValue; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!kontrol) return;
    kontrol.current = {
      degiskenEkle: (b) => { const r = range.current; ed.current?.focus(); if (r) { const sl = document.getSelection(); sl?.removeAllRanges(); sl?.addRange(r); } document.execCommand("insertText", false, b); const h = ed.current?.innerHTML ?? ""; setHtml(h); onChange?.(h); },
      htmlYaz: (h) => { if (ed.current) ed.current.innerHTML = h; setHtml(h); },
    };
  });

  /* ── durum ── */
  const emit = useCallback((push = true) => {
    const h = ed.current?.innerHTML ?? "";
    setHtml(h); onChange?.(h);
    if (push) {
      clearTimeout(histT.current);
      histT.current = window.setTimeout(() => {
        const H = hist.current; if (H.list[H.i] === h) return;
        H.list = [...H.list.slice(0, H.i + 1), h].slice(-100); H.i = H.list.length - 1;
        setSt((s) => ({ ...s, undo: H.i > 0, redo: false }));
      }, 300);
    }
  }, [onChange]);
  const blockOf = (n: Node | null): HTMLElement | null => {
    let e: Node | null = n; while (e && e !== ed.current) { if (e.nodeType === 1 && BLOCKS.includes((e as HTMLElement).tagName)) return e as HTMLElement; e = e.parentNode; }
    return null;
  };
  const refresh = useCallback(() => {
    const sel = document.getSelection(); if (!sel?.rangeCount || !ed.current?.contains(sel.anchorNode)) return;
    range.current = sel.getRangeAt(0).cloneRange();
    const b = blockOf(sel.anchorNode); let p: Node | null = sel.anchorNode, quote = false, table = false;
    while (p && p !== ed.current) { const t = (p as HTMLElement).tagName; if (t === "BLOCKQUOTE") quote = true; if (t === "TD" || t === "TH") table = true; p = p.parentNode; }
    const qs = (c: string) => { try { return document.queryCommandState(c); } catch { return false; } };
    const al = b ? getComputedStyle(b).textAlign : "left";
    setSt((s) => ({ ...s, b: qs("bold"), i: qs("italic"), u: qs("underline"), s: qs("strikeThrough"), sub: qs("subscript"), sup: qs("superscript"), ul: qs("insertUnorderedList"), ol: qs("insertOrderedList"),
      q: quote, inTable: table, block: b?.tagName ?? "P", align: al === "center" ? "center" : al === "right" || al === "end" ? "right" : al === "justify" ? "justify" : "left" }));
  }, []);
  useEffect(() => { document.addEventListener("selectionchange", refresh); return () => document.removeEventListener("selectionchange", refresh); }, [refresh]);

  const restore = () => { const r = range.current; ed.current?.focus(); if (r) { const s = document.getSelection(); s?.removeAllRanges(); s?.addRange(r); } };
  const exec = (cmd: string, arg?: string) => { restore(); document.execCommand("styleWithCSS", false, "true"); document.execCommand(cmd, false, arg); emit(); refresh(); };
  const close = () => { setMenu(null); setConfirmDel(null); };
  const insertHtml = (h: string) => { restore(); document.execCommand("insertHTML", false, h); emit(); };
  const blocksInSel = (): HTMLElement[] => {
    const r = range.current; if (!r || !ed.current) return [];
    const all = [...ed.current.querySelectorAll<HTMLElement>("p,h2,h3,h4,li,blockquote,div")].filter((e) => r.intersectsNode(e) && !e.querySelector("p,h2,h3,h4,li"));
    const b = blockOf(r.startContainer); return all.length ? all : b ? [b] : [];
  };
  const wrapSpan = (style: Partial<CSSStyleDeclaration>) => {
    restore(); const sel = document.getSelection(); if (!sel?.rangeCount) return;
    const r = sel.getRangeAt(0); if (r.collapsed) return;
    const span = document.createElement("span"); Object.assign(span.style, style);
    span.appendChild(r.extractContents()); r.insertNode(span);
    sel.removeAllRanges(); const nr = document.createRange(); nr.selectNodeContents(span); sel.addRange(nr); emit(); refresh();
  };
  const undo = (d: -1 | 1) => {
    const H = hist.current; const ni = H.i + d; if (ni < 0 || ni >= H.list.length || !ed.current) return;
    H.i = ni; ed.current.innerHTML = H.list[ni]; emit(false); setSt((s) => ({ ...s, undo: ni > 0, redo: ni < H.list.length - 1 }));
  };

  /* ── menüler ── */
  const openMenu = (k: MenuKey, e: React.MouseEvent<HTMLElement>) => {
    if (menu?.k === k) return close();
    const r = e.currentTarget.getBoundingClientRect();
    setMenu({ k, x: Math.min(r.left, window.innerWidth - 360), y: r.bottom + 2 }); setMsg(""); setGrid([0, 0]);
    if (k === "snip") { setQ(""); setMsg("Yükleniyor…"); listSnippets().then((x) => { setSnips(x); setMsg(""); }).catch(() => setMsg("Hazır metinler alınamadı (bağlantı yok).")); }
    if (k === "find" || k === "field") setQ("");
    if (k === "link") { let a: Node | null = range.current?.startContainer ?? null; while (a && (a as HTMLElement).tagName !== "A") a = a.parentNode; setLinkV((a as HTMLAnchorElement | null)?.getAttribute("href") ?? ""); }
  };
  useEffect(() => {
    if (!menu) return;
    const out = (e: MouseEvent) => { const t = e.target as HTMLElement; if (!t.closest(".dz-zm-menu") && !t.closest(".dz-zm-acilir-dugme")) close(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("mousedown", out); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", out); document.removeEventListener("keydown", esc); };
  }, [menu]);

  /* ── tam ekran ── */
  useEffect(() => {
    document.documentElement.classList.toggle("dz-zm-tam-acik", full);
    if (!full) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setFull(false); };
    document.addEventListener("keydown", esc); return () => document.removeEventListener("keydown", esc);
  }, [full]);

  /* ── taşma: sığmayan gruplar "Diğer araçlar" menüsüne ── */
  useLayoutEffect(() => {
    const el = bar.current; if (!el) return;
    const calc = () => {
      if (!el.clientWidth) return; // gizli sekmede ölçüm yapılmaz
      /* gizlenen gruplar DOM'da olmadığından genişlikleri ilk ölçümde saklanır */
      el.querySelectorAll<HTMLElement>(":scope > .dz-zm-grup").forEach((g, i) => { if (g.offsetWidth) grupGen.current[i] = g.offsetWidth; });
      const avail = el.clientWidth - 64; let used = 0, n = 0;
      grupGen.current.forEach((w) => { used += w + 4; if (used > avail) n++; });
      if (used <= el.clientWidth - 8) n = 0;
      setHidden(n);
    };
    calc(); const ro = new ResizeObserver(calc); ro.observe(el); return () => ro.disconnect();
  }, [source]);

  /* ── tablo işlemleri ── */
  const cell = (): HTMLTableCellElement | null => { let n: Node | null = range.current?.startContainer ?? null; while (n && n !== ed.current) { if ((n as HTMLElement).tagName === "TD" || (n as HTMLElement).tagName === "TH") return n as HTMLTableCellElement; n = n.parentNode; } return null; };
  const tbl = (fn: (c: HTMLTableCellElement, row: HTMLTableRowElement, table: HTMLTableElement) => void) => { const c = cell(); if (!c) return; fn(c, c.parentElement as HTMLTableRowElement, c.closest("table")!); emit(); close(); };
  const newCell = (tag = "td") => { const c = document.createElement(tag); c.innerHTML = "<p><br></p>"; return c; };
  const tableOps: [string, () => void, string?][] = [
    ["Üste satır ekle", () => tbl((c, r) => { const n = document.createElement("tr"); [...r.cells].forEach(() => n.appendChild(newCell())); r.before(n); })],
    ["Alta satır ekle", () => tbl((c, r) => { const n = document.createElement("tr"); [...r.cells].forEach(() => n.appendChild(newCell())); r.after(n); })],
    ["Sola sütun ekle", () => tbl((c, r, t) => { const i = c.cellIndex; [...t.rows].forEach((row) => row.cells[i]?.before(newCell(row.cells[i]?.tagName.toLowerCase()))); })],
    ["Sağa sütun ekle", () => tbl((c, r, t) => { const i = c.cellIndex; [...t.rows].forEach((row) => row.cells[i]?.after(newCell(row.cells[i]?.tagName.toLowerCase()))); })],
    ["Satırı sil", () => tbl((c, r, t) => { r.remove(); if (!t.rows.length) t.remove(); })],
    ["Sütunu sil", () => tbl((c, r, t) => { const i = c.cellIndex; [...t.rows].forEach((row) => row.cells[i]?.remove()); if (!t.rows[0]?.cells.length) t.remove(); })],
    ["Hücreleri birleştir", () => tbl((c) => { const n = c.nextElementSibling as HTMLTableCellElement | null; if (!n) return; c.colSpan = (c.colSpan || 1) + (n.colSpan || 1); c.innerHTML += n.innerHTML; n.remove(); })],
    ["Hücreyi böl", () => tbl((c) => { const k = c.colSpan || 1; if (k < 2) return; c.colSpan = 1; for (let i = 1; i < k; i++) c.after(newCell(c.tagName.toLowerCase())); })],
    ["Başlık satırı aç / kapat", () => tbl((c, r, t) => { const first = t.rows[0]; const toTh = first.cells[0]?.tagName === "TD"; [...first.cells].forEach((x) => { const y = document.createElement(toTh ? "th" : "td"); y.innerHTML = x.innerHTML; if (x.colSpan > 1) y.colSpan = x.colSpan; y.style.cssText = x.style.cssText; x.replaceWith(y); }); })],
  ];

  /* ── görsel ── */
  useLayoutEffect(() => {
    if (!img || !ed.current?.contains(img)) { setImgBox(null); return; }
    const body = ed.current.parentElement!; const a = img.getBoundingClientRect(), b = body.getBoundingClientRect();
    setImgBox({ l: a.left - b.left + body.scrollLeft, t: a.top - b.top + body.scrollTop, w: a.width, h: a.height });
  }, [img, html]);
  const pickImage = async (f?: File) => {
    if (!f) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(f.type)) return setMsg("Yalnızca PNG, JPG veya WebP görsel eklenebilir.");
    if (f.size > 12 * 1024 * 1024) return setMsg("Görsel en çok 12 MB olabilir.");
    if (!upload) return setMsg("Görsel için önce taslağı kaydedin.");
    const r = await upload(f).catch(() => ({ error: "Görsel yüklenemedi." }));
    if (typeof r !== "string") return setMsg(r.error);
    insertHtml(`<img src="${r}" alt="" style="width: 50%;">`);
  };
  const rotate = async (deg: number) => {
    if (!img || !upload) return;
    try {
      const bmp = await createImageBitmap(await (await fetch(img.src)).blob());
      const c = document.createElement("canvas"); c.width = bmp.height; c.height = bmp.width;
      const x = c.getContext("2d")!; x.translate(c.width / 2, c.height / 2); x.rotate((deg * Math.PI) / 180); x.drawImage(bmp, -bmp.width / 2, -bmp.height / 2);
      const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/png"));
      const r = await upload(new File([blob!], "gorsel.png", { type: "image/png" }));
      if (typeof r !== "string") return setMsg("Görsel döndürülemedi.");
      img.src = r; emit();
    } catch { setMsg("Görsel döndürülemedi."); }
  };
  const imgAlign = (a: "left" | "center" | "right") => { if (!img) return; img.style.display = a === "center" ? "block" : "inline-block"; img.style.marginLeft = a === "left" ? "" : "auto"; img.style.marginRight = a === "right" ? "" : a === "center" ? "auto" : ""; img.style.float = ""; if (a === "right") { img.style.display = "block"; img.style.marginLeft = "auto"; } emit(); setImg(img); };
  const imgWidth = (p: number) => { if (!img) return; img.style.width = `${Math.max(5, Math.min(100, p))}%`; img.style.height = "auto"; emit(); };
  const dragResize = (e: React.PointerEvent) => {
    if (!img || !ed.current) return; e.preventDefault();
    const W = ed.current.clientWidth, x0 = e.clientX, w0 = img.getBoundingClientRect().width;
    const mv = (ev: PointerEvent) => imgWidth(Math.round(((w0 + ev.clientX - x0) / W) * 100));
    const up = () => { document.removeEventListener("pointermove", mv); document.removeEventListener("pointerup", up); setImg(img); };
    document.addEventListener("pointermove", mv); document.addEventListener("pointerup", up);
  };

  /* ── bul / değiştir ── */
  const findAll = (needle: string) => {
    const res: Range[] = []; if (!needle || !ed.current) return res;
    const w = document.createTreeWalker(ed.current, NodeFilter.SHOW_TEXT); const n = needle.toLocaleLowerCase("tr");
    for (let t = w.nextNode(); t; t = w.nextNode()) { const s = t.textContent!.toLocaleLowerCase("tr"); let i = s.indexOf(n); while (i >= 0) { const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + needle.length); res.push(r); i = s.indexOf(n, i + needle.length); } }
    return res;
  };
  const findNext = () => {
    const all = findAll(q); if (!all.length) { setMsg("Bulunamadı."); return null; }
    const cur = range.current; const nx = all.find((r) => cur && r.compareBoundaryPoints(Range.START_TO_START, cur) > 0 && r.compareBoundaryPoints(Range.START_TO_END, cur) >= 0) ?? all[0];
    const s = document.getSelection(); s?.removeAllRanges(); s?.addRange(nx); range.current = nx.cloneRange();
    (nx.startContainer.parentElement)?.scrollIntoView({ block: "nearest" }); setMsg(`${all.indexOf(nx) + 1} / ${all.length}`); return nx;
  };
  const replaceOne = () => { const r = range.current; if (r && r.toString().toLocaleLowerCase("tr") === q.toLocaleLowerCase("tr") && q) { r.deleteContents(); if (rep) r.insertNode(document.createTextNode(rep)); emit(); } findNext(); };
  const replaceAll = () => { const all = findAll(q); if (!all.length) { setMsg("Bulunamadı."); return; } all.reverse().forEach((r) => { r.deleteContents(); if (rep) r.insertNode(document.createTextNode(rep)); }); ed.current?.normalize(); emit(); setMsg(`${all.length} yerde değiştirildi.`); };

  const plain = html.replace(/<(br|\/p|\/h\d|\/li|\/td|\/th)[^>]*>/gi, " ").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&[a-z]+;/g, "x");
  const wc = plain.trim() ? plain.trim().split(/\s+/).length : 0;
  const cc = html.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&[a-z]+;/g, "x").length;

  /* ── araç çubuğu ── */
  const setBlock = (tag: string) => { exec("formatBlock", `<${tag}>`); close(); };
  const paraLabel = { H2: "Başlık 1", H3: "Başlık 2", H4: "Başlık 3" }[st.block] ?? "Paragraf";
  const alignIcon = { left: "format_align_left", center: "format_align_center", right: "format_align_right", justify: "format_align_justify" }[st.align];

  const groups: React.ReactNode[] = [
    <><Btn t="Geri al (Ctrl+Z)" n="undo" dis={!st.undo} on={() => undo(-1)} /><Btn t="Yinele (Ctrl+Y)" n="redo" dis={!st.redo} on={() => undo(1)} /></>,
    <>
      <Drop k="para" t="Paragraf / başlık" text={paraLabel} wide>
        <Oge on={() => setBlock("p")}><M>Paragraf</M></Oge><Oge cls="dz-zm-oge-h2" on={() => setBlock("h2")}><M>Başlık 1</M></Oge>
        <Oge cls="dz-zm-oge-h3" on={() => setBlock("h3")}><M>Başlık 2</M></Oge><Oge cls="dz-zm-oge-h4" on={() => setBlock("h4")}><M>Başlık 3</M></Oge>
      </Drop>
      <Drop k="font" t="Yazı tipi" n="font_download">{FONTS.map(([l, f]) => <Oge key={l} style={f ? { fontFamily: f } : undefined} on={() => { wrapSpan({ fontFamily: f ?? "" }); close(); }}><M>{l}</M></Oge>)}</Drop>
      <Drop k="size" t="Yazı boyutu" n="format_size">{SIZES.map((z) => <Oge key={z ?? 0} on={() => { wrapSpan({ fontSize: z ? `${z}pt` : "" }); close(); }}><M>{z ? `${z} pt` : "Varsayılan"}</M></Oge>)}</Drop>
    </>,
    <>
      <Btn t="Kalın (Ctrl+B)" n="format_bold" pressed={st.b} on={() => exec("bold")} /><Btn t="İtalik (Ctrl+I)" n="format_italic" pressed={st.i} on={() => exec("italic")} />
      <Btn t="Altı çizili (Ctrl+U)" n="format_underlined" pressed={st.u} on={() => exec("underline")} /><Btn t="Üstü çizili" n="strikethrough_s" pressed={st.s} on={() => exec("strikeThrough")} />
      <Btn t="Alt simge" n="subscript" pressed={st.sub} on={() => exec("subscript")} /><Btn t="Üst simge" n="superscript" pressed={st.sup} on={() => exec("superscript")} />
    </>,
    <>
      <Drop k="color" t="Yazı rengi" n="format_color_text"><Palet clear="Rengi kaldır" on={(c) => (c ? exec("foreColor", c) : wrapSpan({ color: "" }))} /></Drop>
      <Drop k="hilite" t="Vurgu rengi" n="border_color"><Palet clear="Vurguyu kaldır" on={(c) => exec("hiliteColor", c ?? "transparent")} /></Drop>
    </>,
    <>
      <Drop k="align" t="Hizalama" n={alignIcon}>
        {([["format_align_left", "Sola hizala", "justifyLeft"], ["format_align_center", "Ortala", "justifyCenter"], ["format_align_right", "Sağa hizala", "justifyRight"], ["format_align_justify", "İki yana yasla", "justifyFull"]] as const).map(([i, l, c]) =>
          <Oge key={c} on={() => { exec(c); close(); }}><Ikon n={i} /><M>{l}</M></Oge>)}
      </Drop>
      <Btn t="Girintiyi azalt" n="format_indent_decrease" on={() => { if (st.ul || st.ol) exec("outdent"); else { blocksInSel().forEach((b) => { const m = Math.max(0, (parseFloat(b.style.marginLeft) || 0) - 2); b.style.marginLeft = m ? `${m}em` : ""; }); emit(); } }} />
      <Btn t="Girintiyi artır" n="format_indent_increase" on={() => { if (st.ul || st.ol) exec("indent"); else { blocksInSel().forEach((b) => { b.style.marginLeft = `${(parseFloat(b.style.marginLeft) || 0) + 2}em`; }); emit(); } }} />
      <Drop k="spacing" t="Satır aralığı" n="format_line_spacing">{SPACING.map(([l, v]) => <Oge key={l} on={() => { blocksInSel().forEach((b) => { b.style.lineHeight = v ?? ""; }); emit(); close(); }}><M>{l}</M></Oge>)}</Drop>
    </>,
    <>
      <Btn t="Madde işaretli liste" n="format_list_bulleted" pressed={st.ul} on={() => exec("insertUnorderedList")} />
      <Btn t="Numaralı liste" n="format_list_numbered" pressed={st.ol} on={() => exec("insertOrderedList")} />
      <Btn t="Alıntı" n="format_quote" pressed={st.q} on={() => exec("formatBlock", st.q ? "<p>" : "<blockquote>")} />
      <Btn t="Yatay çizgi" n="horizontal_rule" on={() => exec("insertHorizontalRule")} />
    </>,
    <>
      <Drop k="link" t="Bağlantı" n="link">
        <div className="dz-zm-satir"><input type="text" className="dz-zm-girdi" placeholder="https://" aria-label="Bağlantı adresi" value={linkV} onChange={(e) => setLinkV(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); (e.currentTarget.nextElementSibling as HTMLButtonElement)?.click(); } }} />
          <button type="button" className="dz-zm-oge" onClick={() => { const v = linkV.trim(); if (!/^(https?:\/\/|mailto:)/i.test(v) && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { setMsg("Yalnızca http, https veya e-posta bağlantısı eklenebilir."); return; } exec("createLink", /@/.test(v) && !/^mailto:/i.test(v) && !/^https?:/i.test(v) ? `mailto:${v}` : v); close(); }}>Uygula</button></div>
        <button type="button" className="dz-zm-oge" onClick={() => { exec("unlink"); close(); }}>Bağlantıyı kaldır</button>
        {msg && <div className="dz-zm-etiket" aria-live="polite">{msg}</div>}
      </Drop>
      {kip === "rapor" && <Btn t="Görsel ekle (PNG, JPG, WebP)" n="image" on={() => fileIn.current?.click()} />}
      <Drop k="grid" t="Tablo ekle" n="grid_on">
        <div className="dz-zm-izgara-etiket">{grid[0] ? `${grid[0]} × ${grid[1]}` : "Boyut seçin"}</div>
        <div className="dz-zm-izgara" style={{ gridTemplateColumns: "repeat(10, 1.1rem)" }} onMouseLeave={() => setGrid([0, 0])}>
          {Array.from({ length: 80 }, (_, i) => { const r = Math.floor(i / 10) + 1, c = (i % 10) + 1; return <button key={i} type="button" data-r={r} data-c={c} aria-label={`${r} × ${c}`} className={`dz-zm-izgara-hucre${r <= grid[0] && c <= grid[1] ? " dz-zm-izgara-secili" : ""}`}
            onMouseEnter={() => setGrid([r, c])} onClick={() => { const row = `<tr>${"<td><p><br></p></td>".repeat(c)}</tr>`; insertHtml(`<table><tbody>${row.repeat(r)}</tbody></table><p><br></p>`); close(); }} />; })}
        </div>
      </Drop>
      <Drop k="table" t="Tablo işlemleri" n="table_chart" dis={!st.inTable}>
        {tableOps.map(([l, f]) => <Oge key={l} dis={!st.inTable} on={f}><M>{l}</M></Oge>)}
        <div className="dz-zm-etiket">Hücre arka planı</div>
        <Palet clear="Arka planı kaldır" on={(c) => tbl((x) => { x.style.backgroundColor = c ?? ""; })} />
        <Oge cls="dz-zm-tehlike" dis={!st.inTable} on={() => tbl((c, r, t) => t.remove())}><M>Tabloyu sil</M></Oge>
      </Drop>
      <Drop k="chars" t="Özel karakter" n="emoji_symbols"><div className="dz-zm-karakterler">{CHARS.map((c) => <button key={c} type="button" className="dz-zm-karakter" aria-label={`Ekle: ${c}`} onClick={() => { exec("insertText", c); close(); }}>{c}</button>)}</div></Drop>
      {kip === "eposta" ? <Drop k="field" t="Değişken ekle" n="data_object" text="Değişken">
        {degiskenler.map((d) => <Oge key={d.belirtec} title={d.aciklama} on={() => { exec("insertText", d.belirtec); close(); }}><M>{d.etiket}</M></Oge>)}
      </Drop> : <>
      <Drop k="field" t="Otomatik alan ekle (PDF'te gerçek değerle dolar)" n="data_object" text="Alan">
        <input type="search" className="dz-zm-girdi" placeholder="Alan ara…" aria-label="Alan ara" autoFocus value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); (e.currentTarget.parentElement?.querySelector(".dz-zm-oge") as HTMLButtonElement | null)?.click(); } }} />
        {FIELDS.map(([g, list]) => { const qq = q.toLocaleLowerCase("tr").trim(); const vis = list.filter(([, l]) => !qq || l.toLocaleLowerCase("tr").includes(qq)); return vis.length ? <Fragment key={g}>
          <div className="dz-zm-etiket">{g}</div>{vis.map(([k, l]) => <Oge key={k} title={k} on={() => { exec("insertText", k); close(); }}><M>{l}</M></Oge>)}</Fragment> : null; })}
      </Drop>
      <Drop k="snip" t="Hazır metin ekle / kaydet" n="bookmarks" text="Hazır">
        <input type="search" className="dz-zm-girdi" placeholder="Hazır metin ara…" aria-label="Hazır metin ara" autoFocus value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className="dz-zm-oge" onClick={async () => { const t = range.current?.toString().trim(); if (!t) { setMsg("Önce kaydedilecek metni seçin."); return; } try { const r = await saveSnippet(t); setMsg("error" in r && r.error ? r.error : (r.message ?? "Kaydedildi.")); setSnips(await listSnippets()); } catch { setMsg("Kaydedilemedi (bağlantı yok)."); } }}>
          <Ikon n="bookmark_add" /><M>Seçili metni kaydet</M></button>
        <div className="dz-zm-etiket" aria-live="polite">{msg}</div>
        <div className="dz-zm-hazir-liste">{(() => { const qq = q.toLocaleLowerCase("tr").trim(); const list = snips.filter((s) => !qq || s.metin.toLocaleLowerCase("tr").includes(qq));
          if (!list.length) return <div className="dz-zm-etiket">{snips.length ? "Eşleşen yok." : "Henüz hazır metin yok. Metni seçip “Seçili metni kaydet” deyin."}</div>;
          return list.map((s) => <div key={s.id} className="dz-zm-satir">
            <button type="button" role="menuitem" className="dz-zm-oge" title={s.metin} onClick={() => { const lines = s.metin.split("\n"); if (lines.length === 1) exec("insertText", s.metin); else insertHtml(lines.map((l) => `<p>${l.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!) || "<br>"}</p>`).join("")); close(); }}>{s.metin.length > 90 ? `${s.metin.slice(0, 90)}…` : s.metin}</button>
            <button type="button" className="dz-zm-dugme dz-zm-tehlike" title="Hazır metni sil" aria-label={`Hazır metni sil: ${s.metin.slice(0, 40)}${confirmDel === s.id ? " (onaylamak için tekrar tıklayın)" : ""}`}
              onClick={async () => { if (confirmDel !== s.id) { setConfirmDel(s.id); setTimeout(() => setConfirmDel((v) => (v === s.id ? null : v)), 3000); return; } setConfirmDel(null); const r = await deleteSnippet(s.id).catch(() => ({ error: "x" })); if ("ok" in r) { setSnips((x) => x.filter((y) => y.id !== s.id)); setMsg("Silindi."); } else setMsg("Silinemedi."); }}>
              <Ikon n="delete" />{confirmDel === s.id && <span className="dz-zm-dugme-metin">Emin misiniz?</span>}</button>
          </div>); })()}</div>
      </Drop></>}
    </>,
    <>
      <Drop k="find" t="Bul ve değiştir" n="find_replace">
        <input type="text" className="dz-zm-girdi" placeholder="Aranan" aria-label="Aranan metin" autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); findNext(); } }} />
        <input type="text" className="dz-zm-girdi" placeholder="Yerine" aria-label="Yerine yazılacak metin" value={rep} onChange={(e) => setRep(e.target.value)} />
        <div className="dz-zm-satir"><button type="button" className="dz-zm-oge" onClick={findNext}>Sonrakini bul</button><button type="button" className="dz-zm-oge" onClick={replaceOne}>Değiştir</button><button type="button" className="dz-zm-oge" onClick={replaceAll}>Tümünü değiştir</button></div>
        <div className="dz-zm-etiket" aria-live="polite">{msg}</div>
      </Drop>
      <Btn t="Biçimi temizle" n="format_clear" on={() => { exec("removeFormat"); exec("formatBlock", "<p>"); }} />
      <Btn t="Kaynak kodu" n="code" on={() => setSource(ed.current?.innerHTML ?? "")} />
      <Btn t={full ? "Tam ekrandan çık (Esc)" : "Tam ekran"} n={full ? "fullscreen_exit" : "fullscreen"} pressed={full} on={() => setFull((f) => !f)} />
    </>,
  ];
  const shown = groups.length - hidden;

  return (
    <ZmCtx.Provider value={{ menu, openMenu, close }}>
    <div ref={root} data-field={dataField} className={`${kip === "eposta" ? "" : "quill-editor dz-not-alani border border-gray-300 dark:border-slate-500 rounded-lg overflow-hidden "}dz-zm${full ? " dz-zm-tam" : ""}${readOnly ? " dz-zm-salt" : ""}`}>
      <div ref={bar} className={`dz-zm-arac${source !== null ? " dz-zm-pasif" : ""}`} role="toolbar" aria-label="Metin biçimlendirme araçları">
        {groups.slice(0, shown).map((g, i) => <div key={i} className="dz-zm-grup" role="group">{g}</div>)}
        <div className={`dz-zm-acilir dz-zm-tasma${hidden ? "" : " dz-gizli"}`}>
          <button type="button" className="dz-zm-dugme dz-zm-acilir-dugme dz-zm-tasma-dugme" title="Diğer araçlar" aria-label="Diğer araçlar" aria-haspopup="true" aria-expanded={menu?.k === "more"} onMouseDown={noBlur} onClick={(e) => openMenu("more", e)}><Ikon n="more_horiz" /><Ok /></button>
          {menu?.k === "more" && createPortal(<div className="dz-zm-menu dz-zm-tasma-menu" role="menu" style={{ left: menu.x, top: menu.y }} onMouseDown={noBlur}>{groups.slice(shown).map((g, i) => <div key={i} className="dz-zm-grup" role="group">{g}</div>)}</div>, document.body)}
        </div>
      </div>
      <div className={`dz-kaynak${source === null ? " dz-gizli" : ""}`}>
        <textarea className="dz-kaynak-metin" spellCheck={false} value={source ?? ""} onChange={(e) => setSource(e.target.value)} aria-label="Kaynak kodu" />
        <div className="dz-kaynak-arac">
          <button type="button" className="dz-gorsel-dugme" onClick={() => { if (ed.current) { ed.current.innerHTML = (source ?? "").replace(/<script[\s\S]*?<\/script>/gi, "").replace(/\son\w+="[^"]*"/gi, ""); emit(); } setSource(null); }}>Uygula</button>
          <button type="button" className="dz-gorsel-dugme" onClick={() => setSource(null)}>Vazgeç</button>
        </div>
      </div>
      <div className={`dz-zm-govde${source !== null ? " dz-gizli" : ""}`} style={height ? { height } : undefined}>
        <div className="dz-zm-alan">
          <div ref={ed} className="tiptap ProseMirror dz-zm-icerik" contentEditable={!readOnly} suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label={etiket} translate="no"
            onInput={() => { emit(); setImg(null); }} onBlur={() => emit(false)} onKeyUp={refresh} onMouseUp={refresh}
            onClick={(e) => setImg((e.target as HTMLElement).tagName === "IMG" ? (e.target as HTMLImageElement) : null)}
            onKeyDown={(e) => { const k = e.key.toLowerCase(); if ((e.ctrlKey || e.metaKey) && (k === "z" || k === "y")) { e.preventDefault(); undo(k === "y" || e.shiftKey ? 1 : -1); } }} />
        </div>
        {img && imgBox && <div className="dz-gorsel-cerceve" style={{ left: imgBox.l, top: imgBox.t, width: imgBox.w, height: imgBox.h }}>
          <span className="dz-gorsel-tutamac" title="Sürükleyerek boyutlandır" onPointerDown={dragResize} />
          <div className="dz-gorsel-arac" role="toolbar" aria-label="Görsel ayarları" onMouseDown={(e) => { if (!(e.target as HTMLElement).matches("input")) e.preventDefault(); }}>
            {[25, 50, 75, 100].map((p) => <button key={p} type="button" className="dz-gorsel-dugme" title={`Genişlik %${p}`} onClick={() => { imgWidth(p); setImg(img); }}>%{p}</button>)}
            <input type="number" min={5} max={100} className="dz-gorsel-kutu" aria-label="Genişlik (yüzde)" defaultValue={parseInt(img.style.width) || 100} onChange={(e) => imgWidth(Number(e.target.value))} />
            <button type="button" className="dz-gorsel-dugme" title="Sola hizala" onClick={() => imgAlign("left")}>Sol</button>
            <button type="button" className="dz-gorsel-dugme" title="Ortala" onClick={() => imgAlign("center")}>Orta</button>
            <button type="button" className="dz-gorsel-dugme" title="Sağa hizala" onClick={() => imgAlign("right")}>Sağ</button>
            <button type="button" className="dz-gorsel-dugme" title="Sola döndür" onClick={() => rotate(-90)}>↺ 90°</button>
            <button type="button" className="dz-gorsel-dugme" title="Sağa döndür" onClick={() => rotate(90)}>↻ 90°</button>
            <input type="text" maxLength={250} className="dz-gorsel-alt" placeholder="Alternatif metin" aria-label="Alternatif metin (görseli tarif edin)" defaultValue={img.alt} onChange={(e) => { img.alt = e.target.value; emit(); }} />
            <button type="button" className="dz-gorsel-dugme" title="Görseli kaldır" onClick={() => { img.remove(); setImg(null); emit(); }}>Kaldır</button>
          </div>
        </div>}
      </div>
      <div className="dz-zm-sayac" aria-live="polite">{msg && !menu ? msg : `${wc} kelime · ${cc} karakter`}</div>
      {kip === "rapor" && <><input ref={fileIn} type="file" accept="image/png,image/jpeg,image/webp" hidden aria-label="Eklenecek görsel" onChange={(e) => { pickImage(e.target.files?.[0]); e.target.value = ""; }} />
      <input type="hidden" name={name} value={html} /></>}
    </div>
    </ZmCtx.Provider>
  );
}
