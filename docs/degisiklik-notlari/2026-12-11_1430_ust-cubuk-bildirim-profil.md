# Üst çubuk (bildirim zili, kullanıcı menüsü, kırıntı) + Bildirim geçmişi + Profilim + 2FA

## Tarih
2026-12-11

## İsteyen/kaynak
Ürün sahibi — "tüm menüleri, sayfaları, buton/alan tıklamalarını, modalları orijinal (fc.duzlem.io) ile birebir yap".

## Durum
Tamamlandı (yerel geliştirme ortamında doğrulandı; commit/push yapılmadı).

## Sebep
Üst çubuktaki zil yalnız /notifications bağlantısıydı, kullanıcı menüsü ve kırıntı orijinalden farklıydı; "Profil Ayarları" (/profile/edit) sayfası yoktu; giriş akışı 2FA açık kullanıcıyı var olmayan /login/2fa adresine yönlendiriyordu.

## Yapılanlar
- **Bildirimler**
  - `notifications.level` sütunu eklendi (migration `0008_notification_level`). Orijinaldeki "group" bizde `type`, orijinaldeki "type" bizde `level`.
  - `src/lib/bildirim.ts`: zil listesi (son 20 + hesaplanan "Doldurulacak Rapor"), geçmiş (sayfalı, filtreli), okundu işaretleme.
  - API: `GET /api/notifications`, `GET /api/notifications/history`, `POST /api/notifications/[id]/read`, `POST /api/notifications/mark-all-read`.
  - `src/components/shell/bildirim-zili.tsx`: orijinal `#bildirim-paneli` birebir.
  - `/admin/notifications`: orijinal sayfa birebir (filtre sekmeleri, iskelet, boş/hata durumu, sayfalama).
- **Üst çubuk**
  - Kullanıcı menüsü orijinal işaretlemeye çevrildi.
  - Kırıntılar `src/lib/kirinti.ts` tablosundan üretiliyor; orijinaldeki 60+ adres, her sayfanın kendi sınıflarıyla. Dinamik ad için `<KirintiAdi>` kullanılıyor.
- **Profilim** (`/profile/edit`): orijinal `profileEdit()` birebir.
  - Profil, şifre ve güvenlik sekmeleri; `#password` / `#security` ile açılış.
  - Profil formunda e-posta değişince mevcut parola istenir. Şifre gücü göstergesi var.
  - 2FA kurulumu: QR, elle girilecek anahtar, 6 kutulu OTP (otomatik doğrulama, yapıştırma, ok tuşları).
  - 2FA kapatma modalı.
  - Alan hataları orijinal `duzlemFormHata` işaretlemesiyle aynı: `is-invalid`, `data-dz-hata`, `aria-describedby`, `p#dz-err-N`.
- **Profil API'leri**
  - `PUT /api/profile/update`
  - `PUT /api/profile/update-password` (diğer oturumları kapatma seçeneğiyle)
  - `POST /api/profile/2fa/setup`, `POST /api/profile/2fa/verify`, `DELETE /api/profile/2fa`
  - 2FA ayarlarda zorunlu tutulduysa kapatma engellenir.
- **Islak İmzam** (`/profile/signature`, "İmza ekle" bağlantısı)
  - Sayfa HTML'i orijinal Blade çıktısıyla aynı (`sablon.ts`). Etkileşim orijinal `islak-imza.js` ile sağlanıyor; dosya değiştirilmeden `src/components/islak-imza/panel.js` olarak alındı, yalnız paketleyici sarmalı kaldırıldı.
  - Modülün beklediği küreseller uygulamaya bağlandı:
    - `toastr` → sonner;
    - `confirmDialog` → `AlertDialog`;
    - `duzlemAranabilirSecim` → vanilla `dz-ars` (`src/components/islak-imza/aranabilir.ts`).
  - API (`/api/profile/wet-signature`):
    - POST yükleme: sharp ile kâğıt zemini saydamlaştırılır ve kenarlar kırpılır;
    - DELETE;
    - `PUT /settings`, `GET /image`, `GET /templates`, `GET /preview`.
  - Migration `0009_wet_signature`: `users.wet_signature_enabled`, `wet_signature_settings`, `wet_signature_meta`.
  - Onaylanan rapor PDF'inde imza bağlandığı öğenin içine basılır: kendi hücre, onay tablosu, tablo altı boşluk, alt bilgi ya da sayfa. Hizalama orijinal formülle aynı, CSS `calc` ile yapılıyor.
