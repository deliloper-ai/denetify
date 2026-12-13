"use client";
import { useTekKur } from "@/components/vanilla/tek-kur";
import { VanillaKureseller } from "@/components/vanilla/kureseller";
import { IE_DETAY_HTML } from "./sablon";
import { ieDetayKur } from "./betik";

/** Orijinal İş Emri Detayı: Blade gövdesi + gömülü `workOrderData` ile orijinal sayfa betikleri.
    Sunucunun gizlediği düğmeler (gönderim / düzenleme izni) `gizle` ile gövdeden çıkarılır. */
export function IsEmriDetay({ id, veri, benId, gizle }: { id: number; veri: unknown; benId: number; gizle: { gonder: boolean; duzenle: boolean } }) {
  let html = IE_DETAY_HTML.replaceAll("__ID__", String(id));
  if (gizle.gonder) html = html.replace(/<button type="button" onclick="openSendReportsModal\(\)"[\s\S]*?<\/button> /, "");
  if (gizle.duzenle) html = html.replace(/<a href="\/admin\/work-orders\/\d+\/edit"[\s\S]*?<\/a> /, "").replace(/<a role="menuitem" href="\/admin\/work-orders\/\d+\/edit"[\s\S]*?<\/a> /, "");
  const ref = useTekKur(() => ieDetayKur(veri, benId, id));
  return (
    <>
      <div ref={ref} className="space-y-6" data-dz-vanilla="" dangerouslySetInnerHTML={{ __html: html }} suppressHydrationWarning />
      <VanillaKureseller />
    </>
  );
}
