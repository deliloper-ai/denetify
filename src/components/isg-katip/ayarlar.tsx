"use client";
import { useTekKur } from "@/components/vanilla/tek-kur";
import { VanillaKureseller } from "@/components/vanilla/kureseller";
import { ISG_AYAR_HTML } from "./ayar-sablon";
import { isgAyarKur } from "./ayar-betik";

/** Orijinal İSG Katip Ayarları: Blade gövdesi + sayfa betiği olduğu gibi. */
export function IsgAyarlar() {
  const ref = useTekKur(() => isgAyarKur());
  return (
    <>
      <div ref={ref} className="space-y-5 pb-10" data-dz-vanilla="" dangerouslySetInnerHTML={{ __html: ISG_AYAR_HTML }} suppressHydrationWarning />
      <VanillaKureseller />
    </>
  );
}
