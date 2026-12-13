"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { fsOfficials, fsSearch } from "./actions";

type Hit = { id: number; name: string; sub?: string; tax?: string; address?: string; phone?: string };
type Item = { k: number; name: string; note: string };
type Name = { k: number; v: string };

const inp = "w-full px-3 py-2 text-sm border border-surface-200 rounded-lg bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600";
const rowInp = "flex-1 min-w-0 px-3 py-2 text-sm border border-surface-200 rounded-lg bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600";
const lbl = "block text-xs font-semibold text-text-secondary mb-1.5";
const card = "bg-surface-0 border border-surface-200 rounded-lg shadow-sm p-4";
const h2 = "text-base font-semibold text-text-primary flex items-center gap-2";
const addBtn = "text-xs text-brand-700 dark:text-brand-400 hover:underline flex items-center gap-1";
const box = "absolute z-20 mt-1 w-full overflow-y-auto bg-surface-0 border border-surface-200 rounded-lg shadow-lg";
const pick = "w-full text-left px-3 py-2 text-sm hover:bg-surface-100 border-b border-surface-100 last:border-0";
let seq = 0;
const key = () => ++seq;

function RmBtn({ onClick }: { onClick: () => void }) {
  return <button type="button" onClick={onClick} className="rm flex-shrink-0 p-1 text-text-muted hover:text-red-600 dark:hover:text-red-400" aria-label="Satırı kaldır"><i className="material-icons text-[18px]" aria-hidden="true">close</i></button>;
}

/** Orijinal arama kutusu: 2+ karakter, 250 ms gecikme, dışarı tıklayınca kapanır */
function Search({ id, placeholder, kind, max, render, onPick, label }: {
  id: string; placeholder: string; kind: "company" | "personnel" | "product"; max: string; label?: React.ReactNode;
  render: (h: Hit) => React.ReactNode; onPick: (h: Hit) => void;
}) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[] | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setHits(null); };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  useEffect(() => {
    const v = q.trim();
    const t = setTimeout(() => { if (v.length < 2) setHits(null); else fsSearch(kind, v).then(setHits).catch(() => setHits(null)); }, 250);
    return () => clearTimeout(t);
  }, [q, kind]);
  return (
    <div ref={wrap} className={`relative ${kind === "company" ? "mb-3" : kind === "product" ? "mb-3" : "mb-2"}`}>
      {label}
      <input type="text" id={id} autoComplete="off" placeholder={placeholder} value={q} onChange={(e) => setQ(e.target.value)} className={`${inp}${kind === "company" ? " focus:border-brand-600" : ""}`} />
      {hits && (
        <div className={`${box} ${max}`}>
          {hits.length ? hits.map((h) => <button key={h.id} type="button" className={pick} onClick={() => { setHits(null); setQ(kind === "company" ? h.name : ""); onPick(h); }}>{render(h)}</button>)
            : <div className="px-3 py-2 text-sm text-text-muted">Sonuç yok</div>}
        </div>
      )}
      {kind === "company" && <p className="text-[11px] text-text-muted mt-1">Seçince alanlar ve yetkililer otomatik dolar. Kayıtlı değilse elle de girebilirsiniz.</p>}
    </div>
  );
}

