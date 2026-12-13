"use client";
import { useTekKur } from "@/components/vanilla/tek-kur";
import { VanillaKureseller } from "@/components/vanilla/kureseller";
import { SendEmailModal } from "@/app/(app)/admin/offers/send-email-modal";
import { teklifDetayKur } from "./betik";

const betik = (src: string, modul = false) => new Promise<void>((ok, hata) => {
  const s = document.createElement("script");
  s.src = src; if (modul) s.type = "module";
  s.onload = () => ok(); s.onerror = () => hata(new Error(src));
  document.head.appendChild(s);
});
type Pencere = Window & Record<string, unknown> & { Alpine?: { initTree: (e: Element) => void } };

/** Orijinal Teklif Detayı: Blade gövdesi (sunucuda doldurulmuş) + gömülü `initialOffer` ile orijinal sayfa betikleri ve Alpine sekmeleri.
    Gövde, Alpine x-data="offerTabs()" işlevi tanımlandıktan sonra yerleştirilir (Alpine'in gözlemcisi tanımsız işlevle başlatmasın). */
export function TeklifDetay({ id, html, veri }: { id: number; html: string; veri: unknown }) {
  const ref = useTekKur(async (el) => {
    const w = window as unknown as Pencere;
    // offers-send-email.js yerine aynı görünümlü SendEmailModal ("offer-send" olayı)
    w.openSendEmailModal = (oid: number, ev?: Event) => {
      const b = (ev?.currentTarget ?? null) as HTMLElement | null;
      window.dispatchEvent(new CustomEvent("offer-send", { detail: { id: oid, no: b?.dataset.offerNumber ?? "", company: b?.dataset.companyName ?? "" } }));
    };
    // offers-index.js hizliIsEmri: hızlı iş emri kipini açar, oluşunca sayfa yenilenir
    w.hizliIsEmri = (oid: number, btn: HTMLElement) => (w.openQuickWorkOrderModal as (i: number, b: unknown) => void)(oid, {
      offerNumber: btn.dataset.offerNumber, companyName: btn.dataset.companyName, onCreated: () => window.location.reload(),
    });
    el.innerHTML = html;
    teklifDetayKur(id, veri);
    if (w.Alpine) w.Alpine.initTree(el); else await betik("/js/dz-alpine.js", true);
  });
  return (
    <>
      <div ref={ref} className="space-y-6" data-dz-vanilla="" suppressHydrationWarning />
      <SendEmailModal onSent={() => window.location.reload()} />
      <VanillaKureseller />
    </>
  );
}
