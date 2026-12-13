/* Üst çubuk "Breadcrumb" (orijinal Blade sayfalarının her birinde ayrı yazılmış; sınıflar sayfadan sayfaya değişir).
   Her öğe: [ok sınıfı, etiket, href, sınıf, metin, id]. Metin "$ad" ise sayfanın verdiği dinamik değer kullanılır ("$ad1": birden çok değer "\u001f" ile ayrılır, ikincisi). */
export type KirintiOge = [string, "a" | "span", string, string, string, string?];

const G4 = "w-5 h-5 text-gray-400", G5 = "w-5 h-5 text-gray-500 dark:text-gray-400", TM = "w-5 h-5 text-text-muted";
const S_G5 = "ml-2 text-sm font-medium text-gray-500 dark:text-gray-400";
const S_G7 = "ml-2 text-sm font-medium text-gray-700 dark:text-gray-300";
const S_TS = "ml-2 text-sm font-medium text-text-secondary";
const S_TM = "ml-2 text-sm font-medium text-text-muted";
const A_G5 = "ml-2 text-sm font-medium text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300";
const A_TM = "ml-2 text-sm font-medium text-text-muted hover:text-gray-700 dark:hover:text-gray-200";
const A_BR = "ml-2 text-sm font-medium text-brand-600 hover:underline dark:text-brand-400";
const A_BL = "ml-2 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline";

const tek = (ok: string, cls: string, t: string): KirintiOge[] => [[ok, "span", "", cls, t]];
const WO: KirintiOge[] = [[TM, "a", "/admin/work-orders", A_BR, "İş Emirleri"], [TM, "a", "/admin/work-orders", A_BR, "Tüm İş Emirleri", "breadcrumb-wo-source"]];

