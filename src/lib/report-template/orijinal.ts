import CONFIG from "../../db/veri/rapor-taslak-config.json";
import type { Category, Question, Section, TemplateDesign, TemplateSchema } from "./types";
import { asPassFail, type Answers } from "./evaluate";

/* Sunucu/seed ortak (server-only değil). Orijinal rapor taslağı biçimi (content = { blocks, config }) ile bizim şema arasındaki çevirici.
   Orijinal cevap anahtarları konumsaldır: b{bölüm}_s{alt başlık}_q{soru}, tablolar b{i}_s{j}_table = [{c0..}],
   metin bölümleri b{i}_html, rapor üst bilgileri _meta. */

type Obj = Record<string, unknown>;
const UYGUNLUK = (CONFIG as { uygunluk: { kod: string; etiket: string }[] }).uygunluk;
const kodu = (etiket: string) => UYGUNLUK.find((u) => u.etiket === etiket)?.kod ?? etiket;
const etiketi = (kod: string) => UYGUNLUK.find((u) => u.kod === kod)?.etiket ?? kod;
const B = (v: unknown) => (v ? "true" : "false");

function soru(q: Question): Obj {
  const tur = q.type === "choice" ? "multiple_choice" : q.type === "pass_fail" ? "compliance" : q.type;
  return {
    text: q.text, description: q.hint ?? "", defaultAnswer: q.presetAnswer ?? "", type: tur, units: q.unit ?? "",
    choices: q.options ?? [], reasons: q.presetFailNotes ?? [], complianceLevel: q.failSeverity ?? "minor",
    excelCalculate: B(q.excel?.mode === "receive"), excelExport: B(q.excel?.mode === "send"), excelEditable: B(q.excel?.editable), excelHide: "false",
    excelReadCell: q.excel?.mode === "receive" ? q.excel.cell : "", excelWriteCell: q.excel?.mode === "send" ? q.excel.cell : "",
    rows: "3", allowMultiple: "false", headerAlign: q.questionAlign ?? "left", answerAlign: q.answerAlign ?? "left",
    hideInReport: q.hideInPrint ? "1" : "0", qRequired: B(q.required), qAllowMultiple: B(q.multiple), qChoicesPlain: B(q.printOnlySelected),
  };
}

function altBaslik(c: Category, tohum: string): Obj {
  return {
    title: c.title ?? "", description: c.description ?? "", column_type: c.layout === "table" ? "excell" : "question",
    column_count: String(c.perRow || 1), layout: c.answerPlacement === "stacked" ? "stacked" : "side",
    questions: c.questions.map(soru), uid: c.id, hideInReport: c.hidden ? 1 : 0,
  };
}

function blok(s: Section, tohum: string): Obj {
  const ortak = { title: s.title, type: s.kind === "questions" ? "question" : s.kind === "text" ? "long_text" : "image", new_page: !!s.newPage };
  if (s.kind === "questions") return { ...ortak, subtitles: s.categories.map((c) => altBaslik(c, tohum)), hideInReport: s.hidden ? 1 : 0, uid: s.id };
  if (s.kind === "text") return { ...ortak, subtitles: [], hideInReport: s.hidden ? 1 : 0, uid: s.id, html_content: s.defaultHtml ?? "" };
  return { ...ortak, subtitles: [], hideInReport: s.hidden ? 1 : 0, uid: s.id, image_layout: "single", image_width_mm: null, image_height_mm: null, default_images: [] };
}

