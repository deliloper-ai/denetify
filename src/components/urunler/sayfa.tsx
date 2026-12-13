"use client";
import { useEffect } from "react";
import { VanillaKureseller } from "@/components/vanilla/kureseller";
import * as B from "./betik";

type Ad = "liste" | "olustur" | "detay" | "duzenle" | "kopya" | "ithal";
const KUR: Record<Ad, (id?: number, veri?: unknown) => void> = {
  liste: () => B.urunListeKur(), olustur: () => B.urunOlusturKur(), ithal: () => B.urunIthalKur(),
  detay: (id, v) => B.urunDetayKur(id, v), duzenle: (id, v) => B.urunDuzenleKur(id, v), kopya: (id, v) => B.urunKopyaKur(id, v),
};

/** Orijinal Ürün & Hizmet sayfaları: Blade gövdesi + sayfa betiği; departman/dokümantasyon seçicileri orijinal tag-multi-select ile. */
export function UrunSayfa({ ad, kok, html, id, veri }: { ad: Ad; kok: string; html: string; id?: number; veri?: unknown }) {
  useEffect(() => {
    let iptal = false;
    import("@/components/vanilla/tag-multi-select").then((m) => { if (!iptal) { m.initTagMultiSelects(); KUR[ad](id, veri); } });
    return () => { iptal = true; };
  }, [ad, id, veri]);
  return (
    <>
      <div className={kok} data-dz-vanilla="" dangerouslySetInnerHTML={{ __html: html }} suppressHydrationWarning />
      <VanillaKureseller />
    </>
  );
}
