"use client";
import { VanillaKureseller } from "@/components/vanilla/kureseller";
import { useTekKur } from "@/components/vanilla/tek-kur";
import "@/components/vanilla/tr-arama";
import "@/components/vanilla/izin-grup-adlari";
import * as B from "./betik";

type Ad = "liste" | "olustur" | "detay" | "duzenle" | "kopya";
const KUR: Record<Ad, (v: RolVeri) => void> = {
  liste: () => B.rolListeKur(),
  olustur: (v) => B.rolOlusturKur(v.izinler),
  detay: (v) => B.rolDetayKur(v.rol, v.id, v.izinler),
  duzenle: (v) => B.rolDuzenleKur(v.rol, v.id, v.izinler),
  kopya: (v) => B.rolKopyaKur(v.rol, v.id, v.izinler),
};
type RolVeri = { rol?: unknown; id?: number; izinler?: unknown[] };

/** Orijinal Yetki İşlemleri sayfaları: Blade gövdesi + sayfa betiği (roleData / allPermissions gömülü). */
export function RolSayfa({ ad, kok, html, veri = {} }: { ad: Ad; kok: string; html: string; veri?: RolVeri }) {
  const ref = useTekKur(() => KUR[ad](veri));
  return (
    <>
      <div ref={ref} className={kok} data-dz-vanilla="" dangerouslySetInnerHTML={{ __html: html }} suppressHydrationWarning />
      <VanillaKureseller />
    </>
  );
}
