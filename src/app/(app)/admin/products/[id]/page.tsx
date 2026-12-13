import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { urunSayfaVerisi } from "@/lib/urun-sayfa";
import { UrunSayfa } from "@/components/urunler/sayfa";
import { URUN_DETAY_HTML, URUN_DETAY_KOK } from "@/components/urunler/sablon";

export const metadata: Metadata = { title: "Ürün/Hizmet Detayı" };

export default async function Page({ params }: PageProps<"/admin/products/[id]">) {
  const user = await requirePerm("products.view");
  const { id, veri, html } = await urunSayfaVerisi(user.tenantId, (await params).id, URUN_DETAY_HTML);
  return <UrunSayfa ad="detay" kok={URUN_DETAY_KOK} html={html} id={id} veri={veri} />;
}
