"use client";
import { useTekKur } from "@/components/vanilla/tek-kur";
import { VanillaKureseller } from "@/components/vanilla/kureseller";
import { ISG_AKTAR_HTML } from "./aktar-sablon";
import { isgAktarKur } from "./aktar-betik";

/** Orijinal İSG Katip Excel İçe Aktar: Blade gövdesi + sayfa betiği + app.js duzlemIsgAktarim yardımcıları olduğu gibi. */
export function IsgAktar() {
  const ref = useTekKur(() => isgAktarKur());
  return (
    <>
      <div ref={ref} className="space-y-6 pb-10" data-dz-vanilla="" dangerouslySetInnerHTML={{ __html: ISG_AKTAR_HTML }} suppressHydrationWarning />
      <VanillaKureseller />
    </>
  );
}