/** Bizim şema + tasarım → orijinal content */
export function orijinalIcerik(sema: TemplateSchema | null | undefined, tasarim: Partial<TemplateDesign> | null | undefined, tohum: string) {
  const sakli = (tasarim as { orijinal?: { blocks: unknown[]; config: unknown } } | null | undefined)?.orijinal;
  if (sakli && Array.isArray(sakli.blocks)) return sakli;
  const cfg = structuredClone(CONFIG) as Obj & { colors: Obj; fonts: Obj };
  if (tasarim) {
    Object.assign(cfg.colors, {
      ...(tasarim.titleFontSize ? { titleFontSize: String(tasarim.titleFontSize) } : {}), ...(tasarim.subtitleFontSize ? { subtitleFontSize: String(tasarim.subtitleFontSize) } : {}),
      ...(tasarim.labelFontSize ? { labelFontSize: String(tasarim.labelFontSize) } : {}), ...(tasarim.answerFontSize ? { answerFontSize: String(tasarim.answerFontSize) } : {}),
      ...(tasarim.titleAlign ? { titleAlign: tasarim.titleAlign } : {}), ...(tasarim.subtitleAlign ? { subtitleAlign: tasarim.subtitleAlign } : {}),
      ...(tasarim.labelAlign ? { labelAlign: tasarim.labelAlign } : {}), ...(tasarim.answerAlign ? { answerAlign: tasarim.answerAlign } : {}),
      ...(tasarim.borderWidth !== undefined ? { borderWidth: String(tasarim.borderWidth) } : {}),
    });
    if (tasarim.headerFont) cfg.fonts.header = tasarim.headerFont;
    if (tasarim.bodyFont) cfg.fonts.body = tasarim.bodyFont;
  }
  return { blocks: (sema?.sections ?? []).map((s) => blok(s, tohum)), config: cfg };
}

/** Orijinal filled_data'da şemaya karşılığı olmayan alanlar (eval_findings, _meta ekleri …) olduğu gibi burada saklanır */
export const ORIJINAL_EK = "__orijinal_ek";

/** Bizim cevaplar → orijinal filled_data */
export function orijinalCevap(sema: TemplateSchema | null | undefined, a: Answers, meta?: Obj): Obj {
  const o: Obj = {};
  const ek = (a[ORIJINAL_EK] ?? {}) as Obj;
  (sema?.sections ?? []).forEach((s, bi) => {
    if (s.kind === "text") { o[`b${bi}_html`] = (a[s.id] as string | undefined) ?? null; return; }
    s.categories.forEach((c, si) => {
      if (c.layout === "table") {
        c.questions.forEach((q, qi) => { if (a[q.id] !== undefined) o[`b${bi}_s${si}_q${qi}`] = a[q.id]; });
        const satirlar = Array.isArray(a[c.id]) ? (a[c.id] as Obj[]) : [];
        o[`b${bi}_s${si}_table`] = (satirlar.length ? satirlar : [{}]).map((r) => Object.fromEntries(c.questions.map((q, qi) => {
          const v = r[q.id];
          return [`c${qi}`, q.type === "pass_fail" ? (asPassFail(v).v ? kodu(asPassFail(v).v!) : null) : (v ?? null)];
        })));
        const el = (a[`${c.id}__manual`] ?? {}) as Record<string, Record<string, boolean>>;
        const mc: (boolean[] | null)[] = [];
        for (const [ri, satir] of Object.entries(el)) {
          const dizi: boolean[] = [];
          c.questions.forEach((q, qi) => { if (satir?.[q.id]) dizi[qi] = true; });
          if (dizi.length) mc[Number(ri)] = dizi;
        }
        o[`b${bi}_s${si}_table_manual_cells`] = JSON.parse(JSON.stringify(mc));
        return;
      }
      c.questions.forEach((q, qi) => {
        const v = a[q.id];
        if (v === undefined) return;
        o[`b${bi}_s${si}_q${qi}`] = v === null ? null : q.type === "pass_fail" ? (asPassFail(v).v ? kodu(asPassFail(v).v!) : null) : v;
        if (q.type === "pass_fail" && v !== null && asPassFail(v).note) o[`b${bi}_s${si}_q${qi}_reason`] = asPassFail(v).note;
      });
    });
  });
  for (const [k, v] of Object.entries(ek)) if (k !== "_meta" && k !== "__sira" && !(k in o)) o[k] = v;
  if (meta || ek._meta) o._meta = { ...((ek._meta as Obj) ?? {}), ...(meta ?? {}) };
  // orijinal anahtar sırası (doldurma sırası) korunur; orijinalde olmayan boş el-girişi listeleri yazılmaz
  const sira = Array.isArray(ek.__sira) ? (ek.__sira as string[]) : null;
  if (!sira) return o;
  const sonuc: Obj = {};
  for (const k of sira) if (k in o) sonuc[k] = o[k];
  for (const [k, v] of Object.entries(o)) if (!(k in sonuc) && !(k.endsWith("_manual_cells") && Array.isArray(v) && !v.length)) sonuc[k] = v;
  return sonuc;
}

