"use client";
import { useTekKur } from "@/components/vanilla/tek-kur";
import { VanillaKureseller } from "@/components/vanilla/kureseller";
import { dokListeKur, dokOlusturKur } from "./betik";

/** Orijinal Dokümantasyon liste / oluştur sayfaları: Blade gövdesi + sayfa betiği. */
export function DokumanSayfa({ ad, kok, html }: { ad: "liste" | "olustur"; kok: string; html: string }) {
  const ref = useTekKur(() => (ad === "liste" ? dokListeKur : dokOlusturKur)());
  return (
    <>
      <div ref={ref} className={kok} data-dz-vanilla="" dangerouslySetInnerHTML={{ __html: html }} suppressHydrationWarning />
      <VanillaKureseller />
    </>
  );
}
