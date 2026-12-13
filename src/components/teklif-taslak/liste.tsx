"use client";
import { VanillaKureseller } from "@/components/vanilla/kureseller";
import { useTekKur } from "@/components/vanilla/tek-kur";
import { otListeKur } from "./betik";
import { OT_LISTE_HTML, OT_LISTE_KOK } from "./sablon";

/** Orijinal Teklif Taslakları listesi: Blade gövdesi + sayfa betiği. */
export function TeklifTaslakListe() {
  const ref = useTekKur(() => otListeKur());
  return (
    <>
      <div ref={ref} className={OT_LISTE_KOK} data-dz-vanilla="" dangerouslySetInnerHTML={{ __html: OT_LISTE_HTML }} suppressHydrationWarning />
      <VanillaKureseller />
    </>
  );
}
