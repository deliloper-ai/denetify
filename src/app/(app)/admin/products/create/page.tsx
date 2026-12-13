import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { UrunSayfa } from "@/components/urunler/sayfa";
import { URUN_OLUSTUR_HTML, URUN_OLUSTUR_KOK } from "@/components/urunler/sablon";

export const metadata: Metadata = { title: "Yeni Ürün/Hizmet Ekle" };

export default async function Page() {
  await requirePerm("products.create");
  return <UrunSayfa ad="olustur" kok={URUN_OLUSTUR_KOK} html={URUN_OLUSTUR_HTML} />;
}
