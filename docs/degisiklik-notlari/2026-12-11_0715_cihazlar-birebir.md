# Cihazlar modülü: orijinalle birebir

## Tarih
2026-12-11 07:15

## İsteyen / kaynak
Kullanıcı (ürün sahibi): "tüm sayfalar, formlar, modallar, PDF'ler orijinalle birebir aynı olacak".

## Durum
Tamamlandı. Yerelde test edildi, test verisi temizlendi.

## Sebep
Cihazlar menüsünün sayfaları eski ve sadeleştirilmiş tasarımdaydı. Adresler, kayıt akışları ve API'ler orijinalden farklıydı.

## Yapılanlar
- **Yeni lib ve API'ler**
  - `src/lib/devices.ts` ve `src/lib/api-auth.ts` eklendi.
  - Orijinal API yolları eklendi:
    - `/api/devices`, `/api/devices/{id}`
    - `/api/devices/fleet/dashboard`, `/api/devices/fleet/import`
    - `/api/device-maintenance-records` (+ `{id}`, `{id}/certificate`)
    - `/api/departments`, `/api/departments/users`
- **Sayfalar** (orijinal markup'ın React karşılığı, sekme başlıkları orijinalle aynı):
  - liste (`list.tsx`);
  - yeni / düzenle / farklı kaydet (`form.tsx`, `[id]/save-as`);
  - detay;
  - İşlem Geçmişi (`[id]/maintenance`);
  - Yeni İşlem Kaydı ve kayıt düzenleme (`[id]/maintenance/create`, `[id]/maintenance/[rid]/edit`);
  - QR yazdırma (`[id]/qr-print`): orijinal simple-qrcode SVG ölçüleriyle (208px, EC=M);
  - Olay Takip (`fleet`) ve CSV içe aktarma modalı;
  - menüsüz QR okutma sayfası `/devices/scan/{token}`.
- **Kaldırılanlar** (eski dosyalar):
  - `actions.ts`, `status.ts`, `[id]/event-form.tsx`, `fleet/import-form.tsx`;
  - `admin/devices/scan/[token]`;
  - `devices/scan/[token]/route.ts` (yönlendirme).
- **Ortak CSS** (`globals.css`):
  - dz-* form sistemi `@layer components` içine alındı, çünkü katmansız olunca `hidden` sınıfını eziyordu;
  - `.dz-page-title .material-icons` kuralı katmansız bırakıldı (orijinalde yardımcı sınıflar onu ezmiyor);
  - Tailwind v3'teki `::-webkit-file-upload-button { appearance: button; font: inherit }` kuralı eklendi. Bu kural sitedeki bütün dosya kutularının yüksekliğini orijinalle eşitliyor.
- **`DateInput` (flatpickr)**: yalnızca `id` verildiğinde de gizli input üretilir, orijinalde olduğu gibi. Cihaz formundaki son tarih alanları ve İşlem Geçmişi filtrelerinde kullanılıyor.
- **Yerel veri**: cihaz 1'e orijinaldeki üretici/model değerleri ("aa"/"aa") yazıldı.

## Sonuç
Aşağıdaki sayfalar ve durumlar orijinalle tarayıcıda ölçülerek karşılaştırıldı ve kutu ölçüleri birebir aynı çıktı:
- liste ve satır menüsü;
- Yeni Cihaz, ayrıca etkileşimleri: periyot aç/kapa, departman arama listesi ve rozet, kriter bölümü, Bölüm Ekle;
- Düzenle, Kopyala, Detay;
- İşlem Geçmişi;
- periyotsuz cihazda Yeni İşlem Kaydı;
- QR Yazdırma;
- Olay Takip ve CSV modalı;
- QR okutma sayfası.

API uçtan uca test edildi:
- 422 mesajları;
- oluştur ve güncelle;
- işlem kaydı ve sonraki vade hesabı;
- sertifika PDF'i ve filo PDF'i;
- CSV içe aktarma.

## Alternatifler ve kararlar
- **Tahmini kısımlar.** Orijinale veri eklemek yasak olduğu için bazı bölümler orijinalde görülemedi ve tahminle kuruldu:
  - işlem kaydı formunun gövdesi (periyotlu cihaz gerekiyor). Script davranışı birebir; markup script id'lerinden ve dz-* sisteminden kuruldu;
  - QR okutma sayfasındaki periyot kartları;
  - kayıt düzenleme sayfasının sekme başlığı ("Yeni Kayıt" varsayıldı);
  - sertifika ve filo PDF tasarımı.
- **QR okutma sayfası.** Orijinalin oturum isteyip istemediği bilinmiyor; güvenli taraf seçildi ve sayfa oturum gerektiriyor.

## Riskler / geri alma
- `::-webkit-file-upload-button` kuralı bütün dosya kutularını etkiler. Sorun çıkarsa `globals.css` içindeki tek satır silinir.
- Eski sayfalara geri dönmek gerekirse önceki dosyalar yedekten alınmalı; proje git deposu değil.
