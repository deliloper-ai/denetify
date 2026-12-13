import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { urunSayfaVerisi } from "@/lib/urun-sayfa";
import { UrunSayfa } from "@/components/urunler/sayfa";
import { URUN_KOPYA_HTML, URUN_KOPYA_KOK } from "@/components/urunler/sablon";

export const metadata: Metadata = { title: "Ürün/Hizmet Farklı Kaydet" };

export default async function Page({ params }: PageProps<"/admin/products/[id]/save-as">) {
  const user = await requirePerm("products.create");
  const { id, veri, html } = await urunSayfaVerisi(user.tenantId, (await params).id, URUN_KOPYA_HTML);
  return <UrunSayfa ad="kopya" kok={URUN_KOPYA_KOK} html={html} id={id} veri={veri} />;
}
