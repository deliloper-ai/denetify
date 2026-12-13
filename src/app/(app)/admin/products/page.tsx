import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { UrunSayfa } from "@/components/urunler/sayfa";
import { URUN_LISTE_HTML, URUN_LISTE_KOK } from "@/components/urunler/sablon";

export const metadata: Metadata = { title: "Ürün & Hizmetlerim" };

export default async function Page() {
  await requirePerm("products.view");
  return <UrunSayfa ad="liste" kok={URUN_LISTE_KOK} html={URUN_LISTE_HTML} />;
}
