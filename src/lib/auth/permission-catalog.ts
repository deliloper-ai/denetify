/**
 * İzin kataloğu. Anahtar = "grup.işlem". Seed ile `permissions` tablosuna yazılır.
 * Roller ve kullanıcıya özel izinler bu anahtarları kullanır.
 */
type Group = { key: string; name: string; prefix?: string; perms: [string, string][] };

export const PERMISSION_GROUPS: Group[] = [
  { key: "analytics", name: "Analiz", perms: [["view", "Analiz Ekranı"], ["revenue", "Analiz — Finansal Veriler"], ["export", "Analiz PDF İndir"]] },
  { key: "billing", name: "Faturalama", perms: [["view", "Abonelik Görüntüle"], ["manage", "Abonelik Yönet"]] },
  { key: "branches", name: "Şubeler", perms: [["view", "Şubeleri Görüntüle"], ["view_own", "Kendi Şubesini Görüntüle"], ["create", "Şube Oluştur"], ["update", "Şube Güncelle"], ["delete", "Şube Sil"]] },
  { key: "calendar", name: "Takvim", perms: [["view", "Takvimi Görüntüleme"], ["manage", "Takvimi Yönetme"]] },
  { key: "companies", name: "Firmalar", perms: [["view", "Firmaları Görüntüle"], ["view_own", "Kendi Firmasını Görüntüle"], ["create", "Firma Oluştur"], ["update", "Firma Güncelle"], ["update_own", "Kendi Firmasını Güncelle"], ["delete", "Firma Sil"], ["audit", "Firma Audit Görüntüle"], ["assign_company", "Firma Kullanıcı Atama"]] },
  { key: "companies_users", name: "Firma Personeli", perms: [["view", "Firma Yetkililerini Görüntüle"], ["create", "Firma Yetkilisi Oluştur"], ["update", "Firma Yetkilisi Güncelle"], ["delete", "Firma Yetkilisi Sil"], ["audit", "Firma Yetkilisi Geçmişi"], ["permissions", "Firma Yetkilisi İzinleri"], ["impersonate", "Firma Yetkilisi Portalına Giriş"], ["reset_password", "Firma Yetkilisi Şifre Sıfırla"], ["reset_2fa", "Firma Yetkilisi 2FA Sıfırla"]] },
  { key: "dashboard", name: "Gösterge Paneli", perms: [["view", "Dashboard Erişimi"], ["reports", "Rapor Widgets"], ["analytics", "Analitik Verileri"], ["system_stats", "Sistem İstatistikleri"]] },
  { key: "departments", name: "Departmanlar", perms: [["view", "Birimleri Görüntüle"], ["create", "Birim Oluştur"], ["update", "Birim Güncelle"], ["delete", "Birim Sil"]] },
  { key: "devices", name: "Cihazlar", perms: [["view", "Cihazları Görüntüle"], ["create", "Cihaz Oluştur"], ["update", "Cihaz Güncelle"], ["delete", "Cihaz Sil"], ["maintenance", "Cihaz Bakım/Kalibrasyon"], ["fleet", "Cihaz Filo Dashboard"], ["export", "Cihaz Dışa Aktar"], ["import", "Cihaz Toplu İçe Aktar"], ["qr", "Cihaz QR Yönetimi"], ["certificate", "Kalibrasyon Sertifikası"], ["calendar", "Cihaz Takvimi"], ["schedule_templates.manage", "Cihaz Şablon Yönetimi"]] },
  { key: "documentations", name: "Dokümantasyon", perms: [["view", "Dokümantasyonları Görüntüle"], ["create", "Dokümantasyon Oluştur"], ["update", "Dokümantasyon Güncelle"], ["delete", "Dokümantasyon Sil"], ["download", "Dokümantasyon İndir"]] },
  { key: "field_surveys", name: "Saha Keşifleri", perms: [["view", "Saha Görev Formunu Görüntüle"], ["create", "Saha Görev Formu Oluştur (PDF)"]] },
  { key: "files", name: "Dosyalar", perms: [["view", "Dosyaları Görüntüle"], ["create", "Dosya Yükle"], ["update", "Dosya Güncelle"], ["delete", "Dosya Sil"]] },
  { key: "help", name: "Yardım", perms: [["view", "Destek & Yardım görüntüleme"]] },
  { key: "isg_katip", name: "İSG Kâtip", perms: [["view", "İSG Katip Görüntüle"], ["create", "İSG Katip Oluştur"], ["update", "İSG Katip Güncelle"], ["delete", "İSG Katip Sil"], ["import", "İSG Katip Excel İçe Aktar"], ["settings", "İSG Katip Ayarları"]] },
  { key: "leaves", name: "İzinler", perms: [["view_own", "Kendi İzinlerini Görüntüle"], ["create", "İzin Talebi Oluştur"], ["create_for_others", "Başkası Adına İzin Talebi Oluştur"], ["cancel", "İzin Talebi İptal"], ["approve", "İzin Onayla / Reddet"], ["reject", "İzin Reddet"], ["manage", "Tüm İzinleri Yönet"], ["types", "İzin Türü Yönetimi"], ["adjust_balance", "İzin Bakiyesini Düzelt"], ["download", "İzin Belgesi İndir"], ["export", "İzin Dışa Aktar"]] },
  { key: "logs", name: "Kayıtlar", perms: [["view", "Logları Görüntüle"], ["audit", "Audit Logları"]] },
  { key: "modules", name: "Modüller", perms: [["view", "Modülleri Görüntüle"], ["manage", "Modülleri Yönet"], ["update_settings", "Modül Ayarlarını Güncelle"]] },
  { key: "my_reports", name: "Raporlarım", perms: [["view", "Firmaya Ait Raporları Görüntüle"], ["appeal", "Firma Adına Rapora İtiraz Et"], ["vade", "Vade Takvimini Görüntüle"]] },
  { key: "my_work_orders", name: "İş Emirlerim", perms: [["view", "Firmaya Ait İş Emirlerini Görüntüle"]] },
  { key: "offer_templates", name: "Teklif Şablonları", perms: [["view", "Teklif Taslakları Görüntüleme"], ["create", "Teklif Taslağı Oluşturma"], ["update", "Teklif Taslağı Güncelleme"], ["delete", "Teklif Taslağı Silme"], ["duplicate", "Teklif Taslağı Kopyala"], ["manage_all", "Tüm Teklif Taslaklarını Yönet"]] },
  { key: "offers", name: "Teklifler", perms: [["view", "Teklifleri Görüntüleme"], ["view_own", "Kendi Tekliflerini Görüntüleme"], ["create", "Teklif Oluşturma"], ["update", "Teklif Güncelleme"], ["delete", "Teklif Silme"], ["duplicate", "Teklif Kopyala"], ["send", "Teklif Gönder"], ["export", "Teklif Dışa Aktarma"], ["regenerate_pdf", "Teklif PDF Yeniden Üret"], ["view_contacts", "Teklif İletişim Görüntüle"], ["approve_own", "Kendi Teklifini Onayla"], ["reject_own", "Kendi Teklifini Reddet"]] },
  { key: "parasut", name: "Muhasebe Entegrasyonu", perms: [["use", "Paraşüt Modülü"]] },
  { key: "permissions", name: "İzinler", perms: [["view", "İzinleri Görüntüle"], ["create", "İzin Oluştur"], ["update", "İzin Güncelle"], ["delete", "İzin Sil"]] },
  { key: "products", name: "Ürün ve Hizmetler", perms: [["view", "Ürün & Hizmetleri Görüntüle"], ["create", "Ürün & Hizmet Oluştur"], ["update", "Ürün & Hizmet Güncelle"], ["delete", "Ürün & Hizmet Sil"], ["import", "Ürün & Hizmet İçe Aktar"], ["export", "Ürün & Hizmet Dışa Aktar"]] },
  { key: "profile", name: "Profil", perms: [["view", "Profil Görüntüle"], ["update", "Profil Güncelle"], ["change_password", "Şifre Değiştir"], ["update_avatar", "Avatar Güncelle"]] },
  { key: "report_templates", name: "Rapor Taslakları", perms: [["view", "Rapor Taslakları Görüntüleme"], ["create", "Rapor Taslağı Oluşturma"], ["update", "Rapor Taslağı Güncelleme"], ["delete", "Rapor Taslağı Silme"], ["download", "Rapor Taslağı Excel İndir"], ["import_ai", "Rapor Taslağı AI İçe Aktarma"], ["manage_all", "Tüm Rapor Taslaklarını Yönet"], ["set_default", "Varsayılan Rapor Taslağı Belirle"]] },
  { key: "reports", name: "Raporlar", perms: [["view", "Tüm Raporları Görüntüle"], ["view_own", "Kendi Raporlarını Görüntüle"], ["view_pending", "Onay Bekleyenleri Görüntüle"], ["view_all_departments", "Kapsam Dışı Tüm Raporları Görüntüle"], ["view_history", "Rapor Geçmişini Görüntüle"], ["create", "Rapor Oluştur"], ["update", "Rapor Güncelle"], ["delete", "Rapor Sil"], ["approve", "Rapor Onayla"], ["reject", "Rapor Reddet"], ["esign", "Rapor E-İmza"], ["revise", "Rapor Revize"], ["reset", "Rapor Sıfırla"], ["release_pool", "Raporu Havuza İade Et"], ["download", "Rapor PDF İndir"], ["export", "Rapor Dışa Aktar"], ["regenerate_pdf", "Rapor PDF Yeniden Üret"], ["labels", "Rapor Etiket Yazdır"], ["qr_codes", "Rapor Karekod İndir"], ["label_stock", "Karekod Stoğu Yönet"], ["label_template", "Etiket Tasarımını Kaydet"], ["upload_attachments", "Rapor Fotoğraf Yükle"], ["upload_external_pdf", "Rapor Harici PDF Yükle"], ["upload_external_pdf_approved", "Rapor Harici PDF Onaysız Yükle"], ["handle_appeal", "Rapor İtirazlarını Yönet"]] },
  { key: "roles", name: "Roller", perms: [["view", "Rolleri Görüntüle"], ["create", "Rol Oluştur"], ["update", "Rol Güncelle"], ["delete", "Rol Sil"], ["assign_permissions", "Rol İzinlerini Yönet"]] },
  { key: "route_planner", name: "Rota Planlayıcı", perms: [["view", "Yol Planlayıcı Görüntüle"], ["calculate", "Rota Hesapla"], ["save", "Rota Plan Kaydet"], ["delete", "Rota Plan Sil"], ["share", "Rota Paylaş"], ["export_pdf", "Rota PDF İndir"]] },
  { key: "sectors", name: "Sektörler", perms: [["all", "Sektör Görüntüle / Silme / Düzenleme"]] },
  { key: "settings", name: "Ayarlar", perms: [["view", "Ayarları Görüntüle"], ["update", "Ayarları Güncelle"], ["bulk_update", "Ayarları Toplu Güncelle"]] },
  { key: "shared_files", name: "Ortak Dosyalar", perms: [["view", "Ortak Alan Dosyaları Görüntüle"], ["upload", "Ortak Alana Dosya Yükle"], ["download", "Ortak Alan Dosyasını İndir"], ["share", "Ortak Alan Dosyası Paylaş"], ["delete", "Ortak Alan Dosyası Sil"], ["manage", "Ortak Alan Yönetimi"]] },
  { key: "system", name: "Sistem", perms: [["cache", "Cache Yönetimi"], ["opcache", "OPcache Yönetimi"]] },
  { key: "users", name: "Kullanıcılar", perms: [["view", "Kullanıcıları Görüntüle"], ["create", "Kullanıcı Oluştur"], ["update", "Kullanıcı Güncelle"], ["delete", "Kullanıcı Sil"], ["audit", "Kullanıcı Audit Görüntüle"], ["bulk", "Kullanıcı Toplu İşlemler"], ["import", "Kullanıcı İçe Aktar"], ["export", "Kullanıcı Dışa Aktar"], ["manage_company", "Kullanıcı Firma Ataması"], ["manage_permissions", "Kullanıcı İzinlerini Yönet"], ["manage_roles", "Kullanıcı Rollerini Yönet"], ["manage_signature", "Personel Islak İmzası Yönet"], ["permissions", "Kullanıcı İzinlerini Görüntüle"], ["reset_password", "Kullanıcı Şifresini Sıfırla"], ["reset_2fa", "Kullanıcı 2FA Sıfırla"], ["view_sensitive", "Kullanıcı Hassas Bilgilerini Görüntüle"]] },
  { key: "vehicles", name: "Araçlar", perms: [["view", "Araçları Görüntüle"], ["create", "Araç Oluştur"], ["update", "Araç Güncelle"], ["delete", "Araç Sil"], ["audit", "Araç Audit Görüntüle"], ["export", "Araç Dışa Aktar"], ["import", "Araç Toplu İçe Aktar"], ["logs", "Araç Kayıtları"], ["manage_all", "Tüm Araçları Yönet"], ["qr", "Araç QR Yönetimi"], ["fuel.view", "Yakıt Kayıtları Görüntüle"], ["fuel.manage", "Yakıt Kaydı Yönet"]] },
  { key: "widgets", prefix: "widget", name: "Panel Bileşenleri", perms: [
    ["quick_actions", "Widget: Hızlı Aksiyonlar"], ["kpi_summary", "Widget: KPI Özeti"], ["monthly_trend", "Widget: Aylık Trend"],
    ["general_stats", "Widget: Genel Sayılar"], ["device_status", "Widget: Cihaz Durumu"], ["vehicle_status", "Widget: Araç Durumu"],
    ["offer_status", "Widget: Teklif Durumu"], ["work_order_status", "Widget: İş Emri Durumu"], ["report_status", "Widget: Rapor Durumu"],
    ["revenue_summary", "Widget: Gelir Özeti"], ["today_schedule", "Widget: Bugünün Programı"], ["pending_approvals", "Widget: Onay Bekleyenler"],
    ["upcoming_inspections", "Widget: Yaklaşan Kontroller"], ["top_companies", "Widget: En Aktif Firmalar"], ["top_staff", "Widget: En Üretken Personeller"],
    ["recent_activities", "Widget: Son Aktiviteler"], ["device_alerts", "Widget: Cihaz Uyarıları"], ["vehicle_alerts", "Widget: Araç Uyarıları"],
    ["my_assigned_work_orders", "Widget: Bana Atanan İş Emirleri"], ["my_leave_balance", "Widget: İzin Bakiyem"], ["my_monthly_performance", "Widget: Bu Ay Performansım"],
    ["my_recent_reports", "Widget: Son Raporlarım"], ["my_today_tasks", "Widget: Bugünkü Görevlerim"],
    ["company_offers", "Widget: Firmamın Teklifleri"], ["company_pending_offers", "Widget: Onay Bekleyen Teklifler"], ["company_recent_reports", "Widget: Firmamın Son Raporları"],
    ["company_upcoming_inspections", "Widget: Firmamın Yaklaşan Kontrolleri"], ["company_work_orders", "Widget: Firmamın İş Emirleri"],
  ] },
  { key: "work_orders", name: "İş Emirleri", perms: [["view", "İş Emirlerini Görüntüle"], ["view_own", "Kendi İş Emirlerini Görüntüle"], ["create", "İş Emri Oluştur"], ["update", "İş Emri Güncelle"], ["delete", "İş Emri Sil"], ["assign", "İş Emri Personel Atama"], ["bulk_actions", "İş Emri Toplu İşlemler"], ["export", "İş Emri PDF Dışa Aktar"], ["save_as", "İş Emri Farklı Kaydet"], ["send_reports", "İş Emri Raporlarını Gönder"]] },
];