/** Orijinal filled_data → bizim cevaplar */
export function bizimCevap(sema: TemplateSchema | null | undefined, f: Obj): Answers {
  const a: Answers = {};
  const tanidik = new Set<string>();
  (sema?.sections ?? []).forEach((s, bi) => {
    if (s.kind === "text") { const k = `b${bi}_html`; tanidik.add(k); const h = f[k]; if (typeof h === "string") a[s.id] = h; return; }
    s.categories.forEach((c, si) => {
      if (c.layout === "table") {
        const tk = `b${bi}_s${si}_table`; tanidik.add(tk); tanidik.add(`${tk}_manual_cells`);
        c.questions.forEach((q, qi) => { const k = `b${bi}_s${si}_q${qi}`; tanidik.add(k); if (f[k] !== undefined) a[q.id] = f[k]; });
        const satirlar = f[tk];
        if (Array.isArray(satirlar)) a[c.id] = (satirlar as Obj[]).map((r) => Object.fromEntries(c.questions.map((q, qi) => {
          const v = r[`c${qi}`];
          return [q.id, q.type === "pass_fail" ? (v ? { v: etiketi(String(v)) } : {}) : v];
        }).filter(([, v]) => v !== null && v !== undefined && v !== "")));
        const mc = f[`${tk}_manual_cells`];
        if (mc && typeof mc === "object") {
          const el: Record<string, Record<string, boolean>> = {};
          for (const [ri, sut] of Object.entries(mc as Record<string, unknown>)) {
            if (!sut || typeof sut !== "object") continue;
            for (const [ci, d] of Object.entries(sut as Record<string, unknown>)) { const q = c.questions[Number(ci)]; if (d && q) (el[ri] ??= {})[q.id] = true; }
          }
          if (Object.keys(el).length) a[`${c.id}__manual`] = el;
        }
        return;
      }
      c.questions.forEach((q, qi) => {
        const k = `b${bi}_s${si}_q${qi}`; tanidik.add(k); tanidik.add(`${k}_reason`);
        const v = f[k];
        if (v === undefined) return;
        if (v === null) { a[q.id] = null; return; }
        if (q.type === "pass_fail") {
          const not = f[`${k}_reason`];
          a[q.id] = { v: etiketi(String(v)), ...(typeof not === "string" && not ? { note: not } : {}) };
        } else a[q.id] = v;
      });
    });
  });
  const ek: Obj = Object.fromEntries(Object.entries(f).filter(([k]) => !tanidik.has(k)));
  ek.__sira = Object.keys(f);
  a[ORIJINAL_EK] = ek;
  return a;
}

/* ───── Ters yön: orijinal content (düzenleyicinin kaydettiği) → bizim şema ───── */
type OBlok = { title?: string; type?: string; new_page?: unknown; hideInReport?: unknown; uid?: string; html_content?: string; subtitles?: OAlt[] };
type OAlt = { title?: string; description?: string; column_type?: string; column_count?: unknown; layout?: string; uid?: string; hideInReport?: unknown; questions?: OSoru[] };
type OSoru = Record<string, unknown>;
const evet = (v: unknown) => v === true || v === 1 || v === "1" || v === "true";
const yazi = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const hiza = (v: unknown) => (v === "center" || v === "right" ? v : "left") as "left" | "center" | "right";

function bizimSoru(q: OSoru, id: string): Question {
  const t = yazi(q.type);
  const tur: Question["type"] = t === "multiple_choice" ? "choice" : t === "compliance" ? "pass_fail" : t === "long_text" ? "long_text" : t === "number" ? "number" : "short_text";
  const okuHucre = yazi(q.excelReadCell), yazHucre = yazi(q.excelWriteCell);
  const excel = evet(q.excelCalculate) && okuHucre ? { mode: "receive" as const, cell: okuHucre, editable: evet(q.excelEditable) }
    : evet(q.excelExport) && yazHucre ? { mode: "send" as const, cell: yazHucre, editable: evet(q.excelEditable) } : undefined;
  const liste = (v: unknown) => (Array.isArray(v) ? v.map(yazi) : []);
  return {
    id, text: yazi(q.text), type: tur, ...(yazi(q.description) ? { hint: yazi(q.description) } : {}), ...(yazi(q.defaultAnswer) ? { presetAnswer: yazi(q.defaultAnswer) } : {}),
    ...(yazi(q.units) ? { unit: yazi(q.units) } : {}), ...(evet(q.qRequired) ? { required: true } : {}), questionAlign: hiza(q.headerAlign), answerAlign: hiza(q.answerAlign),
    ...(evet(q.hideInReport) ? { hideInPrint: true } : {}),
    ...(tur === "choice" ? { options: liste(q.choices), multiple: evet(q.qAllowMultiple), printOnlySelected: evet(q.qChoicesPlain) } : {}),
    ...(tur === "pass_fail" ? { options: liste(q.choices), failSeverity: q.complianceLevel === "major" ? "major" as const : "minor" as const, presetFailNotes: liste(q.reasons) } : {}),
    ...(excel ? { excel } : {}),
  };
}

