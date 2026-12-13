"use client";
import { useTekKur } from "@/components/vanilla/tek-kur";
import { VanillaKureseller } from "@/components/vanilla/kureseller";
import { isgDetayKur } from "./detay-betik";

/** Orijinal İSG Katip sözleşme detayı: Blade gövdesi + gömülü `contract` ile sayfa betiği. */
export function IsgDetay({ html, contract }: { html: string; contract: unknown }) {
  const ref = useTekKur(() => isgDetayKur(contract));
  return (
    <>
      <div ref={ref} className="space-y-6" data-dz-vanilla="" dangerouslySetInnerHTML={{ __html: html }} suppressHydrationWarning />
      <VanillaKureseller />
    </>
  );
}