export const ALL_PERMISSIONS = PERMISSION_GROUPS.flatMap((g, gi) =>
  g.perms.map(([action, name], pi) => ({
    key: `${g.prefix ?? g.key}.${action}`,
    name,
    groupKey: g.key,
    groupName: g.name,
    sort: gi * 100 + pi,
  })),
);

const has = (prefixes: string[]) => (k: string) => prefixes.some((p) => k === p || k.startsWith(p + "."));

/** Varsayılan "Personel" rolü */
export const STAFF_PERMISSIONS = ALL_PERMISSIONS.map((p) => p.key).filter((k) =>
  [
    "calendar.view", "dashboard.view", "dashboard.reports", "devices.view",
    "documentations.view", "documentations.download", "help.view",
    "leaves.view_own", "leaves.create", "leaves.cancel", "leaves.download",
    "profile.view", "profile.update", "profile.change_password", "profile.update_avatar",
    "report_templates.view", "report_templates.download",
    "reports.create", "reports.update", "reports.download", "reports.esign", "reports.handle_appeal",
    "reports.label_stock", "reports.labels", "reports.qr_codes", "reports.regenerate_pdf",
    "reports.upload_attachments", "reports.upload_external_pdf", "reports.view_history",
    "reports.view_own", "reports.view_pending",
    "route_planner.view", "route_planner.calculate",
    "shared_files.view", "shared_files.upload", "shared_files.download", "shared_files.share", "shared_files.delete",
    "vehicles.view", "work_orders.view_own",
    "widget.kpi_summary", "widget.my_assigned_work_orders", "widget.my_leave_balance",
    "widget.my_monthly_performance", "widget.my_recent_reports", "widget.my_today_tasks",
    "widget.pending_approvals", "widget.today_schedule", "widget.upcoming_inspections",
  ].includes(k),
);

/** Varsayılan "Firma Yetkilisi" (müşteri portalı) rolü */
export const COMPANY_PERMISSIONS = ALL_PERMISSIONS.map((p) => p.key).filter((k) =>
  [
    "branches.view_own", "companies.view_own", "dashboard.view", "dashboard.reports",
    "my_reports.view", "my_reports.appeal", "my_reports.vade", "my_work_orders.view",
    "offers.view_own", "offers.approve_own", "offers.reject_own",
    "profile.view", "profile.change_password", "reports.download",
    "widget.company_offers", "widget.company_pending_offers", "widget.company_recent_reports",
    "widget.company_upcoming_inspections", "widget.company_work_orders",
  ].includes(k),
);

export const ADMIN_PERMISSIONS = ALL_PERMISSIONS.map((p) => p.key).filter(
  (k) => !has(["my_reports", "my_work_orders", "offers.approve_own", "offers.reject_own", "offers.view_own", "widget.company"])(k)
    && !k.startsWith("widget.company_") && !k.startsWith("widget.my_"),
);
