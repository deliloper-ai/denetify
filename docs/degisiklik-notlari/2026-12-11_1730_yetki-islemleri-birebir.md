# Yetki İşlemleri (roller) birebir + küresel ince kaydırma çubuğu + eksik screens.css kuralları

## Tarih
2026-12-11 17:30

## İsteyen/kaynak
Ürün sahibi: "tüm menüleri tek tek gezip tüm sayfaları birebir yap".

## Durum
Tamamlandı.

## Sebep
Rol ekranları (liste, yeni, detay, düzenle, farklı kaydet) orijinalden tamamen farklıydı. Ayrıca orijinalde olup bizde olmayan iki küresel stil bulundu.

## Yapılanlar
- `src/components/roller/{sablon.ts,betik.js,sayfa.tsx}`: orijinal Blade gövdeleri ve sayfa betikleri. Blade'in gömdüğü roleData / roleId / allPermissions parametre olarak geliyor. Liste satır menüsündeki Alpine (`x-data` / `x-show` / `@click.away` / `x-transition`) için küçük bir eşdeğer (`alpineMenu`) yazıldı.
- `src/components/vanilla/{tr-arama.js,izin-grup-adlari.js}`: orijinal public/js dosyaları olduğu gibi (trIcerir, izinGrupAdi).
- `src/lib/auth/izin-kimlik.ts`: orijinal izin kimlikleri ve sırası (rol ekranları izinleri sayısal id ile gönderiyor).
- `src/lib/rol-api.ts`, `src/app/api/roles/route.ts` (GET datatables biçimi, POST), `src/app/api/roles/[id]/route.ts` (PUT, DELETE). Doğrulama 422 {success:false, errors}. Sistem rolü ve kullanıcısı olan rol silinemiyor.
- Sayfalar: `admin/roles/{page,create/page,[id]/page,[id]/edit/page,[id]/save-as/page}.tsx`; başlıklar orijinal ("Yetki İşlemleri", "Yeni Rol Ekle", "Rol Detayı", "Rol Düzenle", "Rol Farklı Kaydet"). Eski React dosyaları (actions.ts, role-form.tsx, permission-matrix.tsx) kaldırıldı.
- `src/lib/kirinti.ts`: detay / düzenle / farklı kaydet kırıntıları orijinaldeki gibi (`breadcrumb-user-name` dahil).
- Rol verisi orijinale eşitlendi: firma rolünün slug'ı `company_manager` (user-form.ts, company-create.ts, seed.ts, seed-orijinal-ornek.ts güncellendi), üç rolün açıklaması ve varsayılan bayrağı orijinaldeki gibi; Personel rolünden orijinalde olmayan 3 izin (field_surveys.view/create, reports.release_pool) çıkarıldı (seed kataloğu dahil).
- `src/app/globals.css`:
  - Orijinal app.css'teki `* { scrollbar-width: thin; scrollbar-color: … }` ve `.dark *` kuralı eklendi. Bu kural tüm uygulamadaki kaydırma alanlarını etkiler; orijinalle aynı olur.
  - Orijinal screens.css'te olup bizde eksik 67 `dz-*` sınıfının 83 kuralı ve 2 keyframes'i olduğu gibi eklendi (ör. `dz-adm-icon-64`).

## Sonuç
- Ölçümler (orijinal ↔ bizim):

  | Sayfa | Sonuç |
  |---|---|
  | Liste | 93 öğe; 1 veri farkı (Personel rolünün kullanıcı sayısı) |
  | Yeni | 0 fark / 1571 |
  | Detay | Yalnızca 2 tarih verisi farklı / 1335 |
  | Düzenle | 0 fark / 1569; form değerleri ve 225 seçili izin aynı |
  | Farklı Kaydet | 0 fark / 1573; "(Kopya)" / "-copy" ve 49 izin aynı |

- İşlev:
  - Farklı kaydet → yeni rol + "Yeni rol başarıyla oluşturuldu!".
  - Aynı slug → alan hatası + "Doğrulama Hatası".
  - Satır menüsü açılıyor / dışarı tıklayınca kapanıyor.
  - Düzenle + kategori "Tümü" + kaydet → "Rol başarıyla güncellendi!".
  - Sil → "Rolü Sil" onayı (Sil/İptal) → "Rol başarıyla silindi!".
- Test verisi silindi; roles ve audit_logs dizileri sıfırlandı.

## Alternatifler ve kararlar
- İzin tablosuna sayısal kimlik sütunu eklemek yerine orijinal kimlikler kod içinde eşleme tablosu olarak tutuldu (şema değişmedi).
- Orijinal kaydetme ve silme yanıt metinleri (sunucu tarafı) görülemedi; ekranda görünen mesajlar betikten geldiği için birebir.

## Riskler / geri alma
- Slug değişikliği: firma yetkilisi oluşturan iki kod yolu yeni slug'ı arıyor; eski veritabanında `company` slug'ı kalırsa bu yollar rol bulamaz. Mevcut veritabanı güncellendi.
- Eski dosyalar `$CLAUDE_JOB_DIR/tmp/rol-yedek/` altında (iş dizini silinince kaybolur).
