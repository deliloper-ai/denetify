# Personeller ve Departmanlar orijinal DÜZLEM ile birebir

- **Tarih:** 2026-12-11 05:37
- **İsteyen / kaynak:** Kullanıcı: "TÜM MENÜLERİ TEK TEK GEZİP TÜM SAYFALARI ... HEPSİNİ YAP"
- **Durum:** Tamamlandı

## Sebep
Personel ve departman ekranları orijinalden farklıydı. Personel alt sayfalarının (izin geçmişi, işlem geçmişi, yetkiler, içe aktarma) bir kısmı hiç yoktu. Departman sırası ve kimlikleri orijinal veriyle uyuşmuyordu.

## Yapılanlar
- **Personel listesi** (`admin/users/list.tsx`):
  - filtreler, kart satırları, üç nokta menü;
  - Pasifleştir, Şifre Sıfırla, 2FA Sıfırla ve Sil onayları;
  - "N / limit personel" rozeti.
- **Personel formu:** ortak `user-form.tsx` bir `staff` kipi kazandı.
  - Yeni bölümler: "Rol & Birimler" ve "Ek Bilgiler (opsiyonel)".
  - Hassas alanlar (TC, diploma) yalnızca `users.view_sensitive` yetkisiyle gösterilir.
  - Kendi e-postasını değiştiren kullanıcıdan mevcut şifre istenir.
- **Personel detayı** (`[id]/page.tsx`):
  - hızlı işlemler;
  - "İzin Bakiyesini Düzelt" penceresi (`lib/leave-balance.ts`).
- **Yeni sayfalar:**
  - `[id]/permissions`: personel yetkileri ve toplu yetki ızgarası;
  - `[id]/leaves`: izin geçmişi;
  - `[id]/audit`: işlem geçmişi;
  - `import/form`: Excel içe aktarma.
- **Excel içe aktarma:**
  - `/api/users/import-template` şablon üretir: açılır listeli Rol, Departman ve Aktif mi sütunları.
  - `staffImport` önce önizleme, sonra kayıt yapar. Kayıt `saveStaffUserForm` ile aynı doğrulamadan geçer (dry-run kipi eklendi).
- **İşlem geçmişi altyapısı:**
  - Yeni `user_audit_logs` tablosu (göç `0004`), orijinal eylem kodlarıyla.
  - `audit()` her kaydı bu tabloya da yansıtır.
  - Orijinalin 5 kaydı yerel veriye eklendi.
- **İzin türleri:**
  - `leave_types` orijinal 14 türle değiştirildi (göç `0003`, seed güncellendi).
  - `leave_balance_adjustments.leave_type_id` alanı eklendi.
- **Yetkiler:**
  - `lib/auth/permission-ids.ts`: orijinal yetki kimlikleri.
  - Yönetici rolünden `widget.my_*` çıkarıldı (225 yetki, orijinalle aynı).
- **Departmanlar** (tamamen yeniden yazıldı):
  - `departments/list.tsx`: sütun filtreleri, sayfalama, menü, silme. Personeli olan departman için ikinci bir onay istenir.
  - `form.tsx`, `create`, `[id]/edit`: Sorumlu ve Yedek Sorumlu personel arama ile seçilir.
  - `lib/departments.ts`: veri katmanı.
  - `[id]` adresi düzenleme ekranına yönlenir.
- **Veri düzeltmesi:** Departman kimlikleri orijinalle eşlendi (2 = Mekanik, 3 = İSG). Ürünlerin departman bağları da buna göre güncellendi.
- **Genel CSS** (`globals.css`):
  - success, warning, danger ve info renk skalaları orijinal değerlerle tamamlandı (200–500, 800–900);
  - th/td için 1px dolgu ve dosya seçme düğmesi orijinal Tailwind v3 görünümüne getirildi.
- **Temizlik:** Kullanılmayan eski `users/form.tsx` ile `saveStaff` ve `deleteStaff` kaldırıldı.

## Sonuç
Tarayıcıda orijinalle yan yana karşılaştırıldı ve test edildi:
- liste, oluştur ve düzenle;
- detay ve bakiye düzeltme;
- yetkiler;
- izin ve işlem geçmişi;
- içe aktarma (önizleme ve kayıt);
- departman oluştur, düzenle ve sil.

Test sırasında oluşturulan bütün kayıtlar silindi ve kimlik sayaçları geri alındı.

## Alternatifler ve kararlar
Orijinal sunucu kodu elimizde olmadığı için bazı noktalar tahmine dayanıyor:
- izin bakiyesi hesabı: kıdeme göre 14, 20 veya 26 gün;
- içe aktarma hata metinleri;
- personeli olan departman silinirken gösterilen mesaj.

Toplu yetki ızgarası, orijinaldeki hatayı da taklit eder: ilk 25 yetkiyi gösterir.

## Riskler / geri alma
- Göçler: `drizzle/0003_leave_types_orig.sql` ve `0004_user_audit_logs.sql`.
- Eski dosyaların yedekleri iş klasöründe (`tmp/eski/`) tutuluyor.
- Renk skalası eklemeleri tüm uygulamayı etkiler. Bunlar yalnızca önceden tanımsız olan sınıfları görünür kılar.
