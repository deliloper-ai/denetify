/**
 * Menü tanımı — orijinal DÜZLEM menüsüyle birebir aynı sıra, ad, ikon ve adres.
 * İkon adları Material Icons (filled) adlarıdır. Her öğe bir izinle görünür olur.
 */
export type NavItem = { href: string; label: string; icon: string; perm?: string | string[]; soon?: boolean; badge?: "reports"; children?: NavItem[] };
export type NavGroup = { label?: string; items: NavItem[] };

export const STAFF_NAV: NavGroup[] = [
  { label: "Genel", items: [
    { href: "/dashboard", label: "Gösterge Paneli", icon: "home", perm: "dashboard.view" },
    { href: "/admin/bugunum", label: "Bugünüm", icon: "today", perm: ["reports.view_own", "work_orders.view_own"] },
    { href: "/admin/offers", label: "Teklifler", icon: "description", perm: ["offers.view", "offers.view_own"] },
    { href: "/admin/work-orders", label: "İş Emirleri", icon: "engineering", perm: ["work_orders.view", "work_orders.view_own"], children: [
      { href: "/admin/work-orders", label: "Tüm İş Emirleri", icon: "list_alt", perm: "work_orders.view" },
      { href: "/admin/work-orders/my", label: "Benim İş Emirlerim", icon: "person", perm: "work_orders.view_own" },
      { href: "/admin/work-orders/create", label: "Yeni İş Emri", icon: "add_circle", perm: "work_orders.create" },
    ] },
    { href: "/admin/reports", label: "Raporlar", icon: "description", badge: "reports", perm: ["reports.view", "reports.view_own", "reports.view_pending"], children: [
      { href: "/admin/reports", label: "Tüm Raporlar", icon: "list_alt", perm: "reports.view" },
      { href: "/admin/reports/my", label: "Benim Raporlarım", icon: "person", perm: "reports.view_own", badge: "reports" },
      { href: "/admin/reports/my-pending", label: "Onay Bekleyenler", icon: "pending_actions", perm: "reports.view_pending" },
      { href: "/offline-report", label: "Offline Rapor", icon: "offline_bolt", perm: "reports.view_own" },
    ] },
    { href: "/admin/label-stock", label: "Karekod Stoğu", icon: "qr_code_2", perm: "reports.label_stock", children: [
      { href: "/admin/label-stock", label: "Stoklarım", icon: "inventory_2" },
      { href: "/admin/label-stock/batches", label: "Baskılarım", icon: "print" },
    ] },
    { href: "/admin/field-surveys/create", label: "Saha Görev Formu", icon: "fact_check", perm: "field_surveys.view" },
    { href: "/admin/companies", label: "Firmalar", icon: "business", perm: ["companies.view", "companies_users.view", "sectors.all"], children: [
      { href: "/admin/companies", label: "Tüm Firmalar", icon: "business", perm: "companies.view" },
      { href: "/admin/companies/create", label: "Yeni Firma", icon: "add_business", perm: "companies.create" },
      { href: "/admin/sectors", label: "Sektör", icon: "label", perm: "sectors.all" },
      { href: "/admin/companies-users", label: "Tüm Yetkililer", icon: "badge", perm: "companies_users.view" },
      { href: "/admin/companies-users/create", label: "Yeni Yetkili", icon: "person_add", perm: "companies_users.create" },
    ] },
    { href: "/admin/users", label: "Personeller", icon: "groups", perm: "users.view", children: [
      { href: "/admin/users", label: "Tüm Personeller", icon: "groups", perm: "users.view" },
      { href: "/admin/users/create", label: "Yeni Personel", icon: "person_add", perm: "users.create" },
    ] },
    { href: "/admin/takvim", label: "Takvim", icon: "calendar_month", perm: "calendar.view" },
    { href: "/admin/leaves", label: "İzinler & Tatil", icon: "beach_access", perm: ["leaves.view_own", "leaves.manage"] },
    { href: "/admin/devices", label: "Cihazlar", icon: "cable", perm: "devices.view" },
    { href: "/admin/vehicles", label: "Araçlar", icon: "directions_car", perm: "vehicles.view" },
    { href: "/admin/isg-katip", label: "İSG Katip", icon: "smart_toy", perm: "isg_katip.view" },
    { href: "/admin/report-appeals", label: "Rapor İtirazları", icon: "gavel", perm: "reports.handle_appeal" },
    { href: "/admin/route-planner", label: "Yol Planlayıcı", icon: "map", perm: "route_planner.view" },
    { href: "/admin/departments", label: "Departmanlar", icon: "category", perm: "departments.view" },
    { href: "/admin/products", label: "Ürün & Hizmetlerim", icon: "inventory", perm: "products.view" },
    { href: "/admin/documentations", label: "Dokümantasyonlar", icon: "description", perm: "documentations.view" },
    { href: "/admin/roles", label: "Yetki İşlemleri", icon: "verified_user", perm: "roles.view" },
    { href: "/admin/analytics", label: "Analiz", icon: "insights", perm: "analytics.view" },
    { href: "/admin/offer-templates", label: "Taslaklar", icon: "folder_open", perm: ["offer_templates.view", "report_templates.view"], children: [
      { href: "/admin/offer-templates", label: "Teklif Taslakları", icon: "label", perm: "offer_templates.view" },
      { href: "/admin/report-templates", label: "Rapor Taslakları", icon: "article", perm: "report_templates.view" },
    ] },
    { href: "/admin/settings", label: "Sistem Ayarları", icon: "settings", perm: "settings.view" },
  ] },
];

export const COMPANY_NAV: NavGroup[] = [
  // Orijinal firma yetkilisi menüsü (fc.duzlem.io portal oturumundan): yalnız ilk öğe "Genel" başlığı altında
  { label: "Genel", items: [
    { href: "/dashboard", label: "Gösterge Paneli", icon: "home", perm: "dashboard.view" },
    { href: "/admin/my-offers", label: "Tekliflerim", icon: "assignment", perm: "offers.view_own" },
    { href: "/admin/my-reports", label: "Firmama Ait Raporlar", icon: "assessment", perm: "my_reports.view" },
    { href: "/admin/my-reports/vade", label: "Vade Takvimi", icon: "event", perm: "my_reports.vade" },
    { href: "/admin/my-work-orders", label: "Firmama Ait İş Emirleri", icon: "assignment_turned_in", perm: "my_work_orders.view" },
    { href: "/admin/my-company", label: "Firma Bilgilerim", icon: "business", perm: "companies.view_own" },
  ] },
];

const allowed = (i: NavItem, can: (k: string) => boolean) => !i.perm || (Array.isArray(i.perm) ? i.perm.some(can) : can(i.perm));
export function filterNav(groups: NavGroup[], can: (k: string) => boolean): NavGroup[] {
  return groups
    .map((g) => ({ ...g, items: g.items.filter((i) => allowed(i, can)).map((i) => (i.children ? { ...i, children: i.children.filter((c) => allowed(c, can)) } : i)) }))
    .filter((g) => g.items.length);
}
/** Alt menüler dahil düz liste (arama paleti, sayfa ikonu) */
export const flatNav = (groups: NavGroup[]) => groups.flatMap((g) => g.items.flatMap((i) => (i.children?.length ? [i, ...i.children] : [i])));
