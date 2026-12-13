"use client";
import { useTekKur } from "@/components/vanilla/tek-kur";
import { VanillaKureseller } from "@/components/vanilla/kureseller";
import { isgDuzenleKur } from "./duzenle-betik";

/** Orijinal İSG Katip sözleşme düzenleme: Blade gövdesi + sayfa betiği (flatpickr dahil). */
export function IsgDuzenle({ html, contract, baslangic, bitis }: { html: string; contract: unknown; baslangic: string | null; bitis: string | null }) {
  const ref = useTekKur(() => {
    isgDuzenleKur(contract, baslangic, bitis);
    import("@/components/vanilla/flatpickr-init");
  });
  return (
    <>
      <div ref={ref} className="space-y-6" data-dz-vanilla="" dangerouslySetInnerHTML={{ __html: html }} suppressHydrationWarning />
      <VanillaKureseller />
    </>
  );
}
