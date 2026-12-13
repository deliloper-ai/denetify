# Rapor doldurma ekranı orijinal betikle (reports-form.js) birebir

- **Tarih:** 2026-12-12 14:50
- **İsteyen / kaynak:** Kullanıcı — "Şimdi formu tam taşı"; ardından "bana sormadan en doğru seçimleri yap ve devam et"
- **Durum:** Tamamlandı (iki bilinen eksik aşağıda)

## Sebep
`/admin/reports/{id}/form` sayfası orijinalden çok farklıydı:
- Bizde React ile yazılmış ayrı bir formdu.
- Onaylı raporda detay sayfasına yönlendiriyordu.

Orijinal ekran tek bir betikle (`reports-form.js`, 175 KB) çalışıyor; sayfa `window.__DZP` verisiyle kuruluyor.

## Yapılanlar
- **Orijinal dosyalar:**
  - `public/js/pages/reports-form.js` ve `public/js/onay-gerekli.js` orijinalden kopyalandı.
  - `excel-canli.js`, `photo-resize.js` ve `duzlem-qr-scanner.js` yerelde zaten aynıydı.
- **Sayfa ve bileşenler:**
  - `src/components/rapor-form/sablon.ts`: orijinal Blade gövdesi ve zengin metin izin listesi (`DZ_ZM_IZ`).
  - `src/components/rapor-form/etiket.js`: orijinal karekod etiketi satır içi betiği.
  - `src/components/rapor-form/form.tsx`: gövdeyi basar, `__DZP` verisini kurar, betikleri orijinal sırayla yükler ve `DOMContentLoaded` olayını betikler yüklenince tetikler. `Sortable` yerel paketten genel değişkene bağlanır.
    - Betiklerin `document`/`window` üzerine eklediği dinleyiciler sayfadan çıkınca kaldırılır.
    - Klasik betikler aynı belgede iki kez yüklenemediğinden, forma uygulama içinden tekrar girilince sayfa tam yenilenir.
  - `src/app/(app)/admin/reports/[id]/form/page.tsx`: yeniden yazıldı.
    - `__DZP` alanları: k1 rapor, k2 hazır cevaplar, k3/k4 cihaz ve doküman, k5–k10 dönüş adresleri ve kullanıcı, k11 karekodlar, k12 `reports.revise`.
    - Onaylı rapor artık yönlendirilmiyor; form açılıyor.
- **API (`src/lib/rapor-form-api.ts` ve rotaları):**
  - `GET /api/reports/{id}`
  - `PUT /api/reports/{id}/fill`:
    - Mevcut `saveReportForm` eylemine bağlı.
    - Sürüm çakışmasında 409 `version_conflict`.
    - Onaylı raporda gerekçe yoksa 422 `REVIZYON_GEREKCESI`; gerekçe varsa rapor yerinde revize edilir (revizyon no +1, onay ve e-imza sıfırlanır).
    - Diğer hata kodları: `required_fields_missing`, `report_before_inspection`.
  - `PATCH /api/reports/{id}/revise`
  - `POST /api/reports/{id}/capacity-preview`: mesai penceresi ve doluluk.
  - `GET /api/reports/{id}/excel-model`: model yok.
  - `GET /api/reports?mine=1&work_order_id=…`: "Tamamla ve Sıradaki" için.
  - `/api/reports/{id}/labels`: GET ve DELETE eklendi.
- **Ortak kod değişiklikleri:**
  - `src/lib/offline/api.ts`: yardımcılar dışa açıldı.
  - Onay durumu değerleri orijinale çekildi (`pending_approver` / `pending_inspector`); "Onaylandı" rozeti zümrüt rengi oldu.
  - `src/lib/devices.ts` (`ids`, `search`, `per_page`) ve `src/lib/dokuman-api.ts` (`ids`): formun cihaz ve doküman seçicisi için.
  - `/api/devices` ve `/api/documentations` artık rapor dolduran kullanıcılara da açık.
- **Yedek:** eski React formu `report-form.tsx`, scratchpad'deki `yedek/report-form.tsx` dosyasına taşındı.

## Sonuç
- Rapor 5'te aynı pencere boyunda görünür öğe sayısı orijinalde 590, bizde 591.
- Kalan farklar:
  - Alt sabit çubuğun konumu (pencere yüksekliği farklı).
  - Muayene tarihi kutusu (flatpickr yok).
  - Bir Excel canlı hesap hücresi (model yok).
- Konsolda hata yok.
- Rapor 4 üzerinde denenenler (yerel veritabanı):
  - Taslak kaydı 200 döndü, sürüm 1'den 2'ye çıktı; cevaplar gidiş-dönüşte korundu (önizlemede 34 değişmeyen, 0 taşınamayan).
  - Eski sürümle kayıt 409 döndü.
  - Kapasite önizlemesi `ok`.
- Rapor 5'e gerekçesiz kayıt 422 döndü; rapor onaylı kaldı.
- Orijinal form yalnız rapor 5 üzerinde, dokunmadan ölçüldü.

## Alternatifler ve kararlar
- React formu düzeltmek yerine orijinal betik taşındı; birebir davranış (otomatik kayıt, yerel yedek, kapasite, revizyon gerekçesi) yalnız bu yolla elde edilir.
- `flatpickr` eklenmedi; kopyalama izni verilen kitaplıklar arasında değil. Tarih alanları aynı biçimde (`gg.aa.yyyy SS:DD`) düz girişle çalışıyor.

## Riskler / geri alma
- Excel canlı hesap modeli üretilmiyor; Excel bağlı taslaklarda hesaplanan hücreler form ekranında boş veya "Manuel" görünür. PDF tarafındaki hesap değişmedi.
- Yerinde revizyon, mevcut "revize et → yeni RV raporu" akışından farklı; bu yol yalnız formdan gerekçeyle kaydedince çalışır.
- Geri alma: eski `report-form.tsx` yedekten geri konur ve `page.tsx` önceki hâline döndürülür; yeni API rotaları silinir.
