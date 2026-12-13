# Ölçümlü birebir eşitleme — 2 (raporlardan sistem ayarlarına kadar)

- **Tarih:** 2026-12-12 11:47
- **İsteyen / kaynak:** Kullanıcı — "hemen devam et raporlardan başla", "bir yandan frontu bir yandan admindeki işini eş zamanlı hallettir"; menü menü orijinalle (fc.duzlem.io) BİREBİR aynı olacak.
- **Durum:** Kısmen tamamlandı. Sol menüdeki tüm liste sayfaları eşit; detay sayfalarına (İş Emri detayından başlayarak) devam edilecek.

## Sebep
Her sayfa orijinal ile öğe öğe ölçülerek karşılaştırıldı. Ölçülen alanlar: konum, boyut, renk, yazı tipi, kenarlık ve yarıçap. Bulunan her fark aşağıda kaynağıyla birlikte düzeltildi. Ölçüm sırasında görünüşü bozmayan ama sonucu yanlış üreten iki sorgu hatası da çıktı.

## Yapılanlar

### Uygulama kabuğu (bütün panel sayfaları)
- `src/components/shell/app-frame.tsx`
  - Kap sınıfları orijinalle aynı yapıldı: `min-h-screen flex`, `flex-1 flex flex-col overflow-hidden`.
  - Üst başlık artık sabit (`sticky`) değil, orijinaldeki gibi sayfayla birlikte kayıyor.
  - `main#icerik` öğesine `mb-5 overflow-y-auto` eklendi.
  - "İçeriğe atla" bağlantısı eklendi.
  - `body` öğesine `bg-gray-50 dark:bg-[#0b1120]` veriliyor.
- `src/components/shell/sidebar.tsx`
  - Aktif öğe `bg-blue-100` oldu ve `aria-current="page"` taşıyor.
  - Koyu tema renkleri orijinalin `gray-800` / `gray-700` / `gray-300` değerlerine çekildi.
  - Menü artık ekran yüksekliğine sabitlenmiyor; sayfa boyunca uzuyor.
  - Simgelere `aria-hidden` eklendi.
- Kabuk ölçümü (main dışı) 99/99 eşit. Tek fark, giriş yapılan hesabın e-postası.

### CSS (`src/app/globals.css`)
- **space-y kuralları:** Orijinal v3 kardeş kuralları (`.space-y-N > :not([hidden]) ~ :not([hidden])`) artık katman dışında. Orijinalde app.css ile ekran CSS'i aynı düzeydeydi. Katman içindeyken `.tk-yak-liste{margin:0}` gibi kurallar aralığı siliyordu (Takvim "Yaklaşanlar" listesi 8px yukarıdaydı). v4'ün kendi kuralını sıfırlayan `:where(...)` satırları katmanda kaldı; böylece `mb-*` sınıfları ezilmiyor.
- **divide-* renkleri:** Orijinal app.css'teki renk kuralları birebir eklendi: `divide-[#bfc5ce]`, `divide-gray-100/200/300`, `dark:divide-gray-600/700/700-60`, `dark:divide-surface-100/200`. Bunlarla birlikte `--color-border-gray-200/300` değişkenleri de geldi. Önceden v3 tarzı çizgi rengi ayarlanmadığı için tablo gövdesi çizgisi gri çıkıyordu.

### Sorgu hatası: niteliksiz sütun (yeni `src/lib/nitelik.ts`)
- **Sorun:**
  - Drizzle tek tablolu sorgularda sütunu tablo adı olmadan yazıyor (`"id"`). Deneyle doğrulandı.
  - İlişkili alt sorguda bu ad iç tablonun sütununa bağlanıyor. Örnek: `(select count(*) from users where role_id = "id")` → `users.id`.
  - Sonuçlar:
    - Rol kullanıcı sayıları yanlıştı ("Personel 1 kullanıcı"; orijinalde 0).
    - `work_order_staff` koşulları kendi kendine eşleşiyordu: "benim raporlarım" kapsamı, takvim, çevrimdışı rapor, dışa aktarım.
    - Sektör firma sayıları, etiket partisi sayıları, izin e-posta/departman/onaylayan alanları, itiraz e-postası ve doküman oluşturan alanları etkileniyordu.
- **Çözüm:** `nit(sütun)` yardımcısı her zaman `"tablo"."sütun"` yazar. Uygulanan dosyalar:
  - `rol-api.ts`, `takvim.ts`, `company-detail.ts`, `devices.ts`, `dokuman-api.ts`, `label-stock.ts`
  - `offline/api.ts`, `leaves.ts`, `appeals.ts`, `report-scope.ts`
  - `admin/offers/[id]/page.tsx`, `admin/bugunum/page.tsx`, `admin/sectors/page.tsx`
  - `admin/reports/export/route.ts`, `offline-report/actions.ts`