export const KIRINTI: [string, KirintiOge[]][] = [
  ["/dashboard", tek(G4, S_G5, "Gösterge Paneli")],
  ["/admin/bugunum", tek(G4, S_G5, "Bugünüm")],
  // Firma yetkilisi (portal) ekranları — orijinal portal oturumundan
  ["/admin/my-offers", tek(G4, S_G7, "Tekliflerim")],
  ["/admin/my-offers/:id", [[G4, "a", "/admin/my-offers", "ml-2 text-sm font-medium text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300", "Tekliflerim"], [G4, "span", "", S_G7, "$ad"]]],
  ["/admin/my-reports", tek(G4, S_G7, "Firmama Ait Raporlar")],
  ["/admin/my-reports/vade", [[G4, "a", "/admin/my-reports", "ml-2 text-sm font-medium text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300", "Firmama Ait Raporlar"], [G4, "span", "", S_G7, "Vade Takvimi"]]],
  ["/admin/my-reports/:id", [[G4, "a", "/admin/my-reports", "ml-2 text-sm font-medium text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300", "Firmama Ait Raporlar"], [G4, "span", "", S_G7, "$ad"]]],
  ["/admin/my-work-orders", tek(G4, S_G7, "Firmama Ait İş Emirleri")],
  ["/admin/my-work-orders/:id", [[G4, "a", "/admin/my-work-orders", "ml-2 text-sm font-medium text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300", "Firmama Ait İş Emirleri"], [G4, "span", "", S_G7, "$ad"]]],
  ["/admin/my-company", tek(G5, S_TS, "Firma Bilgilerim")],
  ["/admin/offers", tek(G4, S_G7, "Teklifler")],
  ["/admin/offers/create", [[G5, "a", "/admin/offers", A_TM, "Teklifler"], [G5, "span", "", S_TS, "Yeni Teklif"]]],
  ["/admin/offers/:id/edit", [[G5, "a", "/admin/offers", A_TM, "Teklifler"], [G5, "span", "", S_TS, "Teklif Düzenle"]]],
  ["/admin/offers/:id", [[G5, "a", "/admin/offers", "ml-2 text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-gray-700 hover:text-text-secondary dark:hover:text-gray-200", "Teklifler"], [G5, "span", "", S_TS, "$ad", "breadcrumb-offer-number"]]],
  ["/admin/work-orders", [[TM, "a", "/admin/work-orders", A_BL, "İş Emirleri"], [TM, "span", "", S_TS, "Tüm İş Emirleri"]]],
  ["/admin/work-orders/my", [[TM, "a", "/admin/work-orders", A_BL, "İş Emirleri"], [TM, "span", "", S_TS, "Benim İş Emirlerim"]]],
  ["/admin/work-orders/create", [...WO, [TM, "span", "", S_TS, "Yeni İş Emri"]]],
  ["/admin/work-orders/:id/edit", [...WO, [TM, "a", "/admin/work-orders/:id", A_BR, "$ad"], [TM, "span", "", S_TS, "Düzenle"]]],
  ["/admin/work-orders/:id", [...WO, [TM, "span", "", S_TM, "$ad", "breadcrumb-wo-number"]]],
  ["/admin/reports", [[G4, "a", "/admin/reports", A_BR, "Raporlar"], [G4, "span", "", S_TS, "Tüm Raporlar"]]],
  ["/admin/reports/my", [[G4, "a", "/admin/reports", A_BR, "Raporlar"], [G4, "span", "", S_TS, "Benim Raporlarım"]]],
  ["/admin/reports/quick-label", tek(G4, S_TS, "Hızlı Etiket")],
  ["/admin/reports/my-pending", [[G4, "a", "/admin/reports", A_BR, "Raporlar"], [G4, "span", "", S_TS, "Onay Bekleyenler"]]],
  ["/admin/reports/:id", [[G4, "a", "/admin/reports", A_BR, "Raporlar"], [G4, "span", "", S_TM, "$ad"]]],
  ["/admin/label-stock", [[G4, "span", "", S_TS, "Karekod Stoğu"], [G4, "span", "", S_TS, "Stoklarım"]]],
  ["/admin/label-stock/batches", [[G4, "span", "", S_TS, "Karekod Stoğu"], [G4, "span", "", S_TS, "Baskılarım"]]],
  ["/admin/field-surveys/create", tek(G4, S_G5, "Saha Görev Formu")],
  ["/admin/companies", tek(G4, S_G7, "Firmalar")],
  ["/admin/companies/create", [[G4, "a", "/admin/companies", A_G5, "Firmalar"], [G4, "span", "", S_G7, "Yeni Firma Ekle"]]],
  ["/admin/companies/:id/edit", [[G5, "a", "/admin/companies", A_G5, "Firmalar"], [G5, "span", "", S_G5, "$ad", "breadcrumb-user-name"], [G5, "span", "", S_TS, "Firma Düzenle"]]],
  ["/admin/companies/:id", [[G4, "a", "/admin/companies", A_G5, "Firmalar"], [G4, "span", "", S_G7, "$ad"]]],
  ["/admin/sectors", [[G4, "span", "", S_G7, "Firmalar"], [G4, "span", "", S_G7, "Sektör"]]],
  ["/admin/companies-users", [[G4, "a", "/admin/companies", A_G5, "Firmalar"], [G4, "span", "", S_G7, "Tüm Yetkililer"]]],
  ["/admin/companies-users/create", [[G4, "span", "", S_G7, "Firmalar"], [G4, "a", "/admin/companies-users", A_G5, "Tüm Yetkililer"], [G4, "span", "", S_G7, "Yeni Yetkili"]]],
  ["/admin/users", tek(G4, S_G7, "Personeller")],
  ["/admin/users/create", [[G4, "a", "/admin/users", A_G5, "Personeller"], [G4, "span", "", S_G7, "Yeni Personel"]]],
  ["/admin/users/:id/edit", [[G4, "a", "/admin/users", A_G5, "Personeller"], [G4, "a", "/admin/users/:id", A_G5, "$ad"], [G4, "span", "", S_G7, "Düzenle"]]],
  ["/admin/users/:id", [[G5, "a", "/admin/users", A_G5, "Personeller"], [G5, "span", "", S_G5, "$ad", "breadcrumb-user-name"], [G5, "span", "", S_G7, "Personel Detayı"]]],
  ["/admin/takvim", tek(G4, S_G5, "Takvim")],
  ["/admin/leaves", tek(G4, S_G7, "İzinler")],
  ["/admin/devices", tek(G4, S_G7, "Cihazlar")],
  ["/admin/devices/create", [[G5, "a", "/admin/devices", A_TM, "Cihazlar"], [G5, "span", "", S_TS, "Yeni Cihaz"]]],
  ["/admin/devices/:id", [[G5, "a", "/admin/devices", A_TM, "Cihazlar"], [G5, "span", "", S_TS, "Detay"]]],
  ["/admin/vehicles", tek(G4, S_G7, "Araçlar")],
  ["/admin/vehicles/create", [[G4, "a", "/admin/vehicles", A_G5, "Araçlar"], [G4, "span", "", S_G7, "Yeni Araç"]]],
  ["/admin/isg-katip", tek(G4, S_G7, "İSG Katip")],
  ["/admin/isg-katip/:id", [[G4, "a", "/admin/isg-katip", A_G5, "İSG Katip"], [G4, "span", "", S_G7, "Detay"]]],
  ["/admin/isg-katip/:id/edit", [[G4, "a", "/admin/isg-katip", A_G5, "İSG Katip"], [G4, "span", "", S_G7, "Düzenle"]]],
  ["/admin/report-appeals", tek(G4, S_G7, "Rapor İtirazları")],
  ["/admin/route-planner", tek(G5, S_TS, "Yol Planlayıcı")],
  ["/admin/departments", tek(G4, S_G7, "Departmanlar")],
  ["/admin/branches", tek(G4, S_G7, "Şubeler")],
  ["/admin/products", tek(G4, S_G7, "Ürün & Hizmetlerim")],
  ["/admin/products/create", [[G4, "a", "/admin/products", A_G5, "Ürün & Hizmetlerim"], [G4, "span", "", S_G7, "Yeni Ürün/Hizmet"]]],
  ["/admin/products/:id/edit", [[G4, "a", "/admin/products", A_G5, "Ürün & Hizmetlerim"], [G4, "a", "/admin/products/:id", A_G5, "Detay"], [G4, "span", "", S_G7, "Düzenle"]]],
  ["/admin/products/:id/save-as", [[G4, "a", "/admin/products", A_G5, "Ürün & Hizmetlerim"], [G4, "a", "/admin/products/:id", A_G5, "Detay"], [G4, "span", "", S_G7, "Farklı Kaydet"]]],
  ["/admin/products/import", [[G4, "a", "/admin/products", A_G5, "Ürün & Hizmetlerim"], [G4, "span", "", S_G7, "İçe Aktar"]]],
  ["/admin/products/:id", [[G4, "a", "/admin/products", A_G5, "Ürün & Hizmetlerim"], [G4, "span", "", S_G7, "Detay"]]],
  ["/admin/documentations", tek(G4, S_TS, "Dokümantasyonlar")],
  ["/admin/documentations/create", [[G4, "a", "/admin/documentations", A_TM, "Dokümantasyonlar"], [G4, "span", "", S_TS, "Yeni Dokümantasyon"]]],
  ["/admin/roles", tek(G4, S_G7, "Yetki İşlemleri")],
  ["/admin/roles/create", [[G4, "a", "/admin/roles", A_G5, "Yetki İşlemleri"], [G4, "span", "", S_G7, "Yeni Rol"]]],
  ["/admin/roles/:id", [[G5, "a", "/admin/roles", "ml-2 text-sm font-medium text-text-muted hover:text-text-secondary", "Yetki İşlemleri"], [G5, "span", "", S_TM, "Yükleniyor...", "breadcrumb-user-name"], [G5, "span", "", S_TS, "Yetki Detayı"]]],
  ["/admin/roles/:id/edit", [[G5, "a", "/admin/roles", "ml-2 text-sm font-medium text-text-muted hover:text-text-secondary", "Yetki İşlemleri"], [G5, "span", "", "ml-2 text-sm font-medium text-text-muted animate-pulse bg-surface-200 h-5 w-24 rounded", "", "breadcrumb-user-name"], [G5, "span", "", S_TS, "Yetki Düzenle"]]],
  ["/admin/roles/:id/save-as", [[G5, "a", "/admin/roles", "ml-2 text-sm font-medium text-text-muted hover:text-text-secondary", "Yetki İşlemleri"], [G5, "span", "", "ml-2 text-sm font-medium text-text-muted animate-pulse bg-surface-200 h-5 w-24 rounded", "", "breadcrumb-user-name"], [G5, "span", "", S_TS, "Farklı Kaydet"]]],
  ["/admin/analytics", tek(G4, S_G5, "Analiz")],
  ["/admin/offer-templates", [[G5, "span", "", S_TS, "Taslaklar"], [G5, "a", "/admin/offer-templates", A_TM, "Teklif Taslakları"]]],
  ["/admin/offer-templates/create", [[G4, "span", "", S_G7, "Taslaklar"], [G4, "a", "/admin/offer-templates", A_G5, "Teklif Taslakları"], [G4, "span", "", S_G7, "Yeni Teklif Taslağı"]]],
  ["/admin/offer-templates/:id/edit", [[G4, "span", "", S_G7, "Taslaklar"], [G4, "a", "/admin/offer-templates", A_G5, "Teklif Taslakları"], [G4, "span", "", S_G7, "Teklif Taslağı Düzenle"]]],
  ["/admin/offer-templates/:id/save-as", [[G4, "span", "", S_G7, "Taslaklar"], [G4, "a", "/admin/offer-templates", A_G5, "Teklif Taslakları"], [G4, "span", "", S_G7, "Teklif Taslağı Kopyala"]]],
  ["/admin/report-templates", [[G4, "span", "", S_TS, "Taslaklar"], [G4, "span", "", S_G7, "Rapor Taslakları"]]],
  ["/admin/report-templates/create", [[G4, "span", "", S_TS, "Taslaklar"], [G4, "a", "/admin/report-templates", A_BL, "Rapor Taslakları"], [G4, "span", "", S_TS, "Yeni Rapor Taslağı"]]],
  ["/admin/settings", tek(G4, S_G5, "Sistem Ayarları")],
  ["/admin/notifications", tek(G4, S_G7, "Bildirimler")],
  ["/profile/edit", tek(G4, S_G5, "Profilim")],
  ["/profile/signature", [[G4, "a", "/profile/edit", A_G5, "Profilim"], [G4, "span", "", S_G7, "Islak İmza"]]],
  ["/help", tek(G4, S_G5, "Gösterge Paneli")],
  ["/help/:slug", [[G4, "a", "/help", "ml-2 text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200", "Yardım & Destek"], [G4, "span", "", S_G7, "$ad"], [G4, "span", "", S_G7, "$ad1"]]],
];

/** Yolu tablodaki desenle eşleştirir; bulunamazsa en uzun eşleşen üst yol kullanılır. */
export function kirintiBul(yol: string): { ogeler: KirintiOge[]; id: string | null } | null {
  for (const [desen, ogeler] of KIRINTI) {
    const re = new RegExp("^" + desen.replace(/:id/g, "(\\d+)").replace(/:slug/g, "([^/]+)") + "/?$");
    const m = re.exec(yol);
    if (m) return { ogeler, id: m[1] ?? null };
  }
  const p = yol.split("/");
  while (p.length > 2) { p.pop(); const u = kirintiBul(p.join("/")); if (u && !u.ogeler.some((o) => o[4].startsWith("$ad"))) return u; }
  return null;
}
