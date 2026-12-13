# Teklif detay sayfası (/admin/offers/{id}) orijinalle birebir

- **Tarih:** 2026-12-12 12:44
- **İsteyen / kaynak:** Kullanıcı: "tamam devam et hızlı bitir kanka" (menü menü birebir yeniden yazım, iş emri detayından sonra sıradaki ekran)
- **Durum:** Tamamlandı

## Sebep
Teklif detayı React bileşenleriyle yaklaşık olarak kurulmuştu; görünür öğe sayısı orijinalde 95, bizde 90 idi. Sekmeler (iş emirleri, muayeneler, dosyalar)
orijinaldeki gibi API'den sayfalanarak gelmiyordu; hızlı iş emri penceresi ve dosya yükleme penceresi yoktu.

## Yapılanlar
- `src/components/teklif-detay/sablon.ts`: orijinal Blade gövdesi (fc.duzlem.io ham HTML, iki teklif — onaylı ve taslak — karşılaştırılarak
  dinamik kısımlar `__X__` yer tutucusu yapıldı). Gerçek kişisel veriler (Cloudflare e-posta kodları, IP adresleri) şablona girmedi.
- `src/components/teklif-detay/betik.js`: orijinal `gonderimler.js`, `pdf-yoklayici.js`, `offers-quick-work-order.js`, `offer-show.js` birebir;
  DOMContentLoaded dinleyicileri kuyruğa alındı, `breadcrumb-offer-number` yoksa hata vermesin diye korundu, Alpine `offerTabs` window'a bağlandı.
- `src/components/teklif-detay/sunucu.ts`: başlık durumu rozeti, duruma bağlı düğme (İş Emrini Aç / Mail Gönder / İş Emri Aç), Firma-Şube-Yetkili
  kartı ve İşlem Geçmişi zaman çizelgesi orijinal işaretlemeyle sunucuda üretilir.
- `src/components/teklif-detay/detay.tsx`: gövde Alpine'den önce tanımlanan işlevlerle yerleştirilir; mail penceresi için jQuery/select2 yerine
  mevcut aynı görünümlü `SendEmailModal` kullanılır (`openSendEmailModal` → `offer-send` olayı).
- `src/app/(app)/admin/offers/[id]/page.tsx`: yeniden yazıldı (orijinal `initialOffer` biçimi).
- `src/app/(app)/admin/offers/send-email-modal.tsx`: isteğe bağlı `onSent` (detayda orijinal gibi sayfa yenilenir).
- `src/components/history.tsx`: olay eşlemeleri dışa açıldı (yeniden kullanım için).
- Yeni uç noktalar (orijinal yanıt biçimleri, orijinalden salt-okunur GET/önizleme ile ölçüldü):
  - `GET /admin/offers/{id}/gonderimler`
  - `GET /api/offers/{id}/pdf/status`, `POST /api/offers/{id}/pdf/regenerate` (PDF istekte üretildiği için her zaman "ready")
  - `GET /api/offers/{id}/work-orders`, `GET /api/offers/{id}/reports` (DataTables)
  - `GET|POST /api/files`, `DELETE /api/files/{id}`, `GET /api/files/{id}/download?mod=adres` (`src/lib/dosya-api.ts`)
  - `GET /api/work-orders/from-offer/{id}/ozet`, `POST /api/work-orders/from-offer/{id}`
  - `GET /api/work-orders/helpers/suggest-personnel`, `POST .../match-contract`, `POST .../preview-coverage` (`src/lib/hizli-is-emri.ts`)
  - Ortak yardımcı: `src/lib/teklif-api.ts`

## Sonuç
- Görünür öğe ölçümü: orijinal 95 / bizde 95. Kalan farklar pencere yüksekliği (PDF alanı `100vh-300px`) ve örnek gönderim e-postası (veri).
- Sekme içerik öğe sayıları: İş Emirleri 55/55, Geçmiş 173/173, Muayeneler 124/123 (yerelde M.26.00001 atanmış; orijinalde atanmamış — veri farkı).
- Taslak teklifte "Mail Gönder" düğmesi ve pencere (öneri alıcılarla) açılıyor; hızlı iş emri penceresi özet, personel ve öneriyi yüklüyor.
- Dosya yükle → listele → indirme adresi → sil akışı yerelde denendi (201/200); deneme kaydı, geçmiş satırları ve dosya sonra temizlendi.
- `tsc` temiz (yalnız önceden var olan `.next/types` hatası), eslint hatasız.

## Alternatifler ve kararlar
- jQuery + select2 eklemek yerine mevcut React mail penceresi kullanıldı (yeni paket izni gerekmesin, görünüm zaten birebir).
- Onaylı ama iş emri olmayan teklifin başlık düğmesi orijinalde gözlemlenemedi (örnek veride yok); liste sayfasındaki `hizliIsEmri` davranışıyla
  "İş Emri Aç" düğmesi konuldu. Orijinalde bu durum oluşunca işaretleme karşılaştırılmalı.
- `suggest-personnel` departman eşleşmesine, `match-contract` firma+personel için devam eden İSG Katip sözleşmesine göre çalışır.

## Riskler / geri alma
- Eski React detay sayfası bu notla değişti; geri almak için `page.tsx` önceki sürümüne dönülüp `src/components/teklif-detay/` kaldırılabilir.
- `send-dialog.tsx` daha önce de kullanılmıyordu; dokunulmadı.
