"use client";
import { useEffect, useRef } from "react";
import { VanillaKureseller } from "@/components/vanilla/kureseller";
import { etiketKur } from "./etiket";
import { DZ_ZM_IZ } from "./sablon";

/* Orijinal rapor doldurma ekranı: Blade gövdesi + orijinal betikler (reports-form.js ve yardımcıları) aynı sırayla yüklenir.
   - Betikler DOMContentLoaded beklediği için bu olay, betikler yüklenince elle tetiklenir.
   - Betiklerin document/window'a eklediği dinleyiciler sayfadan çıkınca kaldırılır (uygulama içi gezinmede sızmasın).
   - Klasik betikler genel kapsamda const tanımladığından aynı belgede ikinci kez yüklenemez: tekrar girişte sayfa tam yenilenir. */

const SURUM = "1797060027";
const KAYNAK = /reports-form\.js|onay-gerekli\.js|excel-canli\.js|photo-resize\.js|duzlem-qr-scanner\.js|zengin-metin/;
const BETIKLER = ["/js/photo-resize.js", "/js/onay-gerekli.js", "/js/excel-canli.js", "/js/pages/reports-form.js"];

type W = Window & { flatpickr?: unknown; __dzRaporFormYuklu?: boolean; __DZP?: Record<string, unknown>; DZ_ZM_IZ?: unknown; Sortable?: unknown };

function betikYukle(src: string, modul = false) {
  return new Promise<void>((ok) => {
    const s = document.createElement("script");
    if (modul) s.type = "module";
    s.src = src;
    s.onload = () => ok();
    s.onerror = () => ok();
    s.dataset.raporForm = "1";
    document.body.appendChild(s);
  });
}

export function RaporForm({ id, html, dzp }: { id: number; html: string; dzp: Record<string, unknown> }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const w = window as W;
    const el = ref.current;
    if (!el) return;
    const sonra = () => { setTimeout(() => { if (!el.isConnected) (el as HTMLDivElement & { __temizle?: () => void }).__temizle?.(); }, 0); };
    if (el.dataset.kuruldu) return sonra;
    if (w.__dzRaporFormYuklu) { location.reload(); return; }
    el.dataset.kuruldu = "1";
    w.__dzRaporFormYuklu = true;

    // document/window dinleyicilerini kaydet; DOMContentLoaded'ı kuyruğa al
    const kayit: [EventTarget, string, EventListenerOrEventListenerObject, boolean | AddEventListenerOptions | undefined][] = [];
    const kuyruk: EventListenerOrEventListenerObject[] = [];
    const asil = EventTarget.prototype.addEventListener;
    let yukleniyor = true;
    EventTarget.prototype.addEventListener = function (this: EventTarget, tur: string, fn: EventListenerOrEventListenerObject | null, o?: boolean | AddEventListenerOptions) {
      if (fn && (this === document || this === window)) {
        if (yukleniyor && tur === "DOMContentLoaded" && this === document) { kuyruk.push(fn); return; }
        if (KAYNAK.test(new Error().stack ?? "")) kayit.push([this, tur, fn, o]);
      }
      return asil.call(this, tur, fn, o);
    };

    w.__DZP = { ...(w.__DZP ?? {}), ...dzp };
    w.DZ_ZM_IZ = DZ_ZM_IZ;
    el.innerHTML = html;
    if (!document.querySelector('link[data-rapor-form-css]')) {
      const l = document.createElement("link");
      l.rel = "stylesheet"; l.href = "/build/assets/quill-editor-DL3tw-D-.css"; l.dataset.raporFormCss = "1";
      document.head.appendChild(l);
    }

    (async () => {
      // Sortable (izinli kitaplık) orijinalde app.js ile genel değişken olarak gelir
      if (!w.Sortable) {
        const m = document.createElement("script");
        m.type = "module";
        m.textContent = 'import{t as S}from"/build/assets/vendor-sortable-B63eXujM.js";window.Sortable=S;window.dispatchEvent(new Event("dz-sortable-hazir"));';
        const hazir = new Promise<void>((ok) => { window.addEventListener("dz-sortable-hazir", () => ok(), { once: true }); setTimeout(ok, 3000); });
        document.body.appendChild(m);
        await hazir;
      }
      // Orijinalde app.js, [data-datepicker] görünce flatpickr-init'i yükler (window.flatpickr + tr dil)
      if (!w.flatpickr) await import("@/components/vanilla/flatpickr-init");
      for (const b of BETIKLER) await betikYukle(`${b}?v=${SURUM}`);
      void betikYukle("/build/assets/zengin-metin-giris-C9GdF14C.js", true);
      etiketKur(id);
      void betikYukle("/js/duzlem-qr-scanner.js");
      yukleniyor = false;
      const olay = new Event("DOMContentLoaded");
      for (const fn of kuyruk) { try { if (typeof fn === "function") fn.call(document, olay); else fn.handleEvent(olay); } catch (e) { console.error(e); } }
    })();

    // StrictMode'un sahte unmount'unda öğe DOM'da kalır: yalnız gerçekten ayrılınca temizle
    (el as HTMLDivElement & { __temizle?: () => void }).__temizle = () => {
      EventTarget.prototype.addEventListener = asil;
      for (const [t, tur, fn, o] of kayit) t.removeEventListener(tur, fn, o);
      document.querySelectorAll("script[data-rapor-form]").forEach((x) => x.remove());
      el.querySelectorAll("input").forEach((x) => { try { (x as HTMLInputElement & { _flatpickr?: { destroy(): void } })._flatpickr?.destroy(); } catch {} });
    };
    return sonra;
  }, [html, dzp, id]);
  return <><div ref={ref} /><VanillaKureseller /></>;
}
