import type { Metadata } from "next";
import { HataSayfasi } from "@/components/ui/hata-sayfasi";

export const metadata: Metadata = { title: { absolute: "403 - Erişim Engellendi" }, robots: { index: false, follow: false } };

/** Orijinal errors/404 düzeniyle (orijinal 403 sayfası güvenli biçimde görülemedi; metin tahmini) */
export default function Forbidden() {
  return <HataSayfasi kod="403" ikon="block" ikonRenk="bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-400" baslik="Erişim Engellendi" metin="Bu sayfaya erişim yetkiniz yok. Gerekli izin için sistem yöneticinizle görüşün." />;
}