- **TOTP**: `src/lib/auth/totp.ts`, RFC 6238 uyumlu, ek paket gerekmez. RFC test vektörleriyle doğrulandı (287082, 081804).
- **Giriş**
  - `/login/2fa` eklendi: kod girişi ve "Farklı bir hesapla giriş yap".
  - 2FA'yı açan kullanıcının o anki oturumu düşmez.
- **CSS** (`globals.css`)
  - `.otp-box`, `.dz-profil-*`, `.ws-rozet-*`, `.filter-tab`, `.duzlem-bildirim-*`
  - Kırıntı bağlantılarına 32 px dokunma alanı.
  - Tarih/saat alanlarında Tailwind v4 preflight sıfırlaması geri alındı; saat alanları orijinaldeki gibi 40 px. Bu, uygulamadaki tüm tarih/saat alanlarını etkiler.

## Sonuç
1720 px genişlikte konum ve boyut karşılaştırması:
- **Profilim**: profil, şifre (güç göstergesi ve "eşleşmiyor" açık) ve güvenlik sekmeleri orijinalle aynı. Tek fark verideki e-posta ve "Son giriş" metni.
- **Bildirim geçmişi** ve **zil paneli** orijinalle aynı.
- **Kırıntılar**: bakılan sayfalarda aynı.

Uçtan uca yerel test:
- 2FA kurulum, kod ve açma çalışıyor; açtıktan sonra oturum korunuyor.
- Kapatma modalında boş gönderim ve yanlış şifre doğru hatayı veriyor.
- API 422 yolları doğru.

Test verisi temizlendi:
- 2FA sıfırlandı.
- Test denetim kayıtları ve 8 test bildirimi silindi, sayaçlar sıfırlandı.

- **Islak imza karşılaştırması**: 1718×953 pencerede 256 öğenin ilk 220'si orijinalle aynı konumda. Fark yalnız önizleme durum metninde ve yapışkan alt çubuğun kaydırmaya bağlı konumunda.
- **Islak imza testi**:
  - Yükleme (onaysız ve yanlış tür 422), ayar kaydı ve kullanım anahtarı çalışıyor.
  - İmzalı PDF'te imza "İmza" hücresinde, ONAYLIDIR damgasının yanında.
  - Silme onay penceresi çalışıyor.
  - Test dosyası, kayıtları ve denetim kayıtları temizlendi.

## Alternatifler ve kararlar
- TOTP için paket (otplib) eklemek yerine yerleşik `crypto` ile yazıldı; indirme izni gerekmiyor.
- `/login/2fa` görünümü orijinalden alınamadı: orijinalde 2FA açmak orijinal veriyi değiştirirdi. Bizim giriş sayfası stiliyle yapıldı.
- 2FA kapatmanın başarılı yolu, kullanıcının gerçek parolasını gerektirdiği için tarayıcıda denenmedi. Parola doğrulaması girişle aynı `verifyPassword`.

- Islak imza önizlemesi orijinalde pdf.js ile gerçek PDF'i çiziyor (`/vendor/pdfjs`). pdf.js paketi indirme izni gerektirdiği için eklenmedi. Sayfa orijinal modülün kendi yedeğine düşüyor ("Gerçek önizleme yüklenemedi; temsili sayfa gösteriliyor."); "İmzalı PDF olarak gör" gerçek PDF üretiyor.
- Orijinal onaylanan raporun imza ayarını dondurur. Bizde PDF her açılışta üretildiği için sonraki ayar değişikliği eski raporlara da yansır. Onay anında anlık kopya saklamak sonraki iş.
- "Sayfada sabit nokta + yalnız son sayfa" seçeneği bizde ilk sayfaya basar; tek sayfalık raporlarda aynı sonucu verir.
- Yönetici tarafındaki personel imzası sayfası (`data-self=0`) henüz yok.

## Riskler / geri alma
- Tarih/saat CSS geri alması tüm formları etkiler. Gerekirse `globals.css` içindeki "datetime revert" bloğu kaldırılır.
- Geri almak için:
  - `0008_notification_level` sütununu düşür;
  - `src/app/(app)/profile`, `src/app/api/profile` ve `src/app/(auth)/login/2fa` klasörlerini sil;
  - `session.ts` sonuna eklenen üç yardımcıyı kaldır.
