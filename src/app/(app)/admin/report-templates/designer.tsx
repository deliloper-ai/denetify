"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, BookmarkPlus, ChevronDown, ChevronRight, Copy, Eye, EyeOff, Library, Loader2, Plus, Save, Send, Trash2, X } from "lucide-react";
import type { Category, Question, Section, TemplateDesign, TemplateSchema } from "@/lib/report-template/types";
import { DEFAULT_DESIGN } from "@/lib/report-template/types";
import { ANSWER_TYPES, CELL_PADDINGS, FONTS, HEADER_LAYOUTS, INSPECTION_TYPES, LIMITS, PAGE_NUMBER_FORMATS, PRESET_VARS, SECTION_KINDS, THEMES } from "@/lib/report-template/presets";
import type { ActionState } from "@/lib/action";
import { cn } from "@/lib/utils";
import { listLibrary, listThemes, saveReportTemplate, saveSectionToLibrary, saveTheme } from "./actions";

type Opt = { value: number; label: string };
export type DesignerInit = {
  id: number; name: string; inspectionType: keyof typeof INSPECTION_TYPES; description: string | null; formNo: string | null; controlFormNo: string | null;
  schema: TemplateSchema; design: TemplateDesign; deviceIds: number[]; documentationIds: number[]; hasExcel: boolean; version: number | null;
};

const uid = () => Math.random().toString(36).slice(2, 10);
const newQuestion = (): Question => ({ id: uid(), text: "", type: "short_text" });
const newCategory = (): Category => ({ id: uid(), title: "", layout: "list", perRow: 1, answerPlacement: "inline", questions: [newQuestion()] });
const newSection = (n: number): Section => ({ id: uid(), title: `Bölüm ${n}`, kind: "questions", categories: [newCategory()] });
/** Kütüphaneden/kopyadan eklenen bölüme yeni kimlikler ver (cevap çakışmasın) */
const reid = (s: Section): Section => ({ ...s, id: uid(), categories: s.categories.map((c) => ({ ...c, id: uid(), questions: c.questions.map((q) => ({ ...q, id: uid() })) })) });
function move<T>(arr: T[], i: number, d: number) { const j = i + d; if (j < 0 || j >= arr.length) return arr; const a = [...arr]; [a[i], a[j]] = [a[j], a[i]]; return a; }

