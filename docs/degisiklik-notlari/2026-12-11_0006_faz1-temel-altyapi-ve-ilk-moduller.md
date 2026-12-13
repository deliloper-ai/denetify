# Faz 1: Temel altyapı ve ilk CRUD modülleri

- **Tarih:** 2026-12-11 00:06
- **İsteyen / kaynak:** Kullanıcı: "bunu birebir mantıkta birebir tüm özellik tüm herşeyini yapmanı istiyorum postsql kullanırsın ona göre tasarım kullanırısn ve yaparsın"
- **Durum:** Tamamlandı (Faz 1)

## Sebep
İncelenen periyodik kontrol platformunun (bkz. `docs/analiz/2026-12-10_duzlem-modul-envanteri.md`) tüm mantığını
PostgreSQL üzerinde, kendi tasarımımızla yeniden kurmak. Faz 1'in hedefi, sonraki modüllerin üzerine oturacağı
temeli (şema, çok kiracılılık, kimlik, yetki, arayüz kabuğu) ve müşteri/tanım modüllerini hazırlamak.

## Yapılanlar
- **Proje:** Next.js 16 + React 19 + Tailwind 4 iskeleti kök dizine alındı. `package.json` adı `kontrolix` yapıldı, db/typecheck betikleri eklendi.
- **Veritabanı:** `src/db/schema/` altında 63 tablo (`core`, `crm`, `catalog`, `sales-ops`, `resources`, `misc`), ilk göç `drizzle/0000_init.sql`, `drizzle.config.ts`.
- **Seed:** `scripts/seed.ts` şunları oluşturur: 241 izin, 3 sistem rolü, 5 departman, 10 sektör, 14 izin türü ve demo kiracısının ilk yöneticisi.
- **Kimlik ve yetki:**
  - `src/lib/auth/session.ts`: DB oturumu, `requireUser`, `requirePerm`, rol + bireysel izin hesabı.
  - `src/lib/auth/password.ts`: şifre kuralları ve bcrypt.
  - `src/lib/auth/permission-catalog.ts`: izin kataloğu.
  - `src/lib/auth/permission-actions.ts`: rol ve kullanıcı izin kaydı.
  - `src/lib/auth/impersonation.ts`: portal taklidi.
- **Altyapı:**
  - `src/proxy.ts`: iyimser oturum kontrolü.
  - `src/lib/tenant.ts`: alt alan adından kiracı çözümü.
  - `src/lib/audit.ts`: denetim izi ve fark hesabı.
  - `src/lib/numbering.ts`: D/IE/M.YY.NNNNN numaralandırması.
  - `src/lib/zod.ts`: TR para biçimi, TCKN, tarih yardımcıları.
  - `src/lib/validators.ts`, `src/lib/users.ts`.
- **Arayüz:**
  - `src/app/globals.css`: tasarım belirteçleri ve koyu tema.
  - `src/components/shell/*`: daraltılabilir yan menü, üst çubuk, Ctrl+K komut paleti, tema düğmesi, bildirim rozeti, taklit bandı.
  - `src/components/ui/*`: form alanları, tablo, sayfalama, sekmeler, filtreler, iki adımlı silme.
  - `src/components/history.tsx`: geçmiş sekmesi.
- **Modüller (`src/app/(app)/`):**
  - `dashboard`: personel ve firma yetkilisi için ayrı görünüm.
  - `departments`, `sectors` (satır içi düzenleme), `products`.
  - `companies`: şube yönetimi, yetkililer, geçmiş.
  - `company-users`: bireysel izinler, portala giriş.
  - `users`: departman, hassas bilgi, paket limiti, bireysel izinler.
  - `roles`: izin matrisi, rol kopyalama.
  - Henüz yazılmamış modüller için `[...slug]` yer tutucusu.
- **Dokümanlar:** `docs/mimari-ve-yol-haritasi.md`, `README.md`, `.env.example`. `.gitignore` içine `!.env.example` istisnası eklendi.

## Sonuç
Yönetici paneline giriş yapılabiliyor. Menü yetkiye göre süzülüyor. Departman, sektör, hizmet, firma, şube, firma yetkilisi,
personel ve rol kayıtları oluşturulup düzenlenebiliyor, her değişiklik denetim izine düşüyor.

**Test:** `tsc --noEmit` ve `eslint` temiz. Tarayıcıda (yerel geliştirme sunucusu) şu akışlar denendi:
- giriş;
- departman doğrulama hatası ve kayıt;
- firma: hatalı vergi no ile değerlerin korunduğu ve kaydın oluştuğu;
- şube ekleme;
- yetkili ekleme;
- portala giriş: firma paneli yalnız kendi verisini gösteriyor, yetkisiz sayfada 403 geliyor, yönetici oturumuna dönüş çalışıyor;
- rol listesi sayıları;
- izin matrisi;
- geçmiş sekmesi.

## Alternatifler ve kararlar
- **cacheComponents kapalı:** ekranlar kullanıcıya özel olduğu için statik kabuk kazancı düşük, karmaşıklığı yüksek.
- **Hazır kimlik kütüphanesi yerine kendi oturum sistemi:** çok kiracılı e-posta benzersizliği, portal taklidi ve rol + bireysel izin modelini doğrudan yönetmek için.
- **Formlarda `onSubmit` + `startTransition`:** React 19'un form eylemi sonrası otomatik sıfırlaması, hata durumunda girilen değerleri siliyordu.
- **İlçe alanı şimdilik serbest metin:** 81 il seçimli. Tam ilçe listesi sonraki fazda eklenecek.
- **Ayrı sayfa formları:** işlev aynı kalmak kaydıyla, kayıt formları modal yerine ayrı sayfa. Basit tanımlar (sektör, şube) satır içi.

## Riskler / geri alma
- Bildirimler, ayarlar ve diğer "yakında" işaretli menüler henüz yer tutucu.
- Şifremi unuttum, 2FA ve e-posta gönderimi henüz yok. Şifresiz oluşturulan yetkili giriş yapamaz.
- Yerel geliştirme veritabanında test kayıtları var (örnek firma, şube, yetkili); üretim verisi değildir.
- **Geri alma:** veritabanını `dropdb kontrolix_dev` ile kaldırıp göç ve seed'i yeniden çalıştırmak yeterli. Kodda bu faz ilk sürüm olduğundan geri alınacak önceki durum yok.