/** Orijinal content → bizim şema. Kimlikler: bölüm/alt başlık uid; soru kimliği önceki sürümde aynı yerdeki sorudan alınır. */
export function bizimSema(icerik: { blocks?: OBlok[] } | null | undefined, onceki?: TemplateSchema | null): TemplateSchema {
  const eskiBolum = new Map((onceki?.sections ?? []).map((s) => [s.id, s]));
  const eskiKat = new Map((onceki?.sections ?? []).flatMap((s) => s.categories).map((c) => [c.id, c]));
  const kullanilan = new Set<string>();
  const benzersiz = (aday: string) => { let x = aday, n = 2; while (kullanilan.has(x)) x = `${aday}_${n++}`; kullanilan.add(x); return x; };
  return {
    sections: (icerik?.blocks ?? []).map((b, bi) => {
      const sid = benzersiz(yazi(b.uid) || `b${bi}`);
      const tur = b.type === "long_text" ? "text" : b.type === "image" ? "image" : "questions";
      const ortak = { id: sid, title: yazi(b.title), kind: tur as Section["kind"], ...(evet(b.new_page) ? { newPage: true } : {}), ...(evet(b.hideInReport) ? { hidden: true } : {}) };
      if (tur !== "questions") return { ...ortak, ...(tur === "text" ? { defaultHtml: yazi(b.html_content) } : {}), categories: [] };
      void eskiBolum;
      return {
        ...ortak,
        categories: (b.subtitles ?? []).map((s, si) => {
          const cid = benzersiz(yazi(s.uid) || `${sid}_s${si}`), eski = eskiKat.get(cid);
          return {
            id: cid, ...(yazi(s.title) ? { title: yazi(s.title) } : {}), ...(yazi(s.description) ? { description: yazi(s.description) } : {}),
            layout: s.column_type === "excell" ? "table" as const : "list" as const, perRow: Math.min(12, Math.max(1, Number(s.column_count) || 1)),
            answerPlacement: s.layout === "stacked" ? "stacked" as const : "inline" as const, ...(evet(s.hideInReport) ? { hidden: true } : {}),
            questions: (s.questions ?? []).map((q, qi) => bizimSoru(q, benzersiz(eski?.questions[qi]?.id ?? `${cid}_q${qi}`))),
          };
        }),
      };
    }),
  };
}

/** Orijinal content.config → bizim tasarım alanları (yalnız karşılığı olanlar) */
export function bizimTasarim(config: Record<string, unknown> | null | undefined): Partial<TemplateDesign> {
  const c = (config?.colors ?? {}) as Record<string, unknown>, f = (config?.fonts ?? {}) as Record<string, unknown>;
  const sayi = (v: unknown) => (v === undefined || v === "" ? undefined : Number(v));
  const t: Partial<TemplateDesign> = {
    titleFontSize: sayi(c.titleFontSize), subtitleFontSize: sayi(c.subtitleFontSize), labelFontSize: sayi(c.labelFontSize), answerFontSize: sayi(c.answerFontSize),
    titleAlign: c.titleAlign ? hiza(c.titleAlign) : undefined, subtitleAlign: c.subtitleAlign ? hiza(c.subtitleAlign) : undefined,
    labelAlign: c.labelAlign ? hiza(c.labelAlign) : undefined, answerAlign: c.answerAlign ? hiza(c.answerAlign) : undefined, borderWidth: sayi(c.borderWidth),
    headerFont: typeof f.header === "string" ? f.header : undefined, bodyFont: typeof f.body === "string" ? f.body : undefined,
  };
  return Object.fromEntries(Object.entries(t).filter(([, v]) => v !== undefined && !Number.isNaN(v))) as Partial<TemplateDesign>;
}
