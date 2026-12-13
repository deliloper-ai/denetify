# Ölçümlü birebir eşitleme (1): screens.css, Gösterge Paneli, Bugünüm, Teklifler, İş Emirleri

- **Tarih:** 2026-12-12 11:02
- **İsteyen / kaynak:** Kullanıcı: "Gösterge panelinden başla sistem ayarlarına kadar … tüm html css js renk input select modal … birebir aynı olmalı"
- **Durum:** Kısmen. Menü sırasıyla devam ediyor; bu not Gösterge Paneli → Yeni İş Emri aralığını kapsıyor.

## Sebep
Orijinal (fc.duzlem.io) ile yerel sürüm aynı genişlikte (1440px) açıldı. `main` içindeki her görünür öğe şu bilgilerle karşılaştırıldı: etiket, metin, konum, boyut, renk, zemin, yazı boyutu/kalınlığı, kenarlık ve köşe. Kalan piksel ve renk farkları giderildi.

## Yapılanlar
- `public/build/assets/screens-BYfhi0e6.css`: orijinal ekran CSS'i eklendi ve `src/app/layout.tsx` içinde genel olarak yükleniyor. Sıra: globals → screens → quill.
- `src/app/globals.css`:
  - `--border-tema` ve `--color-border` belirteçleri (#c0cad7; koyu temada #252f3c) eklendi.
  - `divide-surface-200` rengi ayarlandı.
  - Orijinal app.css'teki `--color-border-surface-100` belirteci (#c8d2de; koyu temada #334155) eklendi; `.border-surface-100` ve `.divide-surface-100` bu belirteci kullanıyor.
- Gösterge Paneli:
  - `dashboard/page.tsx`: bazı kart başlıklarının sağ metni ince (`ince`) yapıldı. Pencere öğesi kabına `mb-6` ve `[&>:last-child]:mb-0` verildi.
  - `customize.tsx`: "Özelleştirme modu aktif" çubuğu her zaman görünüyordu (hata). Artık yalnızca düzenleme modunda görünüyor.
- Bugünüm:
  - `bugunum/page.tsx`: başlıktaki `leading-tight` kaldırıldı; sayaç etiketlerine `sm:leading-5` eklendi.
  - `bugunum/offline-status.tsx`: "Cihazda hazır / Gönderilmeyi bekleyen / Son eşitleme" artık orijinal betik gibi `OfflineReportDB` IndexedDB'sinden okunuyor (`reports`, `pendingSync`, `meta.lastSync`). Veritabanı yoksa oluşturulmuyor. Hata metinleri ve `#bg-cd-hata` orijinalle aynı.
- Teklifler (`offers/page.tsx`):
  - Sayfa kabı `space-y-5 pb-10` yapıldı ve tablo sınıfsız bir `div` içine alındı.
  - Yetkili sütununa `min-w-[150px]` verildi (orijinal `.of-th-yetkili`).
- Liste sayfalayıcı (`ui/data-table.tsx`, `ui/dpager.tsx`): varsayılan listelerde alt çubuk `bg-surface-50 rounded-b-xl sm:px-6` (orijinal); iş emirleri görünümü değişmedi.
- İş Emirleri:
  - `work-orders/list.tsx`:
    - Kap `space-y-6` yapıldı ve tablo sarmalayıcısı eklendi.
    - Filtre satırındaki son hücreler orijinal sınıflarla eşitlendi.
    - Tarih rengi `text-gray-900` yapıldı.
    - Düzenle bağlantısının sınıfları eşitlendi.
  - `ui/row-menu.tsx`: `wo` görünümünde ⋮ düğmesi orijinal gibi (24px, `text-gray-600`).
  - `ui/dt-toolbar.tsx`: `wo` görünümünde "Göster" etiketi `flex items-center gap-3` kutusuna sarıldı.
- Yeni İş Emri:
  - `work-orders/create/page.tsx`: sayfa `space-y-6` kabına alındı.
  - `work-orders/form.tsx`: "Lütfen önce personel seçimi yapın." metni `#selected-personnel` dışına çıkarıldı ve `#no-personnel-text` kimliği verildi.
- Veri (`scripts/seed-orijinal-ornek.ts`): orijinaldeki güncel durum yansıtıldı.
  - D.26.00002 taslak teklifi eklendi.
  - D.26.00001 oluşturulma saati 15:08 yapıldı.
  - M.26.00002 yöneticiye atandı, durumu "Dolduruluyor", muayene tarihi 11.12.2026, "Doldurulmaya başlandı" kaydı 21:52 (şablon sürümü 3).
- `ui/vanilla/tek-kur.ts`: `useTekKur` geri çağrısı artık öğeyi parametre olarak alıyor (lint: `react-hooks/immutability`).

## Sonuç
Ölçülen öğe listeleri (orijinal / bizim):

| Sayfa | Orijinal | Bizim | Kalan fark |
|---|---|---|---|
| Gösterge Paneli | 338 | 338 | Yok |
| Bugünüm | 106 | 106 | Yalnız "Son eşitleme" değeri (cihaza özgü IndexedDB verisi) |
| Teklifler | 118 | 118 | Yok |
| Benim İş Emirlerim | 98 | 98 | Yok |
| Tüm İş Emirleri | 98 | 98 | Yok |
| Yeni İş Emri | 82 | 82 | Yalnız etiket: orijinal `<div>`, bizde `<form>` |

`tsc --noEmit` ve `eslint src --quiet` temiz.

## Alternatifler ve kararlar
- İş emri formunda `<form>` → `<div>` değiştirilmedi. Görsel etkisi yok, kaydetme işlevi forma bağlı.
- Gösterge Paneli kabı blok yapılmadı. Pencere öğesi sıralaması `order` ile çalıştığı için flex kaldı; son öğenin alt boşluğu kaba taşındı.
- "Sıradaki iş" seçme mantığı değiştirilmedi. Fark orijinal verideki güncel rapor durumundan geliyordu ve veri eşitlendi.

## Riskler / geri alma
- screens.css genel yüklendiği için orijinal sınıf adlarıyla çakışan yerel sınıflar etkilenebilir. Her sayfa ölçülerek ilerleniyor.
- Geri alma: ilgili dosyalardaki değişiklikler geri alınır. Veritabanı yedekleri:
  - `/private/tmp/claude-501/s/257146888478/scratchpad/yedek/oncesi-2026-12-12.dump`
  - `/private/tmp/claude-501/s/257146888478/scratchpad/yedek/oncesi.dump`
