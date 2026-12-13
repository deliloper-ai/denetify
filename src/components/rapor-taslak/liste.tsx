"use client";
import { VanillaKureseller } from "@/components/vanilla/kureseller";
import { useTekKur } from "@/components/vanilla/tek-kur";
import "@/components/vanilla/report-templates-ortak";
import { rtListeKur } from "./betik";
import { RT_LISTE_HTML, RT_LISTE_KOK } from "./sablon";

/** Orijinal Rapor Taslakları listesi: Blade gövdesi + sayfa betiği. */
export function RaporTaslakListe() {
  const ref = useTekKur(() => rtListeKur());
  return (
    <>
      <div ref={ref} className={RT_LISTE_KOK} data-dz-vanilla="" dangerouslySetInnerHTML={{ __html: RT_LISTE_HTML }} suppressHydrationWarning />
      <VanillaKureseller />
    </>
  );
}
