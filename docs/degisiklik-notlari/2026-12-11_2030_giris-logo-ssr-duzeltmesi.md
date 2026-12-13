# Giriş sayfası (/auth/login), logo/simgeler birebir; Yetki İşlemleri SSR hatası

## Tarih
2026-12-11 20:30

## İsteyen/kaynak
Ürün sahibi: "izin veriyorum hepsini kopyala, devam et" (Alpine, Sortable, Quill/zengin metin, Leaflet, pdf.js ve logo kopyalama izni).

## Durum
- Giriş sayfası, logo ve simgeler tamamlandı.
- Şifremi Unuttum sayfası yapılmadı.

## Sebep
- Giriş ekranı, logo ve simgeler orijinalden farklıydı.
- Taramada `/admin/roles` sayfasının tam yüklemede 500 verdiği görüldü.

## Yapılanlar
- Orijinal statik dosyalar aynı yollarla `public/` altına kopyalandı:
  - logo: `duzlem_logo_450.png`, `logo.png`;
  - `favicon.ico`, `icons/*` ve `icons/splash/*`;
  - `manifest.json` (orijinalin aynısı);
  - giriş sayfasının `build/assets/*` dosyaları (guest css/js, Alpine, yazı tipleri);
  - çevrimdışı rapor dosyaları (`js/*`, `vendor/sortablejs`, zengin metin paketi).
- `src/components/shell/logo.tsx`: kenar çubuğu orijinal PNG logoyu kullanıyor (koyu temada beyaz).
- Giriş sayfası:
  - Yeni `/auth/login`: orijinal Blade çıktısı birebir sunuluyor (`src/lib/misafir/giris-sablon.ts`).
  - `POST /auth/login` ve `/api/auth/{me,logout,refresh}`, `/api/auth/2fa/{challenge,setup,setup/verify}` yazıldı (`src/lib/auth/giris-api.ts`); yanıt biçimleri orijinal betiğin okuduğu gibi.
  - 2FA için geçici oturum (`temp_token`) 10 dakikalık oturum kaydı olarak tutuluyor. Çerez yalnız kod doğrulanınca yazılıyor; 5 hatalı denemede kilitleniyor (429).
  - Başka siteden gelen POST'lar 419 ile reddediliyor.
- Yönlendirmeler:
  - Oturumsuz istek orijinaldeki gibi `/auth/login?reset=1&error=NO_TOKEN&redirect_url=…` adresine gidiyor.
  - Eski `/login` buraya yönleniyor; eski React giriş formu ve `/login/2fa` kaldırıldı (yedek: iş klasörü `tmp/giris-yedek`).
- `src/components/vanilla/izin-grup-adlari.js`: sunucuda `window` olmadığı için `/admin/roles*` tam yüklemede 500 veriyordu. Yalnız tarayıcıda çalışacak şekilde korundu.

## Sonuç
- Giriş sayfası ölçümü: 26 öğenin hepsi orijinalle aynı (konum, boyut, renk, metin).
- İşlev (curl):
  - boş form → 422 ve alan hataları;
  - yanlış şifre → 401 "E-posta veya şifre hatalı.";
  - doğru giriş → 200 "Giriş başarılı";
  - `/api/auth/me` → 200, çıkıştan sonra 401 NO_TOKEN.
- Taze girişle menüdeki 50 sayfa tam sunucu yüklemesiyle açıldı. Hepsi 200; rapor 1'in formu, rapor "beklemede" olduğu için detaya 307.
- Kayıt sayıları orijinalle aynı:

  | Kayıt | Sayı |
  |---|---|
  | Firma | 1 |
  | Kullanıcı (1 yönetici + 1 firma yetkilisi) | 2 |
  | Teklif | 1 |
  | İş emri | 1 |
  | Rapor | 5 |
  | Ürün | 3 |
  | Cihaz | 1 |
  | Araç | 0 |
  | Dokümantasyon | 0 |
  | Rapor taslağı | 1 |
  | Teklif taslağı | 1 |
  | Rol | 3 |

## Alternatifler ve kararlar
- İmzalı belirteç için uygulama sırrı yok; bu yüzden geçici belirteç veritabanındaki oturum tablosunda tutuldu.
- Doğrulanmamış metinler (orijinalde form gönderilmedi): boş alan mesajları, pasif hesap ve askıdaki abonelik mesajları.

## Riskler / geri alma
- `/login` artık sayfa değil, yönlendirme. Eski formu geri almak için yedekten `src/app/(auth)/login` geri konur ve `proxy.ts` yönlendirmesi eski haline çevrilir.
