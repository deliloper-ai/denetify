import type { Metadata } from "next";
import { HataSayfasi } from "@/components/ui/hata-sayfasi";

export const metadata: Metadata = { title: { absolute: "404 - Sayfa Bulunamadı" }, robots: { index: false, follow: false } };

/** Orijinal errors/404 birebir */
export default function NotFound() {
  return <HataSayfasi kod="404" ikon="search_off" ikonRenk="bg-yellow-100 dark:bg-yellow-900/20 text-yellow-600 dark:text-yellow-400" baslik="Sayfa Bulunamadı" metin="Aradığınız sayfa mevcut değil veya taşınmış olabilir." />;
}