export function FieldSurvey({ currentUser }: { currentUser: string }) {
  const [v, setV] = useState({ name: "", tax: "", address: "", phone: "", visit: "", operations: "", notes: "" });
  const [officials, setOfficials] = useState<Name[]>([{ k: -1, v: "" }]);
  const [personnel, setPersonnel] = useState<Name[]>([{ k: -2, v: currentUser }]);
  const [items, setItems] = useState<Item[]>([{ k: -3, name: "", note: "" }]);
  const [url, setUrl] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [nameErr, setNameErr] = useState("");
  const [busyBtn, setBusyBtn] = useState<"" | "pdf" | "open">("");
  const focusNext = useRef<string | null>(null);

  const payload = useCallback(() => ({
    company_name: v.name.trim(), company_tax: v.tax.trim(), company_address: v.address.trim(), company_phone: v.phone.trim(), visit_address: v.visit.trim(),
    officials: officials.map((o) => o.v.trim()).filter(Boolean), personnel: personnel.map((o) => o.v.trim()).filter(Boolean),
    items: items.map((i) => ({ name: i.name.trim(), note: i.note.trim() })).filter((i) => i.name), operations: v.operations.trim(), notes: v.notes.trim(),
  }), [v, officials, personnel, items]);

  const build = useCallback(async (userAction = false): Promise<{ url?: string; error?: string; need?: boolean }> => {
    const d = payload();
    if (!d.company_name) { setNameErr(""); return { need: true }; }
    const res = await fetch("/api/field-surveys/pdf", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", "X-No-Form-Errors": "1", "X-Loading-Silent": "1" }, credentials: "same-origin", body: JSON.stringify(d) });
    if (!res.ok) {
      let m = "PDF oluşturulamadı.";
      try { const j = await res.json(); m = j.message || m; if (res.status === 422 && j.errors?.company_name) { setNameErr(j.errors.company_name[0]); if (userAction) document.getElementById("v_name")?.focus(); } } catch { /* yut */ }
      return { error: m };
    }
    setNameErr("");
    return { url: URL.createObjectURL(await res.blob()) };
  }, [payload]);

  const show = useCallback((u: string) => setUrl((old) => { if (old && old !== u) URL.revokeObjectURL(old); return u; }), []);

  // Orijinal: her girişte 700 ms sonra önizleme yenilenir; meşgulken sıraya alınır
  const busy = useRef(false), queued = useRef(false);
  const generate = useCallback(async function run() {
    if (busy.current) { queued.current = true; return; }
    if (!payload().company_name) { setUrl((o) => { if (o) URL.revokeObjectURL(o); return null; }); setStatus(""); return; }
    busy.current = true; setStatus("Güncelleniyor…");
    try { const r = await build(); if (r.url) { show(r.url); setStatus(""); } else setStatus(r.error ?? ""); }
    catch { setStatus("Hata"); }
    finally { busy.current = false; if (queued.current) { queued.current = false; run(); } }
  }, [build, payload, show]);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(generate, 700);
    return () => clearTimeout(t);
  }, [v, officials, personnel, items, generate]);
  useEffect(() => {
    if (!focusNext.current) return;
    (document.querySelector(focusNext.current) as HTMLInputElement | null)?.focus(); focusNext.current = null;
  });

  const fresh = async () => {
    if (!payload().company_name) { toast.error("Firma ünvanı zorunlu."); setNameErr("Firma ünvanı zorunlu."); document.getElementById("v_name")?.focus(); return null; }
    const r = await build(true);
    if (r.error) { toast.error(r.error); return null; }
    if (r.url) { show(r.url); return r.url; }
    return null;
  };
  const withBusy = (b: "pdf" | "open", fn: () => Promise<void>) => async () => { setBusyBtn(b); try { await fn(); } finally { setBusyBtn(""); } };
  const download = (u: string) => { const a = document.createElement("a"); a.href = u; a.download = "saha-gorev-formu.pdf"; a.click(); };
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setV({ ...v, [k]: e.target.value }); if (k === "name") setNameErr(""); };
  const pickCompany = async (h: Hit) => {
    setV((o) => ({ ...o, name: h.name, tax: h.tax ?? "", address: h.address ?? "", phone: h.phone ?? "" }));
    let names: string[] = [];
    try { names = await fsOfficials(h.id); } catch { /* yut */ }
    setOfficials(names.length ? names.map((n) => ({ k: key(), v: n })) : [{ k: key(), v: "" }]);
  };
  const names = (list: Name[], setList: (l: Name[]) => void, cls: string, aria: string) => list.map((o) => (
    <div key={o.k} className="flex items-center gap-2">
      <input type="text" value={o.v} onChange={(e) => setList(list.map((x) => (x.k === o.k ? { ...x, v: e.target.value } : x)))} aria-label={aria} placeholder="Ad Soyad" data-k={o.k} className={`${cls} ${rowInp}`} />
      <RmBtn onClick={() => setList(list.filter((x) => x.k !== o.k))} />
    </div>
  ));

  return (
    <div className="pb-8" id="fs-root">
      <div className="pb-3">
        <h1 className="text-2xl font-semibold tracking-tight text-text-primary">Saha Görev Formu</h1>
        <p className="text-sm text-text-muted mt-1">Soldan doldurun, sağda gerçek PDF önizlemesini görün, oradan indirin. Kayıt tutulmaz.</p>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        <div className="space-y-4" id="fs-form">
          <div className={card}>
            <h2 className={`${h2} mb-3`}><i className="material-icons text-brand-600 dark:text-brand-400 text-[20px]" aria-hidden="true">business</i> Ziyaret Edilen Firma</h2>
            <Search id="company-search" kind="company" placeholder="Firma adına göre ara..." max="max-h-64" onPick={pickCompany}
              label={<label htmlFor="company-search" className={lbl}>Firma Ara</label>}
              render={(h) => <><span className="font-medium text-text-primary">{h.name || "—"}</span>{h.sub && <span className="text-text-muted"> · {h.sub}</span>}</>} />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label htmlFor="v_name" className={lbl}>Firma Ünvanı *</label>
                <input type="text" id="v_name" data-field="company_name" value={v.name} onChange={set("name")} className={`${inp}${nameErr ? " is-invalid" : ""}`} aria-invalid={!!nameErr} />
                {nameErr && <p className="dz-field-error">{nameErr}</p>}
              </div>
              <div><label htmlFor="v_tax" className={lbl}>Vergi Dairesi / No</label><input type="text" id="v_tax" data-field="company_tax" value={v.tax} onChange={set("tax")} className={inp} /></div>
              <div className="md:col-span-2"><label htmlFor="v_address" className={lbl}>Adres</label><input type="text" id="v_address" data-field="company_address" value={v.address} onChange={set("address")} className={inp} /></div>
              <div><label htmlFor="v_phone" className={lbl}>Telefon</label><input inputMode="tel" type="tel" id="v_phone" data-field="company_phone" value={v.phone} onChange={set("phone")} className={inp} /></div>
              <div className="md:col-span-2"><label htmlFor="visit_address" className={lbl}>Ziyaret Adresi (farklıysa)</label><input type="text" id="visit_address" value={v.visit} onChange={set("visit")} className={inp} /></div>
            </div>
          </div>

          <div className={card}>
            <h2 className={`${h2} mb-3`}><i className="material-icons text-brand-600 dark:text-brand-400 text-[20px]" aria-hidden="true">groups</i> Katılımcılar</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-text-secondary">Firma Yetkilileri</span>
                  <button type="button" id="add-official" className={addBtn} onClick={() => { const k = key(); focusNext.current = `[data-k="${k}"]`; setOfficials([...officials, { k, v: "" }]); }}><i className="material-icons text-[15px]" aria-hidden="true">add</i>Ekle</button>
                </div>
                <div id="officials-list" className="space-y-2">{names(officials, setOfficials, "official-name", "Firma yetkilisi adı")}</div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-text-secondary">Görevli Personelimiz</span>
                  <button type="button" id="add-personnel" className={addBtn} onClick={() => { const k = key(); focusNext.current = `[data-k="${k}"]`; setPersonnel([...personnel, { k, v: "" }]); }}><i className="material-icons text-[15px]" aria-hidden="true">add</i>Ekle</button>
                </div>
                <Search id="personnel-search" kind="personnel" placeholder="Personel ara..." max="max-h-56" onPick={(h) => setPersonnel([...personnel, { k: key(), v: h.name }])} render={(h) => h.name || "—"} />
                <div id="personnel-list" className="space-y-2">{names(personnel, setPersonnel, "personnel-name", "Görevli personel adı")}</div>
              </div>
            </div>
          </div>

          <div className={card}>
            <div className="flex items-center justify-between mb-3">
              <h2 className={h2}><i className="material-icons text-brand-600 dark:text-brand-400 text-[20px]" aria-hidden="true">inventory_2</i> Görüşülen Ürün / Hizmetler</h2>
              <button type="button" id="add-item" className={addBtn} onClick={() => { const k = key(); focusNext.current = `[data-k="${k}"]`; setItems([...items, { k, name: "", note: "" }]); }}><i className="material-icons text-[15px]" aria-hidden="true">add</i>Satır</button>
            </div>
            <Search id="product-search" kind="product" placeholder="Ürün / hizmet ara ve ekle..." max="max-h-56" onPick={(h) => setItems([...items, { k: key(), name: h.name, note: "" }])} render={(h) => h.name || "—"} />
            <p className="text-[11px] text-text-muted mb-2">Saha görevi sırasında fiyat belirsiz olduğu için tutanakta fiyat gösterilmez.</p>
            <div id="items-list" className="space-y-2">
              {items.map((it) => (
                <div key={it.k} className="flex items-center gap-2 fs-item">
                  <input type="text" value={it.name} data-k={it.k} onChange={(e) => setItems(items.map((x) => (x.k === it.k ? { ...x, name: e.target.value } : x)))} placeholder="Ürün / hizmet" className={`item-name ${rowInp}`} />
                  <input type="text" value={it.note} onChange={(e) => setItems(items.map((x) => (x.k === it.k ? { ...x, note: e.target.value } : x)))} placeholder="Açıklama" className={`item-note ${rowInp}`} />
                  <RmBtn onClick={() => setItems(items.filter((x) => x.k !== it.k))} />
                </div>
              ))}
            </div>
          </div>

          <div className={card}>
            <h2 className={`${h2} mb-3`}><i className="material-icons text-brand-600 dark:text-brand-400 text-[20px]" aria-hidden="true">assignment</i> İşlemler ve Notlar</h2>
            <div className="space-y-3">
              <div><label htmlFor="operations" className={lbl}>Yapılacak İşlemler</label><textarea id="operations" rows={4} value={v.operations} onChange={set("operations")} className={inp} placeholder="Sahada yapılacak / tespit edilen işlemler..." /></div>
              <div><label htmlFor="notes" className={lbl}>Notlar</label><textarea id="notes" rows={4} value={v.notes} onChange={set("notes")} className={inp} placeholder="Genel not / tutanak açıklaması..." /></div>
            </div>
          </div>
        </div>

        <div className="xl:sticky xl:top-4 self-start">
          <div className="bg-surface-100 border border-surface-200 rounded-lg shadow-sm overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-surface-200 bg-surface-0">
              <span className="text-xs font-semibold text-text-secondary flex items-center gap-1.5"><i className="material-icons text-[16px] text-brand-600 dark:text-brand-400" aria-hidden="true">picture_as_pdf</i>PDF Önizleme <span id="preview-status" className="text-[11px] font-normal text-text-muted ml-1">{status}</span></span>
              <div className="flex items-center gap-2">
                <button type="button" id="btn-open" disabled={busyBtn === "open"} onClick={withBusy("open", async () => { const u = await fresh(); if (!u) return; const w = window.open(u, "_blank"); if (!w) download(u); })} className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-surface-200 text-text-secondary hover:text-brand-700 hover:border-brand-300 text-xs font-semibold rounded transition-colors">
                  {busyBtn === "open" ? <i className="material-icons text-[15px] animate-spin">sync</i> : <><i className="material-icons text-[15px]" aria-hidden="true">open_in_new</i>Yeni Sekme</>}
                </button>
                <button type="button" id="btn-pdf" disabled={busyBtn === "pdf"} onClick={withBusy("pdf", async () => { const u = await fresh(); if (u) download(u); })} className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold rounded shadow-sm transition-colors">
                  {busyBtn === "pdf" ? <i className="material-icons text-[15px] animate-spin">sync</i> : <><i className="material-icons text-[15px]" aria-hidden="true">download</i>PDF İndir</>}
                </button>
              </div>
            </div>
            <div className="p-3">
              <div id="preview-placeholder" className={`fs-onizleme-yuk flex flex-col items-center justify-center text-center text-text-muted${url ? " hidden" : ""}`}>
                <i className="material-icons text-[44px] opacity-30" aria-hidden="true">picture_as_pdf</i>
                <p className="text-sm mt-2">Önizleme için <b>firma ünvanı</b> girin veya firma seçin.</p>
              </div>
              <iframe id="preview-frame" src={url ?? undefined} className={`fs-onizleme-yuk w-full bg-white rounded border border-surface-200 dark:bg-gray-800${url ? "" : " hidden"}`} title="PDF Önizleme" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
