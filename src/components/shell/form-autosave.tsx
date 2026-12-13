"use client";

/* Orijinal build/assets/form-autosave-*.js (FormAutosave) birebir karşılığı.
   form[data-autosave] olan her formu izler; değişiklikleri localStorage'da "form.draft.{anahtar}.{kullanıcı}" altında 24 saat saklar,
   sayfaya dönüldüğünde "Kaydedilmemiş taslak bulundu" bandını gösterir. Başarılı kayıtta form "autosave:clear" olayını yayınlar. */
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";

type Veri = Record<string, string | string[]>;
type Kayit = { data: Veri; savedAt: number; url?: string };

const BOS_P = /^(?:<p>(?:\s|&nbsp;|<br\s*\/?>)*<\/p>)+$/i;
function norm(n: unknown): unknown {
  if (Array.isArray(n)) return n.map(norm).sort();
  if (n == null) return "";
  let r = String(n).replace(/[\s ]+/g, " ").trim();
  if (BOS_P.test(r)) return "";
  const i = /^(-?\d+)[.,](\d{1,2})$/.exec(r);
  if (i) { const e = i[2].replace(/0+$/, ""); r = e ? `${i[1]}.${e}` : i[1]; }
  return r;
}
function normHepsi(e: Veri | null) { const n: Record<string, unknown> = {}; for (const [k, v] of Object.entries(e || {})) n[k] = norm(v); return n; }
const bosMu = (e: unknown) => (Array.isArray(e) ? e.length === 0 : e === "");
const doluMu = (e: Veri | null) => Object.values(normHepsi(e)).some((x) => !bosMu(x));
function farkli(e: Veri | null, t: Veri | null) {
  const r = normHepsi(e), i = normHepsi(t);
  for (const k of new Set([...Object.keys(r), ...Object.keys(i)])) if (JSON.stringify(k in r ? r[k] : "") !== JSON.stringify(k in i ? i[k] : "")) return true;
  return false;
}
const kaydaDeger = (e: Veri | null, t: Veri) => farkli(e, t) && doluMu(t);
function geriYuklenebilir(e: Veri | null, t: Veri) {
  const ks = Object.keys(t || {}).filter((k) => k in (e || {}));
  if (!ks.length) return doluMu(t);
  const a: Veri = {}, b: Veri = {};
  ks.forEach((k) => { a[k] = e![k]; b[k] = t[k]; });
  return kaydaDeger(a, b);
}
const ATLA_TUR = new Set(["file", "password", "submit", "button", "reset", "image"]), ATLA_AD = new Set(["_token", "_method"]);
const anahtar = (f: string, u: string) => `form.draft.${f}.${u || "anon"}`;
function once(t0: number) {
  const t = Math.floor((Date.now() - t0) / 1e3);
  if (t < 60) return `${t} sn önce`;
  const n = Math.floor(t / 60);
  if (n < 60) return `${n} dk önce`;
  const r = Math.floor(n / 60);
  return r < 24 ? `${r} sa önce` : `${Math.floor(r / 24)} gün önce`;
}
type Alan = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
/** React denetimli alanlarında da çalışsın diye değer yerel ayarlayıcıyla yazılır */
function degerYaz(el: Alan, v: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, v);
}

