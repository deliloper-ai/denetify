import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { UrunSayfa } from "@/components/urunler/sayfa";
import { URUN_ITHAL_HTML, URUN_ITHAL_KOK } from "@/components/urunler/sablon";

export const metadata: Metadata = { title: "Ürün & Hizmet İçe Aktar" };

export default async function Page() {
  await requirePerm("products.import", "products.create");
  return <UrunSayfa ad="ithal" kok={URUN_ITHAL_KOK} html={URUN_ITHAL_HTML} />;
}
