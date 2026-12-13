"use client";
import { useTekKur } from "@/components/vanilla/tek-kur";
import { VanillaKureseller } from "@/components/vanilla/kureseller";
import { HIZLI_ETIKET_HTML } from "./sablon";
import { HIZLI_ETIKET_STOK_HTML } from "./stok-sablon";

declare global { interface Window { __QUICK_LABEL__?: unknown; quickLabelWizard?: unknown } }

const betikYukle = (src: string, modul = false) => new Promise<void>((ok, hata) => {
  const s = document.createElement("script");
  s.src = src; if (modul) s.type = "module";
  s.onload = () => ok(); s.onerror = () => hata(new Error(src));
  document.head.appendChild(s);
});

/** Orijinal Hızlı Etiket sihirbazı: Blade gövdesi + quick-label betiği + Alpine (orijinal paket). */
export function HizliEtiket({ boot }: { boot: unknown }) {
  const ref = useTekKur(async (el) => {
    window.__QUICK_LABEL__ = boot;
    if (!window.quickLabelWizard) await betikYukle("/build/assets/quick-label-D2pAn7de.js");
    // Karekod stoğu modunda orijinal sunucu farklı gövde basar (stok-sablon.ts)
    el.innerHTML = (boot as { tur?: string } | null)?.tur === "qr_code" ? HIZLI_ETIKET_STOK_HTML : HIZLI_ETIKET_HTML;
    if (!(window as { Alpine?: unknown }).Alpine) await betikYukle("/js/dz-alpine.js", true);
  });
  return (
    <>
      <link rel="stylesheet" href="/build/assets/quick-label-BFePp5fk.css" precedence="default" />
      <div ref={ref} data-dz-vanilla="" suppressHydrationWarning />
      <VanillaKureseller />
    </>
  );
}