class FormAutosave {
  form: HTMLFormElement; formKey: string; storageKey: string; ttl = 864e5; debounceMs = 600;
  timer: ReturnType<typeof setTimeout> | undefined; hideTimer: ReturnType<typeof setTimeout> | undefined;
  indicator: HTMLDivElement | null = null; banner: HTMLDivElement | null = null;
  initialData: Veri | null = null; userTouched = false; stored: Kayit | null = null; lastSavedKey: string | null = null; kapali = false;
  constructor(form: HTMLFormElement, userId: string) {
    this.form = form;
    this.formKey = form.getAttribute("data-autosave") || form.id || "form";
    this.storageKey = anahtar(this.formKey, userId);
    this.purgeExpired(); this.attachListeners(); this.stored = this.loadStored(); this.watchLoad();
  }
  kapat() { this.kapali = true; clearTimeout(this.timer); this.banner?.remove(); this.banner = null; this.indicator?.remove(); this.indicator = null; }
  watchLoad(e = 700, t = 12e3, n = 250) {
    const r = Date.now();
    let i = this.serializeKey(), a = Date.now();
    this.initialData = this.serialize();
    const o = () => {
      if (this.kapali || this.userTouched || Date.now() - r > t) return;
      const c = Date.now(), l = this.serializeKey();
      if (l !== i) { i = l; a = c; }
      this.initialData = this.serialize();
      if (this.stored) { if (geriYuklenebilir(this.initialData, this.stored.data)) { if (!this.banner && c - a >= e) this.showRestoreBanner(this.stored); } else this.clear(); }
      setTimeout(o, n);
    };
    setTimeout(o, n);
  }
  loadStored(): Kayit | null {
    let e: Kayit | null;
    try { e = JSON.parse(localStorage.getItem(this.storageKey) || "null"); } catch { e = null; }
    if (!e || !e.data) return null;
    if (Date.now() - e.savedAt > this.ttl) { this.clear(); return null; }
    return e;
  }
  serializeKey() { try { return JSON.stringify(this.serialize()); } catch { return ""; } }
  isSkippable(e: Alan) {
    if (!e.name || ATLA_AD.has(e.name)) return true;
    const t = ((e as HTMLInputElement).type || "").toLowerCase();
    return !!(ATLA_TUR.has(t) || e.dataset.autosaveSkip !== undefined || e.disabled);
  }
  serialize() {
    const e: Veri = {};
    this.form.querySelectorAll<Alan>("input, textarea, select").forEach((t) => {
      if (this.isSkippable(t)) return;
      const n = ((t as HTMLInputElement).type || "").toLowerCase();
      if (n === "checkbox") { if (!e[t.name]) e[t.name] = []; if ((t as HTMLInputElement).checked) (e[t.name] as string[]).push(t.value || "on"); }
      else if (n === "radio") { if (!(t.name in e)) e[t.name] = ""; if ((t as HTMLInputElement).checked) e[t.name] = t.value; }
      else if (t instanceof HTMLSelectElement && t.multiple) e[t.name] = Array.from(t.selectedOptions).map((x) => x.value);
      else e[t.name] = t.value;
    });
    return e;
  }
  apply(e: Veri) {
    Object.entries(e).forEach(([k, v]) => {
      const n = this.form.querySelectorAll<Alan>(`[name="${CSS.escape(k)}"]`);
      if (!n.length) return;
      const r = n[0], i = ((r as HTMLInputElement).type || "").toLowerCase();
      if (i === "checkbox") { const arr = Array.isArray(v) ? v : [v]; n.forEach((x) => { const ist = arr.includes(x.value || "on"); if ((x as HTMLInputElement).checked !== ist) (x as HTMLInputElement).click(); }); return; }
      if (i === "radio") { n.forEach((x) => { if (x.value === v && !(x as HTMLInputElement).checked) (x as HTMLInputElement).click(); }); return; }
      if (r instanceof HTMLSelectElement && r.multiple) { const arr = Array.isArray(v) ? v : [v]; Array.from(r.options).forEach((o) => { o.selected = arr.includes(o.value); }); }
      else degerYaz(r, String(v));
      n.forEach((x) => { x.dispatchEvent(new Event("input", { bubbles: true })); x.dispatchEvent(new Event("change", { bubbles: true })); });
    });
  }
  save() {
    if (this.initialData === null || this.kapali) return;
    const e = this.serialize();
    if (!kaydaDeger(this.initialData, e)) { if (this.lastSavedKey !== null) this.clear(); return; }
    const t = JSON.stringify(normHepsi(e));
    if (t !== this.lastSavedKey) {
      try { localStorage.setItem(this.storageKey, JSON.stringify({ data: e, savedAt: Date.now(), url: location.pathname })); this.lastSavedKey = t; this.showSaved(); }
      catch (x) { console.warn("[autosave] save failed:", x); }
    }
  }
  clear() {
    clearTimeout(this.timer); this.lastSavedKey = null;
    try { localStorage.removeItem(this.storageKey); } catch {}
    this.stored = null;
    if (this.banner) { this.banner.remove(); this.banner = null; }
  }
  showRestoreBanner(e: Kayit) {
    const n = document.createElement("div");
    n.className = "form-autosave-banner mb-4 flex items-start sm:items-center justify-between gap-3 bg-amber-50 border border-amber-300 text-amber-900 dark:bg-amber-900/20 dark:border-amber-700 dark:text-amber-100 px-4 py-3 rounded-lg shadow-sm flex-col sm:flex-row";
    n.innerHTML = `
<div class="flex items-center gap-2 text-sm">
<span class="material-icons text-amber-600 dark:text-amber-400">restore</span>
<div>
<div class="font-medium">Kaydedilmemiş taslak bulundu</div>
<div class="text-xs opacity-80">${once(e.savedAt)} otomatik kaydedildi. Devam etmek ister misiniz?</div>
</div>
</div>
<div class="flex items-center gap-2 flex-shrink-0">
<button type="button" data-autosave-restore class="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium bg-amber-600 hover:bg-amber-700 text-white rounded transition-colors">
<span class="material-icons text-[16px]">undo</span>
Devam Et
</button>
<button type="button" data-autosave-discard class="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium bg-white hover:bg-gray-100 text-gray-700 dark:bg-gray-700 dark:hover:bg-gray-600 dark:text-gray-200 border border-gray-300 dark:border-gray-600 rounded transition-colors">
<span class="material-icons text-[16px]">close</span>
Sil
</button>
</div>
`;
    this.form.parentNode!.insertBefore(n, this.form);
    this.banner = n;
    n.querySelector("[data-autosave-restore]")!.addEventListener("click", () => { this.userTouched = true; this.apply(e.data); n.remove(); this.banner = null; toast.success("Taslak geri yüklendi."); });
    n.querySelector("[data-autosave-discard]")!.addEventListener("click", () => { this.clear(); toast.info("Taslak silindi."); });
  }
  createIndicator() {
    const e = document.createElement("div");
    e.className = "form-autosave-indicator fixed bottom-4 right-4 z-40 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-gray-900/85 text-white dark:bg-white/90 dark:text-gray-900 rounded-full shadow-lg opacity-0 transition-opacity duration-300 pointer-events-none";
    e.innerHTML = `<span class="material-icons text-[14px]">cloud_done</span><span>Taslak kaydedildi</span>`;
    document.body.appendChild(e);
    this.indicator = e;
  }
  showSaved() {
    if (!this.indicator) this.createIndicator();
    const i = this.indicator!;
    i.classList.remove("opacity-0"); i.classList.add("opacity-100");
    clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => { i.classList.remove("opacity-100"); i.classList.add("opacity-0"); }, 1500);
  }
  attachListeners() {
    const e = (ev: Event) => {
      if (this.kapali || ev.isTrusted === false) return;
      const tg = ev.target as Alan | null;
      if (tg && tg.tagName && this.isSkippable(tg)) return;
      if (!this.userTouched) { if (!farkli(this.initialData, this.serialize())) return; this.userTouched = true; }
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.save(), this.debounceMs);
    };
    this.form.addEventListener("input", e);
    this.form.addEventListener("change", e);
    this.form.addEventListener("submit", (ev) => { clearTimeout(this.timer); setTimeout(() => { if (!ev.defaultPrevented) this.clear(); }, 0); });
    this.form.addEventListener("autosave:clear", () => this.clear());
  }
  purgeExpired() {
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith("form.draft.")) continue;
        let n: Kayit | null;
        try { n = JSON.parse(localStorage.getItem(k) || "null"); } catch { n = null; }
        if (!n || !n.savedAt || Date.now() - n.savedAt > this.ttl || (n.url && !doluMu(n.data))) localStorage.removeItem(k);
      }
    } catch {}
  }
}

/** Orijinal initAutosaveForms: her sayfa geçişinde (ve sonradan çizilen formlar için) form[data-autosave] bağlanır */
export function FormAutosaveKur({ userId }: { userId: string }) {
  const yol = usePathname();
  useEffect(() => {
    const ornekler = new Map<HTMLFormElement, FormAutosave>();
    const tara = () => document.querySelectorAll<HTMLFormElement>("form[data-autosave]").forEach((f) => { if (!ornekler.has(f)) ornekler.set(f, new FormAutosave(f, userId)); });
    tara();
    const mo = new MutationObserver(tara);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { mo.disconnect(); ornekler.forEach((o) => o.kapat()); };
  }, [yol, userId]);
  return null;
}

/** Başarılı kayıttan sonra taslağı silmek için (orijinal: form.dispatchEvent(new CustomEvent("autosave:clear"))) */
export function taslakSil(form: HTMLFormElement | null | undefined) {
  form?.dispatchEvent(new CustomEvent("autosave:clear"));
}
