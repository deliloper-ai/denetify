# Tanıtım sitesi iç sayfaları

## Sebep
Tanıtım sitesi tek sayfaydı; özellikler, iş akışı, fiyat ve iletişim için ayrı sayfalar istendi. Denetify bir Evoris Software kuruluşu olarak tanıtılacak.

## Yapılanlar
- Tanıtım sayfaları `src/app/(tanitim)/` grubuna alındı; ortak üst menü (dar ekranda JS'siz açılır menü), alt bilgi ve stiller `layout.tsx` + `tanitim.module.css`.
- **/ozellikler:** 5 grupta 22 modül; yapışkan içindekiler. Metinler paneldeki gerçek özelliklerden yazıldı.
- **/nasil-calisir:** 6 adımlı akış (kim yapar, ne olur, sonuç), rapor durumları, karekod doğrulama ekranı örneği.
- **/fiyatlandirma:** fiyat bilgisi olmadığından rakamsız; teklif için gereken bilgiler ve paneldeki modüller.
- **/iletisim:** demo formu → `POST /auth/demo-talebi`. Zod doğrulaması, mevcut captcha (tek kullanımlık), bot tuzağı alanı, HTML kaçışlı e-posta. İletişim bilgileri `src/lib/tanitim-bilgi.ts`'ten; boş alanlar görünmez.
- Alt bilgi: "Denetify bir Evoris Software kuruluşudur."
- `proxy.ts`: yeni yollar oturumsuz açılır (`TANITIM`).
- Ana sayfadaki hatırlatma cümlesi düzeltildi (bildirim panelde; müşteri vade takvimini portalda görür).

## Sonuç
Build, typecheck ve ESLint temiz. Form ucu denendi: boş form alan hataları, bot tuzağı, doğru kodla başarı, aynı kodla ikinci gönderimin reddi, e-postada HTML kaçışı. Sayfalar masaüstünde ve 500 px genişlikte Chrome'da kontrol edildi.

## Alternatifler ve kararlar
- Form `/auth` altında: captcha çerezi `Path=/auth` ile yazılıyor.
- Kullanılmış captcha listesi süreç belleğinde (tek sunucu kopyası için yeterli).
- `ILETISIM.eposta` boşken talepler yalnız `storage/outbox.log`'a yazılır; SMTP tanımlıyken alıcı boşsa gönderim hata verir.

## Riskler / geri alma
- İletişim bilgileri ve fiyatlar henüz girilmedi.
- Form kişisel veri topluyor; KVKK aydınlatma metni sayfası eklenmeli.
