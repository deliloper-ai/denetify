"use client";
import { useTekKur } from "@/components/vanilla/tek-kur";
import { VanillaKureseller } from "@/components/vanilla/kureseller";

type W = Window & { Alpine?: { initTree(el: Element): void }; __dzAlpineHazir?: boolean };

const yuklenen = new Set<string>();
const disBetik = (s: HTMLScriptElement) => new Promise<void>((ok) => {
  const src = s.getAttribute("src")!;
  const anahtar = src.split("?")[0];
  if (yuklenen.has(anahtar)) return ok(); // aynı paket (chart, liste-durum) sayfalar arası bir kez yüklenir
  yuklenen.add(anahtar);
  const n = document.createElement("script");
  for (const a of Array.from(s.attributes)) n.setAttribute(a.name, a.value);
  n.onload = () => ok(); n.onerror = () => ok();
  document.head.appendChild(n);
});

/** Orijinal Blade gövdesi + satır içi betikler, sunucunun bastığı sırayla.
    Betikler eklendiği yerde çalışır; DOMContentLoaded / alpine:init dinleyicileri yakalanıp sonra çağrılır,
    Alpine bileşenleri ancak betikler x-data işlevlerini tanımladıktan sonra başlatılır. */
export function PortalSayfa({ html, sinif }: { html: string; sinif?: string }) {
  const ref = useTekKur(async (el) => {
    const w = window as W;
    el.setAttribute("x-ignore", "");
    el.innerHTML = html;
    const bekleyen: { tur: string; f: EventListenerOrEventListenerObject }[] = [];
    const asilDoc = document.addEventListener.bind(document), asilWin = window.addEventListener.bind(window);
    const yakala = (asil: typeof asilDoc) => ((tur: string, f: EventListenerOrEventListenerObject, o?: AddEventListenerOptions | boolean) => {
      if (tur === "DOMContentLoaded" || tur === "alpine:init" || tur === "load") bekleyen.push({ tur, f }); else asil(tur, f, o);
    }) as typeof asilDoc;
    document.addEventListener = yakala(asilDoc); window.addEventListener = yakala(asilWin);
    try {
      for (const s of Array.from(el.querySelectorAll("script"))) {
        if (s.src) { await disBetik(s); continue; }
        const tip = s.getAttribute("type");
        if (tip && tip !== "text/javascript" && tip !== "module") continue; // application/json veri blokları olduğu gibi kalır
        const n = document.createElement("script");
        for (const a of Array.from(s.attributes)) n.setAttribute(a.name, a.value);
        n.text = s.textContent ?? "";
        s.replaceWith(n);
      }
    } finally { document.addEventListener = asilDoc; window.addEventListener = asilWin; }
    const calistir = (tur: string) => bekleyen.filter((b) => b.tur === tur).forEach((b) => {
      const e = new Event(tur);
      try { if (typeof b.f === "function") b.f.call(document, e); else b.f.handleEvent(e); } catch (x) { console.error(x); }
    });
    if (el.querySelector("[x-data]")) {
      if (!w.Alpine) await new Promise<void>((ok) => {
        const s = document.createElement("script");
        s.type = "module"; s.src = "/js/dz-alpine.js"; s.onload = () => ok(); s.onerror = () => ok();
        document.head.appendChild(s);
      });
      calistir("alpine:init");
      el.removeAttribute("x-ignore");
      w.Alpine?.initTree(el);
    } else el.removeAttribute("x-ignore");
    calistir("DOMContentLoaded");
    calistir("load");
  });
  return (
    <>
      <div ref={ref} className={sinif} data-dz-vanilla="" suppressHydrationWarning />
      <VanillaKureseller />
    </>
  );
}