export function Designer({ init, saveAs, devices, documentations }: { init?: DesignerInit; saveAs?: boolean; devices: Opt[]; documentations: Opt[] }) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [design, setDesign] = useState<TemplateDesign>(init?.design ?? DEFAULT_DESIGN);
  const [tpl, setTpl] = useState<TemplateSchema>(init?.schema ?? { sections: [] });
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [lib, setLib] = useState<Awaited<ReturnType<typeof listLibrary>> | null>(null);
  const [themes, setThemes] = useState<{ name: string; design: TemplateDesign }[]>([]);
  const [themeName, setThemeName] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2500); return () => clearTimeout(t); }, [toast]);
  const [state, action, pending] = useActionState<ActionState, FormData>(saveReportTemplate.bind(null, init?.id ?? null, !!saveAs), {});

  useEffect(() => { listThemes().then((t) => setThemes(t.items)).catch(() => {}); }, []);
  useEffect(() => {
    if (state.ok && state.values?.savedId && (!init || saveAs)) router.replace(`/admin/report-templates/${state.values.savedId}/edit`);
  }, [state, init, saveAs, router]);

  const setD = <K extends keyof TemplateDesign>(k: K, v: TemplateDesign[K]) => setDesign((d) => ({ ...d, [k]: v }));
  const setC = (k: keyof TemplateDesign["colors"], v: string) => setDesign((d) => ({ ...d, colors: { ...d.colors, [k]: v } }));
  const setT = (k: keyof TemplateDesign["texts"], v: string) => setDesign((d) => ({ ...d, texts: { ...d.texts, [k]: v } }));
  const setS = (k: keyof TemplateDesign["show"], v: boolean) => setDesign((d) => ({ ...d, show: { ...d.show, [k]: v } }));

  const updSec = (sid: string, f: (s: Section) => Section) => setTpl((t) => ({ sections: t.sections.map((s) => (s.id === sid ? f(s) : s)) }));
  const updCat = (sid: string, cid: string, f: (c: Category) => Category) => updSec(sid, (s) => ({ ...s, categories: s.categories.map((c) => (c.id === cid ? f(c) : c)) }));
  const updQ = (sid: string, cid: string, qid: string, patch: Partial<Question>) => updCat(sid, cid, (c) => ({ ...c, questions: c.questions.map((q) => (q.id === qid ? { ...q, ...patch } : q)) }));
  const totalQ = tpl.sections.reduce((a, s) => a + s.categories.reduce((b, c) => b + c.questions.length, 0), 0);

  return (
    <form action={action} onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter); startTransition(() => action(fd)); }} noValidate>
      <input type="hidden" name="schema" value={JSON.stringify(tpl)} />
      <input type="hidden" name="design" value={JSON.stringify(design)} />

      <ol className="mb-4 grid grid-cols-3 gap-2">
        {["Genel Ayarlar ve PDF Tasarımı", "Tasarımcı ve Sorular", "Dokümantasyon"].map((l, i) => (
          <li key={l}><button type="button" onClick={() => setStep(i + 1)} className={cn("card flex w-full items-center gap-3 p-3 text-left text-sm", step === i + 1 && "border-brand ring-1 ring-brand")}>
            <span className={cn("grid size-7 place-items-center rounded-full text-xs font-bold", step === i + 1 ? "bg-brand text-brand-fg" : "bg-surface-2")}>{i + 1}</span>{l}
          </button></li>
        ))}
      </ol>

      {state.error && <div role="alert" className="mb-4 rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</div>}
      {state.ok && <div className="mb-4 rounded-lg bg-success/10 px-3 py-2 text-sm text-success">{state.message}</div>}

      {/* ADIM 1 */}
      <div hidden={step !== 1} className="space-y-4">
        <section className="card grid gap-4 p-5 md:grid-cols-2">
          <div><label className="label" htmlFor="name">Taslak adı <span className="text-danger">*</span></label>
            <input id="name" name="name" className={cn("input", state.fieldErrors?.name && "border-danger")} defaultValue={init ? (saveAs ? `${init.name} (kopya)` : init.name) : ""} />
            {state.fieldErrors?.name && <p className="mt-1 text-xs text-danger">{state.fieldErrors.name[0]}</p>}</div>
          <div><label className="label" htmlFor="inspectionType">Denetim tipi</label>
            <select id="inspectionType" name="inspectionType" className="input" defaultValue={init?.inspectionType ?? "periodic"}>
              {Object.entries(INSPECTION_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select></div>
          <div className="md:col-span-2"><label className="label" htmlFor="description">Açıklama</label><textarea id="description" name="description" rows={2} className="input" defaultValue={init?.description ?? ""} /></div>
        </section>

        <section className="card p-5">
          <h3 className="mb-3 text-sm font-semibold">Tema</h3>
          <div className="flex flex-wrap gap-2">
            {THEMES.map((t) => (
              <button key={t.key} type="button" onClick={() => setDesign((d) => ({ ...d, theme: t.key, colors: { ...d.colors, ...t.colors }, ...(t.font ? { headerFont: t.font, bodyFont: t.font } : {}) }))}
                className={cn("flex items-center gap-2 rounded-lg border px-3 py-2 text-sm", design.theme === t.key ? "border-brand bg-brand-soft" : "border-border")}>
                <span className="size-4 rounded" style={{ background: t.colors.sectionBg }} />{t.label}
              </button>
            ))}
            {themes.map((t) => (
              <button key={t.name} type="button" onClick={() => setDesign({ ...t.design, theme: `custom:${t.name}` })}
                className={cn("flex items-center gap-2 rounded-lg border px-3 py-2 text-sm", design.theme === `custom:${t.name}` ? "border-brand bg-brand-soft" : "border-border border-dashed")}>
                <span className="size-4 rounded" style={{ background: t.design.colors.sectionBg }} />{t.name}
              </button>
            ))}
            <span className="flex items-center gap-1">
              <input className="input h-8 w-36" placeholder="Tema adı" value={themeName} onChange={(e) => setThemeName(e.target.value)} />
              <button type="button" className="btn-ghost btn-sm" disabled={!themeName.trim()} onClick={() => {
                const name = themeName.trim(); saveTheme(name, design).then(() => { setThemes((x) => [...x.filter((i) => i.name !== name), { name, design }]); setThemeName(""); setToast("Tema kaydedildi."); });
              }}><BookmarkPlus className="size-4" />Temayı kaydet</button>
            </span>
            <label className="btn-ghost btn-sm cursor-pointer">İçe aktar (.json)<input type="file" accept=".json" hidden onChange={async (e) => {
              const f = e.target.files?.[0]; if (!f) return; try { setDesign({ ...DEFAULT_DESIGN, ...JSON.parse(await f.text()) }); } catch { /* geçersiz */ }
            }} /></label>
            <a className="btn-ghost btn-sm" download="tema.json" href={`data:application/json,${encodeURIComponent(JSON.stringify(design))}`}>Dışa aktar</a>
          </div>
        </section>

        <section className="card p-5">
          <h3 className="mb-3 text-sm font-semibold">Üst bilgi yerleşimi</h3>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-7">
            {HEADER_LAYOUTS.map((l, i) => (
              <button key={l} type="button" onClick={() => setD("headerLayout", i + 1)} className={cn("rounded-lg border p-2 text-xs", design.headerLayout === i + 1 ? "border-brand bg-brand-soft" : "border-border")}>
                <div className="mb-1 h-6 rounded" style={{ background: i % 6 === 2 ? design.colors.sectionBg : "transparent", border: "1px solid var(--border)" }} />{l}
              </button>
            ))}
          </div>
        </section>

        <section className="card grid gap-4 p-5 md:grid-cols-3">
          <h3 className="text-sm font-semibold md:col-span-3">Tipografi ve tablo</h3>
          <Sel label="Başlık fontu" value={design.headerFont} onChange={(v) => setD("headerFont", v)} options={FONTS} />
          <Sel label="Gövde fontu" value={design.bodyFont} onChange={(v) => setD("bodyFont", v)} options={FONTS} />
          <Sel label="Hücre boşluğu" value={design.cellPadding} onChange={(v) => setD("cellPadding", v as TemplateDesign["cellPadding"])} options={Object.entries(CELL_PADDINGS)} />
          {([["titleFontSize", "titleAlign", "Başlık"], ["subtitleFontSize", "subtitleAlign", "Alt başlık"], ["labelFontSize", "labelAlign", "Etiket"], ["answerFontSize", "answerAlign", "Cevap"]] as const).map(([s, a, l]) => (
            <div key={s} className="flex gap-2">
              <Num label={`${l} boyutu`} value={design[s]} step={0.5} min={3} max={14} onChange={(v) => setD(s, v)} />
              <Sel label="Hiza" value={design[a]} onChange={(v) => setD(a, v as "left")} options={[["left", "Sol"], ["center", "Orta"], ["right", "Sağ"]]} />
            </div>
          ))}
          <Num label="Çerçeve kalınlığı (px)" value={design.borderWidth} step={0.25} min={0} max={3} onChange={(v) => setD("borderWidth", v)} />
          <Num label="Logo boyutu (0,5–1,8)" value={design.logoScale} step={0.1} min={0.5} max={1.8} onChange={(v) => setD("logoScale", v)} />
          <Num label="Karekod boyutu (0,6–1,4)" value={design.qrScale} step={0.1} min={0.6} max={1.4} onChange={(v) => setD("qrScale", v)} />
          <Sel label="Sayfa numarası" value={design.pageNumberFormat} onChange={(v) => setD("pageNumberFormat", v as TemplateDesign["pageNumberFormat"])} options={Object.entries(PAGE_NUMBER_FORMATS)} />
        </section>

        <section className="card grid gap-3 p-5 sm:grid-cols-3 lg:grid-cols-4">
          <h3 className="text-sm font-semibold sm:col-span-3 lg:col-span-4">Renkler (bölüm, sonuç etiketleri, rozetler)</h3>
          {([["sectionBg", "Bölüm arka planı"], ["sectionText", "Bölüm yazısı"], ["resultSuitable", "Uygun"], ["resultConditional", "Şartlı uygun"], ["resultUnsuitable", "Uygun değil"],
            ["defectNumber", "Kusur numarası"], ["naCellBg", "Uygulanamaz hücre"], ["naCellText", "Uygulanamaz yazı"], ["badgeEsign", "Rozet: e-imzalı"], ["badgeApproved", "Rozet: onaylı"], ["badgePending", "Rozet: onay bekliyor"]] as const).map(([k, l]) => (
            <label key={k} className="flex items-center gap-2 text-sm"><input type="color" value={design.colors[k]} onChange={(e) => setC(k, e.target.value)} className="h-8 w-10 rounded border border-border" />{l}</label>
          ))}
        </section>

        <section className="card grid gap-3 p-5 md:grid-cols-2">
          <h3 className="text-sm font-semibold md:col-span-2">Metinler</h3>
          {(Object.keys(DEFAULT_DESIGN.texts) as (keyof TemplateDesign["texts"])[]).map((k) => (
            <div key={k}><label className="label">{TEXT_LABELS[k]}</label><input className="input" value={design.texts[k]} onChange={(e) => setT(k, e.target.value)} /></div>
          ))}
        </section>

        <section className="card grid gap-2 p-5 sm:grid-cols-3">
          <h3 className="text-sm font-semibold sm:col-span-3">Görünüm ve davranış</h3>
          {([["address", "Üst bilgide adres"], ["phone", "Üst bilgide telefon"], ["email", "Üst bilgide e-posta"], ["web", "Üst bilgide web"], ["legend", "Lejant göster"], ["hideDefectsIfNone", "Kusur yoksa kusur bölümünü gizle"]] as const).map(([k, l]) => (
            <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={design.show[k]} onChange={(e) => setS(k, e.target.checked)} className="accent-[var(--brand)]" />{l}</label>
          ))}
        </section>
      </div>

      {/* ADIM 2 */}
      <div hidden={step !== 2} className="space-y-3">
        <div className="card flex flex-wrap items-center gap-2 p-3">
          <span className="mr-auto text-sm text-muted">{tpl.sections.length}/{LIMITS.sections} bölüm · {totalQ} soru</span>
          <button type="button" className="btn-secondary btn-sm" onClick={() => listLibrary().then(setLib)}><Library className="size-4" />Kütüphaneden ekle</button>
          <button type="button" className="btn-primary btn-sm" disabled={tpl.sections.length >= LIMITS.sections}
            onClick={() => { const s = newSection(tpl.sections.length + 1); setTpl((t) => ({ sections: [...t.sections, s] })); setOpen((o) => ({ ...o, [s.id]: true })); }}><Plus className="size-4" />Bölüm ekle</button>
        </div>
        {tpl.sections.length === 0 && <div className="card p-10 text-center text-sm text-muted">Henüz bölüm yok. &quot;Bölüm ekle&quot; ile başlayın.</div>}
        {tpl.sections.map((s, si) => (
          <div key={s.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/section", String(si))}
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => { const from = Number(e.dataTransfer.getData("text/section")); if (Number.isNaN(from) || from === si) return; setTpl((t) => { const a = [...t.sections]; const [x] = a.splice(from, 1); a.splice(si, 0, x); return { sections: a }; }); }}
            className={cn("card", s.hidden && "opacity-60")}>
            <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
              <button type="button" onClick={() => setOpen((o) => ({ ...o, [s.id]: !o[s.id] }))}>{open[s.id] ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}</button>
              <span className="cursor-grab text-muted">⋮⋮</span>
              <input className="input h-8 max-w-sm flex-1 font-medium" value={s.title} onChange={(e) => updSec(s.id, (x) => ({ ...x, title: e.target.value }))} />
              <select className="input h-8 w-52" value={s.kind} onChange={(e) => updSec(s.id, (x) => ({ ...x, kind: e.target.value as Section["kind"] }))}>
                {Object.entries(SECTION_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={!!s.newPage} onChange={(e) => updSec(s.id, (x) => ({ ...x, newPage: e.target.checked }))} />Yeni sayfadan başlat</label>
              <div className="ml-auto flex items-center gap-1">
                <IconBtn title="Yukarı" onClick={() => setTpl((t) => ({ sections: move(t.sections, si, -1) }))}><ArrowUp className="size-4" /></IconBtn>
                <IconBtn title="Aşağı" onClick={() => setTpl((t) => ({ sections: move(t.sections, si, 1) }))}><ArrowDown className="size-4" /></IconBtn>
                <IconBtn title={s.hidden ? "Göster" : "Gizle"} onClick={() => updSec(s.id, (x) => ({ ...x, hidden: !x.hidden }))}>{s.hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</IconBtn>
                <IconBtn title="Çoğalt" onClick={() => setTpl((t) => ({ sections: [...t.sections.slice(0, si + 1), reid({ ...s, title: `${s.title} (kopya)` }), ...t.sections.slice(si + 1)] }))}><Copy className="size-4" /></IconBtn>
                <IconBtn title="Kütüphaneye kaydet" onClick={() => saveSectionToLibrary(s).then(() => setToast(`"${s.title}" kütüphaneye kaydedildi.`))}><BookmarkPlus className="size-4" /></IconBtn>
                <IconBtn title="Sil" danger onClick={() => setTpl((t) => ({ sections: t.sections.filter((x) => x.id !== s.id) }))}><Trash2 className="size-4" /></IconBtn>
              </div>
            </div>
            {open[s.id] && (
              <div className="space-y-3 p-3">
                {s.kind === "text" && <div><label className="label">Varsayılan metin (HTML)</label><textarea rows={4} className="input font-mono text-xs" value={s.defaultHtml ?? ""} onChange={(e) => updSec(s.id, (x) => ({ ...x, defaultHtml: e.target.value }))} /></div>}
                {s.kind === "image" && <p className="text-sm text-muted">Sahada fotoğraf yüklenecek alan. Raporda 3 sütunlu galeri olarak basılır.</p>}
                {s.kind === "questions" && s.categories.map((c, ci) => (
                  <div key={c.id} className={cn("rounded-lg border border-border bg-surface-2/40 p-3", c.hidden && "opacity-60")}>
                    <div className="mb-2 flex flex-wrap items-end gap-2">
                      <div className="min-w-48 flex-1"><label className="label">Kategori (alt başlık)</label><input className="input h-8" value={c.title ?? ""} onChange={(e) => updCat(s.id, c.id, (x) => ({ ...x, title: e.target.value }))} /></div>
                      <div className="min-w-48 flex-1"><label className="label">Açıklama</label><input className="input h-8" value={c.description ?? ""} onChange={(e) => updCat(s.id, c.id, (x) => ({ ...x, description: e.target.value }))} /></div>
                      <div><label className="label">Diziliş</label><select className="input h-8" value={c.layout} onChange={(e) => updCat(s.id, c.id, (x) => ({ ...x, layout: e.target.value as Category["layout"] }))}><option value="list">Soru listesi</option><option value="table">Tablo</option></select></div>
                      {c.layout === "list" && <>
                        <div><label className="label">Yan yana</label><input type="number" min={1} max={LIMITS.perRow} className="input h-8 w-16" value={c.perRow} onChange={(e) => updCat(s.id, c.id, (x) => ({ ...x, perRow: Math.min(LIMITS.perRow, Math.max(1, Number(e.target.value) || 1)) }))} /></div>
                        <div><label className="label">Soru / cevap</label><select className="input h-8" value={c.answerPlacement} onChange={(e) => updCat(s.id, c.id, (x) => ({ ...x, answerPlacement: e.target.value as Category["answerPlacement"] }))}><option value="inline">Yan yana</option><option value="stacked">Alt alta</option></select></div>
                      </>}
                      <IconBtn title="Yukarı" onClick={() => updSec(s.id, (x) => ({ ...x, categories: move(x.categories, ci, -1) }))}><ArrowUp className="size-4" /></IconBtn>
                      <IconBtn title="Gizle" onClick={() => updCat(s.id, c.id, (x) => ({ ...x, hidden: !x.hidden }))}>{c.hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</IconBtn>
                      <IconBtn title="Kategoriyi sil" danger onClick={() => updSec(s.id, (x) => ({ ...x, categories: x.categories.filter((y) => y.id !== c.id) }))}><Trash2 className="size-4" /></IconBtn>
                    </div>
                    {c.layout === "table" && <p className="mb-2 text-xs text-muted">Tablo dizilişinde sorular sütun olur; personel sahada satır ekler.</p>}
                    <div className="space-y-1.5">
                      {c.questions.map((q, qi) => <QuestionRow key={q.id} q={q} canUp={qi > 0}
                        onChange={(patch) => updQ(s.id, c.id, q.id, patch)}
                        onUp={() => updCat(s.id, c.id, (x) => ({ ...x, questions: move(x.questions, qi, -1) }))}
                        onDelete={() => updCat(s.id, c.id, (x) => ({ ...x, questions: x.questions.filter((y) => y.id !== q.id) }))} />)}
                    </div>
                    <button type="button" className="btn-ghost btn-sm mt-2" disabled={c.questions.length >= LIMITS.questions}
                      onClick={() => updCat(s.id, c.id, (x) => ({ ...x, questions: [...x.questions, newQuestion()] }))}><Plus className="size-3.5" />Soru ekle</button>
                  </div>
                ))}
                {s.kind === "questions" && <button type="button" className="btn-secondary btn-sm" onClick={() => updSec(s.id, (x) => ({ ...x, categories: [...x.categories, newCategory()] }))}><Plus className="size-3.5" />Kategori ekle</button>}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* ADIM 3 */}
      <div hidden={step !== 3} className="space-y-4">
        <section className="card grid gap-4 p-5 md:grid-cols-2">
          <div><label className="label" htmlFor="formNo">Rapor form no</label><input id="formNo" name="formNo" className="input" placeholder="FR.01" defaultValue={init?.formNo ?? ""} /></div>
          <div><label className="label" htmlFor="controlFormNo">Kontrol form no</label><input id="controlFormNo" name="controlFormNo" className="input" placeholder="KF.01" defaultValue={init?.controlFormNo ?? ""} /></div>
          <div><label className="label">İkon</label><input type="file" name="icon" accept="image/*" className="input py-1.5" /></div>
          <div><label className="label">Kapak fotoğrafı</label><input type="file" name="cover" accept="image/*" className="input py-1.5" /></div>
          <div className="md:col-span-2"><label className="label">Excel şablon dosyası (.xlsx — hesaplama motoru)</label><input type="file" name="excel" accept=".xlsx" className="input py-1.5" />
            <p className="mt-1 text-xs text-muted">{init?.hasExcel ? "Yüklü bir Excel şablonu var; yeni dosya seçerseniz değiştirilir." : "Sorulardaki Excel bağlantıları bu dosyadaki hücrelere yazılır / okunur."}</p>{state.fieldErrors?.excel && <p className="text-xs text-danger">{state.fieldErrors.excel[0]}</p>}</div>
        </section>
        <section className="card grid gap-4 p-5 md:grid-cols-2">
          <Checks title="Uyumlu muayene cihazları" name="deviceIds" options={devices} initial={init?.deviceIds ?? []} empty="Cihaz envanteri boş." />
          <Checks title="Uyumlu dokümantasyonlar" name="documentationIds" options={documentations} initial={init?.documentationIds ?? []} empty="Dokümantasyon yok." />
        </section>
      </div>

      <div className="card sticky bottom-0 mt-4 flex flex-wrap items-center gap-2 p-3">
        {init?.version ? <span className="text-xs text-muted">Yayındaki sürüm: v{init.version}</span> : <span className="text-xs text-muted">Henüz yayınlanmadı</span>}
        <div className="ml-auto flex gap-2">
          <Link href="/admin/report-templates" className="btn-secondary">Vazgeç</Link>
          {step > 1 && <button type="button" className="btn-secondary" onClick={() => setStep(step - 1)}>Geri</button>}
          <button type="submit" name="intent" value="draft" className="btn-secondary" disabled={pending}>{pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}Taslağı Kaydet</button>
          {step < 3 ? <button type="button" className="btn-primary" onClick={() => setStep(step + 1)}>İleri</button>
            : <button type="submit" name="intent" value="publish" className="btn-primary" disabled={pending}><Send className="size-4" />Taslağı Kaydet ve Yayınla</button>}
        </div>
      </div>

      {toast && <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-fg px-4 py-2 text-sm text-bg shadow-lg">{toast}</div>}
      {lib && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => setLib(null)}>
          <div className="card max-h-[80vh] w-full max-w-lg overflow-y-auto p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">Bölüm kütüphanesi</h3><button type="button" onClick={() => setLib(null)}><X className="size-4" /></button></div>
            {lib.length === 0 && <p className="text-sm text-muted">Kütüphane boş. Bir bölümü kaydetmek için bölüm satırındaki yer imi simgesini kullanın.</p>}
            {lib.map((l) => (
              <button key={l.id} type="button" className="mb-2 block w-full rounded-lg border border-border p-3 text-left text-sm hover:border-brand"
                onClick={() => { setTpl((t) => ({ sections: [...t.sections, reid(l.section)] })); setLib(null); }}>
                <div className="font-medium">{l.name}</div><div className="text-xs text-muted">{l.section.categories.reduce((a, c) => a + c.questions.length, 0)} soru · {SECTION_KINDS[l.section.kind]}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </form>
  );
}

function QuestionRow({ q, canUp, onChange, onUp, onDelete }: { q: Question; canUp: boolean; onChange: (p: Partial<Question>) => void; onUp: () => void; onDelete: () => void }) {
  const [more, setMore] = useState(!q.text);
  return (
    <div className="rounded-md border border-border bg-surface">
      <div className="flex items-center gap-2 p-2">
        <input className="input h-8 flex-1" placeholder="Soru metni" value={q.text} onChange={(e) => onChange({ text: e.target.value })} />
        <select className="input h-8 w-48" value={q.type} onChange={(e) => onChange({ type: e.target.value as Question["type"], ...(e.target.value === "choice" && !q.options ? { options: [""] } : {}) })}>
          {Object.entries(ANSWER_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        {q.required && <span className="badge bg-danger/10 text-danger">Zorunlu</span>}
        {q.excel?.cell && <span className="badge bg-success/10 text-success">XLS {q.excel.cell}</span>}
        <button type="button" className="btn-ghost btn-sm" onClick={() => setMore(!more)}>Ayarlar</button>
        {canUp && <IconBtn title="Yukarı" onClick={onUp}><ArrowUp className="size-4" /></IconBtn>}
        <IconBtn title="Sil" danger onClick={onDelete}><Trash2 className="size-4" /></IconBtn>
      </div>
      {more && (
        <div className="grid gap-3 border-t border-border p-3 text-sm md:grid-cols-3">
          <div><label className="label">Personele ipucu</label><input className="input h-8" value={q.hint ?? ""} onChange={(e) => onChange({ hint: e.target.value })} /></div>
          <div><label className="label">Hazır cevap</label>
            <div className="flex gap-1"><input className="input h-8" value={q.presetAnswer ?? ""} onChange={(e) => onChange({ presetAnswer: e.target.value })} />
              <select className="input h-8 w-10 px-1" value="" onChange={(e) => e.target.value && onChange({ presetAnswer: `${q.presetAnswer ?? ""}${e.target.value}` })}>
                <option value="">%</option>{PRESET_VARS.map((v) => <option key={v.key} value={v.key}>{v.label}</option>)}
              </select></div></div>
          <div><label className="label">Birim</label><input className="input h-8" placeholder="bar, mm, Ω, °C" value={q.unit ?? ""} onChange={(e) => onChange({ unit: e.target.value })} /></div>
          <div className="flex flex-wrap gap-3 md:col-span-3">
            <label className="flex items-center gap-1"><input type="checkbox" checked={!!q.required} onChange={(e) => onChange({ required: e.target.checked })} />Boş bırakılamaz</label>
            <label className="flex items-center gap-1"><input type="checkbox" checked={!!q.hideInPrint} onChange={(e) => onChange({ hideInPrint: e.target.checked })} />Basılı raporda gizle</label>
            <label className="flex items-center gap-1">Soru hizası <select className="input h-7 w-20" value={q.questionAlign ?? ""} onChange={(e) => onChange({ questionAlign: (e.target.value || undefined) as Question["questionAlign"] })}><option value="">Tema</option><option value="left">Sol</option><option value="center">Orta</option><option value="right">Sağ</option></select></label>
            <label className="flex items-center gap-1">Cevap hizası <select className="input h-7 w-20" value={q.answerAlign ?? ""} onChange={(e) => onChange({ answerAlign: (e.target.value || undefined) as Question["answerAlign"] })}><option value="">Tema</option><option value="left">Sol</option><option value="center">Orta</option><option value="right">Sağ</option></select></label>
          </div>
          {q.type === "choice" && (
            <div className="md:col-span-3">
              <label className="label">Seçenekler</label>
              <div className="flex flex-wrap gap-2">
                {(q.options ?? []).map((o, i) => (
                  <span key={i} className="flex items-center gap-1"><input className="input h-8 w-40" value={o} onChange={(e) => onChange({ options: (q.options ?? []).map((x, j) => (j === i ? e.target.value : x)) })} />
                    <button type="button" className="text-danger" onClick={() => onChange({ options: (q.options ?? []).filter((_, j) => j !== i) })}><X className="size-3.5" /></button></span>
                ))}
                <button type="button" className="btn-ghost btn-sm" onClick={() => onChange({ options: [...(q.options ?? []), ""] })}><Plus className="size-3.5" />Seçenek</button>
              </div>
              <div className="mt-2 flex gap-4">
                <label className="flex items-center gap-1"><input type="checkbox" checked={!!q.multiple} onChange={(e) => onChange({ multiple: e.target.checked })} />Çoklu seçim</label>
                <label className="flex items-center gap-1"><input type="checkbox" checked={!!q.printOnlySelected} onChange={(e) => onChange({ printOnlySelected: e.target.checked })} />Raporda yalnız seçileni yaz</label>
              </div>
            </div>
          )}
          {q.type === "pass_fail" && (
            <div className="md:col-span-3 grid gap-3 md:grid-cols-2">
              <div><label className="label">Uygun değilse önem</label><select className="input h-8" value={q.failSeverity ?? "minor"} onChange={(e) => onChange({ failSeverity: e.target.value as "minor" | "major" })}><option value="minor">Hafif (minör)</option><option value="major">Ağır (majör)</option></select></div>
              <div><label className="label">Hazır açıklamalar (her satır bir açıklama)</label><textarea rows={2} className="input" value={(q.presetFailNotes ?? []).join("\n")} onChange={(e) => onChange({ presetFailNotes: e.target.value.split("\n") })} /></div>
            </div>
          )}
          <div className="md:col-span-3 flex flex-wrap items-end gap-2">
            <div><label className="label">Excel bağlantısı</label>
              <select className="input h-8 w-56" value={q.excel?.mode ?? ""} onChange={(e) => onChange({ excel: e.target.value ? { mode: e.target.value as "send" | "receive", cell: q.excel?.cell ?? "" } : undefined })}>
                <option value="">Yok</option><option value="send">Cevabı Excel hücresine gönder</option><option value="receive">Sonucu Excel hücresinden al</option>
              </select></div>
            {q.excel && <>
              <div><label className="label">Hücre</label><input className="input h-8 w-24 uppercase" placeholder="B4" value={q.excel.cell} onChange={(e) => onChange({ excel: { ...q.excel!, cell: e.target.value.toUpperCase().trim() } })} /></div>
              {q.excel.mode === "receive" && <label className="flex items-center gap-1 pb-1.5"><input type="checkbox" checked={!!q.excel.editable} onChange={(e) => onChange({ excel: { ...q.excel!, editable: e.target.checked } })} />Personel değiştirebilsin</label>}
            </>}
          </div>
        </div>
      )}
    </div>
  );
}

function IconBtn({ title, onClick, danger, children }: { title: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return <button type="button" title={title} onClick={onClick} className={cn("grid size-8 place-items-center rounded-md hover:bg-surface-2", danger ? "text-danger" : "text-muted")}>{children}</button>;
}
function Sel({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: (string | [string, string])[] }) {
  return <div className="flex-1"><label className="label">{label}</label><select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
    {options.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o} value={o}>{o}</option>))}</select></div>;
}
function Num({ label, value, onChange, step, min, max }: { label: string; value: number; onChange: (v: number) => void; step: number; min: number; max: number }) {
  return <div className="flex-1"><label className="label">{label}</label><input type="number" className="input" value={value} step={step} min={min} max={max} onChange={(e) => onChange(Math.min(max, Math.max(min, Number(e.target.value) || min)))} /></div>;
}
function Checks({ title, name, options, initial, empty }: { title: string; name: string; options: Opt[]; initial: number[]; empty: string }) {
  return (
    <div><div className="label">{title}</div>
      {options.length === 0 && <p className="text-sm text-muted">{empty}</p>}
      <div className="max-h-56 space-y-1 overflow-y-auto">{options.map((o) => (
        <label key={o.value} className="flex items-center gap-2 text-sm"><input type="checkbox" name={name} value={o.value} defaultChecked={initial.includes(o.value)} className="accent-[var(--brand)]" />{o.label}</label>
      ))}</div>
    </div>
  );
}

const TEXT_LABELS: Record<keyof TemplateDesign["texts"], string> = {
  defectsTitle: "Kusur bölümü başlığı", resultTitle: "Sonuç bölümü başlığı", approvalTitle: "Onay bölümü başlığı",
  inspectorColumn: "Personel sütunu", approverColumn: "Yetkili onayı sütunu", qrColumn: "Karekod sütunu",
  nameRow: "Ad soyad satırı", regNoRow: "Kayıt no satırı", diplomaRow: "Diploma satırı", signatureRow: "İmza satırı",
  badgeEsigned: "Rozet: e-imzalı", badgeApproved: "Rozet: onaylı", badgeInspectorSigned: "Rozet: muayeneci imzalı", badgeInspectorSignedSub: "Rozet alt metni",
  badgePending: "Rozet: onay bekliyor", mainItemRightTitle: "Ana madde sağ başlığı", validityText: "Geçerlilik cümlesi",
  noCopyText: "Çoğaltma yasağı ({firma})", unsignedCopyText: "İmzasız nüsha cümlesi", esignText: "E-imza ibaresi",
  formNoLabel: "Form no etiketi", controlFormNoLabel: "Kontrol form no etiketi", footerText: "Sayfa altı serbest satır",
};
