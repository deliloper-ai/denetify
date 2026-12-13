"use client";
import { useTekKur } from "@/components/vanilla/tek-kur";
import { VanillaKureseller } from "@/components/vanilla/kureseller";
import { ISG_LISTE_HTML } from "./sablon";
import { isgListeKur } from "./betik";

/** Orijinal İSG Katip listesi: Blade gövdesi + sayfa betiği olduğu gibi; tarih alanları orijinal flatpickr-init ile. */
export function IsgListe() {
  const ref = useTekKur(() => {
    isgListeKur();
    import("@/components/vanilla/flatpickr-init");
  });
  return (
    <>
      <div ref={ref} className="space-y-5 pb-10" data-dz-vanilla="" dangerouslySetInnerHTML={{ __html: ISG_LISTE_HTML }} suppressHydrationWarning />
      <VanillaKureseller />
    </>
  );
}
