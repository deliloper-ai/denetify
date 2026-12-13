# /admin yapısı, Dokümantasyon, Teklif Taslakları, Teklifler, İş Emirleri

- **Tarih:** 2026-12-11 00:22
- **İsteyen / kaynak:** Kullanıcı: "o ilk ana sayfası sayfaları admini tüm herşeyi tüm çalışma prensibi tüm herşeyi ile birebir aynı olmalı" ve "diğer hiçbir menüler çalışmıyor; ürünün sahibiyim, kodlar sunucuda, burada yeniden yaptırıyorum"
- **Durum:** Kısmen (modüller sırayla ekleniyor)

## Sebep
Ürün sahibi, DÜZLEM'in adres yapısı, menüsü ve çalışma prensibiyle birebir aynı bir yeniden yazım istiyor. Menüdeki boş modüllerin doldurulması gerekiyordu.

## Yapılanlar
- **Adres yapısı:** Panel modülleri `src/app/(app)/admin/*` altına taşındı. Firma yetkilileri `/admin/companies-users` oldu. Tüm iç linkler güncellendi.
- **Menü ve marka:**
  - `src/lib/nav.ts` DÜZLEM menü sırasına göre yeniden yazıldı: Gösterge Paneli, Bugünüm, Teklifler, İş Emirleri, Raporlar, Karekod Stoğu, Saha Görev Formu, Firmalar, Personeller, Takvim, İzinler, Cihazlar, Araçlar, İSG-KATİP, Rapor İtirazları, Yol Planlayıcı, Departmanlar, Ürün & Hizmetler, Dokümantasyonlar, Taslaklar, Analiz, Ayarlar.
  - Marka adı `src/lib/brand.ts` dosyasında tanımlandı (DÜZLEM).
- **Ortak altyapı:**
  - `src/lib/storage.ts`: dosya yükleme. `src/app/files/[id]/route.ts`: yetkili indirme.
  - `src/lib/mail.ts`: SMTP; tanımlı değilse `storage/outbox.log` dosyasına yazar.
  - `src/lib/html.ts`: HTML temizleme ve değişken doldurma.
  - `src/components/ui/rich-text.tsx`: zengin metin editörü (değişken ekleme, tablo, HTML modu).
  - Listelere 10/25/50/100 kayıt seçimi (`per-page.tsx`) ve tarih aralığı filtresi (`date-range.tsx`) eklendi.
  - `localDate()`: UTC kaynaklı bir gün kayma hatası düzeltildi.
  - `auditOnce()`: müşteri etkileşimlerinde tekrar sayımı önler.
- **Dokümantasyonlar** (`/admin/documentations`): liste, tip filtresi, dosya yükleme, PDF önizleme, bağlı hizmetler, işlem geçmişi.
- **Teklif Taslakları** (`/admin/offer-templates`):
  - Ön yazı, şartlar, e-posta, imza, müşteri yanıtı ve ek belgeler.
  - Kopyalama ve "yalnız kendi taslağını düzenleme" kuralı (`manage_all`).
  - Seed'e varsayılan taslak eklendi.
- **Teklifler** (`/admin/offers`):
  - D.YY.NNNNN numarası; kalemler (hizmet × adet + ek nokta).
  - İskonto %/₺, yol bedeli, oran bazında KDV (`src/lib/offer-calc.ts`).
  - Fiyatları Güncelle, sürükle-bırak sıralama.
  - Düzenle / Kopyala (farklı kaydet), Taslağa Al.
  - Yazdırılabilir belge (`/print/offers/[id]`).
  - Mail Gönder: takip kodu, açılma pikseli `/t/{kod}.gif`, ek belgeler.
  - Müşteri onay/ret sayfası `/o/{token}`; hazırlayana bildirim gider.
  - Etkileşim sayaçları ve gönderimler.
  - Hızlı İş Emri.
- **İş Emirleri** (`/admin/work-orders`):
  - IE.YY.NNNNN numarası; şubeye göre otomatik muayene adresi ve harita bağlantısı.
  - Görevli personel ve İSG-KATİP sözleşme no; Tekliften Aktar.
  - Kalem × adet = rapor (M.YY.NNNNN). Tek personel varsa rapor ona atanır, yoksa havuza düşer.
  - Düzenlemede rapor eşitleme: başlamış raporlar korunur.
  - İlerleme %; gerekçeli iptal; farklı kaydet.
  - Atanan personele bildirim gider.

## Sonuç
Teklif → e-posta → müşteri onayı → hızlı iş emri → raporların açılması akışı uçtan uca çalışıyor. Tarayıcıda denendi:
- teklif oluşturma; toplamlar 3.000 − %10 + %20 KDV = 3.240 olarak doğru;
- e-posta çıktısı;
- açılma, tıklama ve görüntülenme sayaçları;
- müşteri onayı;
- hızlı iş emri ile IE.26.00001 ve 2 raporun açılması;
- iş emri düzenleme sayfası.

`tsc` ve `eslint` temiz.

## Alternatifler ve kararlar
- **PDF:** Şimdilik tarayıcının "PDF olarak kaydet" özelliğini kullanan yazdırma sayfası var. Sunucuda PDF üretimi (headless Chromium) rapor fazında eklenecek.
- **E-posta:** Yerelde gerçek gönderim yok, `outbox.log` dosyasına yazılıyor. `SMTP_URL` tanımlanınca gerçek gönderim yapılır.
- **Saat dilimi:** Datetime girişleri sunucu saat diliminde yorumlanır. Üretimde `TZ=Europe/Istanbul` olmalı.

## Riskler / geri alma
- Eski kök adresler (`/companies` vb.) artık yer tutucu sayfasına düşüyor. Panel adresleri `/admin/*`.
- **Geri alma:** bu nottaki dosyalar kaldırılıp `src/lib/nav.ts` eski haline getirilir. Veritabanı şeması değişmedi.