### Sayfa mantığı
- `src/lib/route-planner.ts`: Rotaya yalnız `not_started` iş emirleri giriyor. Orijinalde kısmen tamamlanan IE.26.00001 için `warnings: []` dönüyor; bizde fazladan "1 iş emri konumsuz" uyarısı çıkıyordu.
- `src/lib/analytics.ts`
  - Muayene süresi = bitiş − başlangıç; bitiş yoksa ürünün muayene süresi kullanılıyor. Orijinal: 120 + 120 + 60 + 90 → "4 ölçüm · 98 dk".
  - "En Çok Yapılan Hizmetler" eşit sayıda iken son raporu daha yeni olan önce geliyor (orijinal: Yangın, sonra Topraklama).

### Örnek veri (`scripts/seed-orijinal-ornek.ts`)
- **Bildirimler:** 08–12.12.2026 arasında her gün 09:02'de oluşan iki hatırlatma, toplam 10 okunmamış kayıt. Aynı saniyedeki iki kaydın sırası orijinal listeyle aynı.
- **İSG Katip sözleşmesi:** 28383269 numaralı sözleşme.
  - Firma ünvanı, personel adı, tarihler ve ekipman (Tesisat 50) orijinaldeki gibi.
  - Kişisel kimlik numaraları (TC, SGK sicil) **kopyalanmadı**; aynı uzunlukta `0…0` kullanıldı. Eş genişlikli yazı tipinde yerleşim aynı.
- **Yol planlayıcı:** Yöneticinin kayıtlı konumu eklendi (İhsaniye, Afyonkarahisar; orijinal boot verisi).

## Sonuç (ölçüm: orijinal / bizim öğe sayısı, fark)

| Sayfa | Sonuç |
|---|---|
| Kabuk (sol menü + üst çubuk) | 99/99 (yalnız e-posta) |
| Gösterge Paneli | 338/338 |
| Bildirimler | 146/146 |
| Tüm Raporlar | 308/308 |
| Tüm Personeller | 55/55 (yalnız e-posta) |
| Yeni Personel | 157/157 |
| Takvim | 450/450 |
| İzinler | 35/35 |
| Cihazlar | 81/81 |
| Araçlar | 60/60 |
| İSG Katip / detay | 130/130, 98/98 (yalnız maskelenen kimlik no.) |
| Rapor İtirazları | 57/57 |
| Yol Planlayıcı | 38/38 |
| Departmanlar | 111/111 |
| Ürün & Hizmetler | 118/118 |
| Dokümantasyonlar | 39/39 |
| Yetki İşlemleri | 91/91 |
| Analiz | 546/546 (yalnız "Oluşturulma" saati) |
| Teklif Şablonları | 45/45 |
| Rapor Taslakları | 48/48 |
| Sistem Ayarları | 76/76 (firma adresi: örnek değer, bilerek) |

`tsc --noEmit` (`.next/types` hariç) ve `eslint src/lib src/app --quiet` temiz.

## Alternatifler ve kararlar
- **Firma bilgileri:** Sistem ayarlarındaki ünvan, adres, telefon ve e-posta repoya yazılmadı; örnek değerler duruyor. Kişisel ve iletişim verisi tohum dosyasına girmesin diye.
- **İSG kimlik numaraları:** Aynı gerekçeyle maskelendi.
- **Niteliksiz sütun hatası:** Her sorguyu ayrı ayrı join'e çevirmek yerine tek bir yardımcı seçildi. Etkisi yalnız alt sorgu metnini değiştiriyor.

## Riskler / geri alma
- **CSS:** space-y kurallarının katman dışına çıkması unlayered kurallara karşı davranışı değiştirir. Ölçülen bütün sayfalar yeniden doğrulandı (Gösterge Paneli, Raporlar, Takvim vb. eşit). Geri almak için `globals.css` içindeki "katmansız" bloğu yeniden `@layer utilities { … }` içine almak yeter.
- **Sorgu düzeltmeleri:** Sonuçları doğru yönde değiştirir. Önceden yanlışlıkla görünen kayıtlar artık görünmeyebilir; örneğin başkasına atanmış iş emrinin raporları "benim raporlarım"da çıkmaz.
- **Tohum verisi:** Betik idempotent; tekrar çalıştırmak aynı durumu üretir.
