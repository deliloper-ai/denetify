import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { urunSayfaVerisi } from "@/lib/urun-sayfa";
import { UrunSayfa } from "@/components/urunler/sayfa";
import { URUN_DUZENLE_HTML, URUN_DUZENLE_KOK } from "@/components/urunler/sablon";

export const metadata: Metadata = { title: "Ürün/Hizmet Düzenle" };

export default async function Page({ params }: PageProps<"/admin/products/[id]/edit">) {
  const user = await requirePerm("products.update");
  const { id, veri, html } = await urunSayfaVerisi(user.tenantId, (await params).id, URUN_DUZENLE_HTML);
  return <UrunSayfa ad="duzenle" kok={URUN_DUZENLE_KOK} html={html} id={id} veri={veri} />;
}
