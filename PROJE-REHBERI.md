# DÜZLEM — Proje Rehberi (tanıtım + kurulum)

> Bu belge projeyi ilk kez açan kişi ve **Cursor / yapay zekâ asistanı** için yazıldı.
> Kurulumun kısa hâli: [KURULUM.md](KURULUM.md). Değişikliklerin gerekçeleri: [docs/degisiklik-notlari/](docs/degisiklik-notlari/).

---

## 1. Proje nedir?

**DÜZLEM**, periyodik kontrol ve muayene kuruluşları için bir yönetim sistemidir. Örneğin topraklama, kaldırma ekipmanı, basınçlı kap ve elektrik tesisatı muayenesi yapan mühendislik firmaları kullanır. İşin tamamını tek yerde yürütür:

```
Teklif → İş emri → Saha muayenesi (rapor doldurma) → Muayeneci / onaylayıcı onayı → PDF rapor
       → Müşteriye e-posta → QR kodla herkese açık doğrulama → Sonraki muayene hatırlatması
```

Bu depo, canlıdaki DÜZLEM'in (**fc.duzlem.io** paneli ve **duzlem.io** tanıtım sitesi) **PostgreSQL + Next.js ile birebir yeniden yazımıdır.**
- "Birebir" adreslerin, menülerin, ekranların, modal pencerelerin, alanların, renklerin ve akışların orijinalle aynı olması demektir.
- Her ekran orijinaliyle karşılaştırılarak ölçüldü: görünür öğeler ve konumları, HTML satırları.
- Orijinal sunucunun kaynak kodu elimizde yoktu. Davranışlar canlı sistemden gözlemlenerek kuruldu.

| Adres | Ne açılır |
|---|---|
| `http://localhost:3000/` | duzlem.io tanıtım sitesinin yerel aynası (ön yüz) |
| `http://localhost:3000/login` | Panel girişi |
| `http://localhost:3000/admin/...` | Yönetim paneli (fc.duzlem.io karşılığı) |
| `http://localhost:3000/r/{token}` | Raporun herkese açık doğrulama sayfası (QR'ın açtığı sayfa) |
| `http://localhost:3000/offline-report` | Çevrimdışı (internetsiz) rapor doldurma uygulaması |

---

## 2. Teknoloji

| Katman | Seçim |
|---|---|
| Uygulama | **Next.js 16.5** (App Router, `src/`), **React 19.3**, TypeScript |
| Stil | Tailwind CSS 4 + orijinalin CSS'i (`src/app/globals.css`, `public/build/assets/*.css`) |
| Veritabanı | **PostgreSQL** (15+; 17 ile geliştirildi) |
| ORM / göç | Drizzle ORM + drizzle-kit (`src/db/schema/`, `drizzle/`) |
| Doğrulama | Zod 4 |
| Kimlik | Kendi oturum sistemi: veritabanında hash'li token, httpOnly `sid` çerezi, bcrypt, TOTP 2FA |
| PDF | Rapor, teklif ve iş emri PDF'leri aynı HTML'den **headless Google Chrome** ile basılır (`src/lib/pdf.ts`) |
| E-posta | nodemailer. SMTP tanımlı değilse `storage/outbox.log` dosyasına yazılır |
| Diğer | exceljs (Excel içe/dışa aktarma), qrcode, sanitize-html, sonner (bildirim) |

> ⚠️ **Next.js 16 önemli farklar içerir.** Eski Next.js bilgisiyle kod yazmayın; önce `node_modules/next/dist/docs/` altındaki ilgili rehberi okuyun (bkz. `AGENTS.md`). Örnekler:
> - Middleware'in adı bu sürümde **`src/proxy.ts`**.
> - Route handler'larda `params` bir **Promise**'tir: `ctx: { params: Promise<{ id: string }> }`.

---

## 3. Mimari

### 3.1 Çok kiracılılık
- Her iş tablosunda `tenant_id` var; bütün sorgular oturumdaki kullanıcının kiracısıyla filtrelenir.
- Kiracı alt alan adından çözülür (`src/lib/tenant.ts`): `fc.alanadi.com` → `fc`.
- Yerelde alt alan adı olmadığından `.env.local` içindeki `DEFAULT_TENANT=demo` kullanılır.

### 3.2 Yetki
- İzin kataloğu `src/lib/auth/permission-catalog.ts` dosyasında: 242 izin, `grup.işlem` biçiminde (ör. `reports.create`, `reports.revise`).
- Roller: Sistem Yöneticisi, Personel, Firma Yetkilisi. Kullanıcıya ayrıca tek tek izin verilebilir ya da alınabilir.
- Sayfalarda `requirePerm(...)`, API uçlarında `apiUser(...)` (`src/lib/api-auth.ts`) kullanılır.
- `src/proxy.ts` yalnız oturum çerezi var mı diye bakar. Asıl yetki kontrolü sunucuda yapılır.

### 3.3 Ekranların iki türü
Birebirlik için ekranlar iki farklı yolla yazıldı. Bir dosyaya dokunmadan önce hangi türde olduğuna bakın.

1. **React ekranları:** `src/app/(app)/admin/**/page.tsx` ve yanındaki bileşenler. Orijinal Blade çıktısı React/JSX'e çevrildi; sınıf adları orijinalle aynı.
2. **"Vanilla" ekranlar:** orijinal HTML ve JavaScript neredeyse olduğu gibi taşındı.
   - `src/components/<modul>/sablon.ts`: orijinal HTML gövdesi, `__X__` yer tutucularıyla.
   - `src/components/<modul>/betik.js`: orijinal satır içi betikler, bir fonksiyona sarılmış.
   - `public/js/**`, `public/build/assets/**`: orijinalden **aynen** alınan dosyalar. Örnek: rapor doldurma ekranı `public/js/pages/reports-form.js` (175 KB).
   - Bu dosyalar `useTekKur` / `<VanillaKureseller/>` ile kurulur. Bu ikisi toastr, onay pencereleri gibi orijinal global yardımcıları sağlar.

> **Kural:** `public/js` ve `public/build/assets` altındaki orijinal dosyalar **düzenlenmez**. Davranış değişecekse sarmalayıcı bileşende ya da API tarafında yapılır.

### 3.4 Rapor yaşam döngüsü
| Durum (`status`) | Anlamı |
|---|---|
| `pending` | Başlatılmadı |
| `filling` | Dolduruluyor (taslak kaydı, otomatik kayıt) |
| `inspector_pending` | Muayeneci onayı bekliyor |
| `approver_pending` | Onaylayıcı onayı bekliyor |
| `completed` | Tamamlandı → PDF, e-posta, `/r/{token}` doğrulama |
| `rejected` | Reddedildi (yeniden doldurulur) |

- **Sonuç** değerleri: `suitable` (Uygun), `conditional` (Şartlı uygun), `unsuitable` (Uygun değil).
- **Numaralar:** teklif `D.YY.NNNNN`, iş emri `IE.YY.NNNNN`, rapor `M.YY.NNNNN` (`src/lib/numbering.ts`).
- **Taslak verisi:** rapor taslakları orijinal veri modeliyle tutulur (`report_data {blocks, config}`; cevap anahtarları `b0_s1_q2` gibi). Köprü fonksiyonları `src/lib/report-template/orijinal.ts` ve `src/lib/offline/bicim.ts` içinde.
- **Yer tutucular:** rapor metinlerindeki `%work_order_reports.start_time%` gibi yer tutucular gösterim ve PDF anında çözülür (`src/lib/report-yer-tutucu.ts`).

---

## 4. Modüller (panel menüsü)

| Menü | Adres |
|---|---|
| Gösterge Paneli / Bugünüm | `/dashboard`, `/admin/bugunum` |
| Teklifler | `/admin/offers` |
| İş Emirleri (Tüm / Benim / Yeni) | `/admin/work-orders`, `/my`, `/create` |
| Raporlar (Tüm / Benim / Onay Bekleyenler) | `/admin/reports`, `/my`, `/my-pending`; doldurma `/admin/reports/{id}/form` |
| Offline Rapor | `/offline-report` |
| Karekod Stoğu (Stoklarım / Baskılarım) | `/admin/label-stock`, `/batches` |
| Saha Görev Formu | `/admin/field-surveys/create` |
| Firmalar, Sektör, Firma Yetkilileri | `/admin/companies`, `/admin/sectors`, `/admin/companies-users` |
| Personeller | `/admin/users` |
| Takvim, İzinler & Tatil | `/admin/takvim`, `/admin/leaves` |
| Cihazlar, Araçlar | `/admin/devices`, `/admin/vehicles` |
| İSG Katip | `/admin/isg-katip` |
| Rapor İtirazları | `/admin/report-appeals` |
| Yol Planlayıcı | `/admin/route-planner` |
| Departmanlar, Ürün & Hizmetler, Dokümantasyonlar | `/admin/departments`, `/admin/products`, `/admin/documentations` |
| Yetki İşlemleri | `/admin/roles` |
| Analiz | `/admin/analytics` |
| Teklif / Rapor Taslakları | `/admin/offer-templates`, `/admin/report-templates` |
| Sistem Ayarları | `/admin/settings` |
| Yardım, Profil | `/help`, `/profile` |

**Firma yetkilisi (portal) ekranları** — firma kullanıcısıyla girişte veya "Portala Giriş Yap" ile:

| Menü | Adres |
|---|---|
| Gösterge Paneli (firma) | `/dashboard` (veri: `/api/my-dashboard`) |
| Tekliflerim | `/admin/my-offers`, detay `/admin/my-offers/{id}` (onay/ret: `POST /api/my-offers/{id}/approve` veya `/reject`) |
| Firmama Ait Raporlar | `/admin/my-reports`, detay `/admin/my-reports/{id}` (itiraz: `POST /api/my-reports/{id}/appeal`) |
| Vade Takvimi | `/admin/my-reports/vade` |
| Firmama Ait İş Emirleri | `/admin/my-work-orders`, detay `/admin/my-work-orders/{id}` |
| Firma Bilgilerim | `/admin/my-company` |

Bu ekranlar orijinal Blade gövdeleri ve betikleriyle çalışır (`src/components/portal/sablonlar.ts`, ortak çalıştırıcı `src/components/portal/sayfa.tsx`); veri `src/lib/portal/` altındadır ve her sorgu yetkilinin kendi firmasıyla sınırlıdır.

Toplam yaklaşık 130 sayfa ve 145 API ucu (`src/app/api/**/route.ts`) var.

---

## 5. Klasör yapısı

```
src/
  proxy.ts                  Oturum çerezi kontrolü + tanıtım sitesi yönlendirmesi
  app/
    (auth)/login            Giriş
    (app)/admin/...         Panel ekranları
    api/...                 Panelin ve orijinal betiklerin çağırdığı API uçları
    r/[token]/              Herkese açık rapor doğrulama sayfası + PDF indirme
    offline-report/         Çevrimdışı rapor uygulaması (tek sayfa)
    front-sayfa/[...yol]/   Tanıtım sitesi aynası (+ /dogrula canlandırması)
  lib/                      İş kuralları, sorgular, PDF/e-posta/Excel, kimlik (lib/auth)
  components/               Ekran bileşenleri; vanilla modüllerde sablon.ts + betik.js
  db/schema/                Drizzle tabloları
  db/veri/                  Sabit veriler (yardım makaleleri vb.)
drizzle/                    SQL göçleri (0000–0012)
public/js, public/build/    Orijinalden alınan betikler, CSS, paketler (DÜZENLENMEZ)
front-ayna/sayfalar/        duzlem.io sayfalarının indirilmiş HTML'leri
scripts/                    Tohum (seed) betikleri, ayna indirici
demo-veri/                  Demo veritabanı yedeği (duzlem-demo.dump)
storage/                    Yüklenen dosyalar ve üretilen PDF'ler
docs/                       Mimari, modül envanteri, değişiklik notları
```

---

## 6. Kurulum

### 6.1 Gerekenler

| Araç | Sürüm | Neden |
|---|---|---|
| Node.js | **20.19+** (20 ve 22 LTS uygun) | Next.js 16 |
| PostgreSQL | 15+ (`psql`, `createdb`, `pg_restore` komutlarıyla) | Veritabanı |
| Google Chrome (veya Chromium) | güncel | **PDF üretimi.** Chrome yoksa PDF indirme/oluşturma hata verir, geri kalan her şey çalışır. |

**macOS:**
```bash
brew install node@20 postgresql@17
brew services start postgresql@17
# Chrome: https://www.google.com/chrome/ (veya: brew install --cask google-chrome)
```

**Ubuntu/Debian:**
```bash
sudo apt install postgresql postgresql-contrib
# Node 20: https://nodejs.org (nvm önerilir) · Chrome/Chromium: google-chrome veya chromium paketleri
sudo -u postgres createuser -s $USER      # kendi kullanıcınıza veritabanı yetkisi
```

**Windows:** WSL2 (Ubuntu) içinde Ubuntu adımlarını izleyin. Chrome yolunu `.env.local` dosyasında `PDF_CHROME_PATH` ile verin.

### 6.2 Ayar dosyası

```bash
cp .env.example .env.local
```

| Değişken | Zorunlu | Değer |
|---|---|---|
| `DATABASE_URL` | ✅ | `postgres://KULLANICI@localhost:5432/kontrolix_dev`. KULLANICI = `whoami` çıktısı. Şifreli bağlantıda `postgres://kullanici:sifre@localhost:5432/kontrolix_dev`. |
| `APP_ROOT_DOMAIN` | ✅ | `localhost` |
| `DEFAULT_TENANT` | ✅ | `demo` (demo verisindeki kiracı) |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | yalnız 6.4 yolu | Sıfırdan kurulumda oluşacak yönetici |
| `SMTP_URL`, `MAIL_FROM` | hayır | Boşsa e-postalar `storage/outbox.log` dosyasına yazılır |
| `AUTH_SECRET` | hayır (üretimde ✅) | Uzun rastgele değer |
| `PDF_CHROME_PATH` | Chrome standart yerde değilse | Ör. `/usr/bin/chromium` |
| `STORAGE_DIR` | hayır | Dosya klasörü (varsayılan `./storage`) |
| `FRONT_ANALYTICS` | hayır | `1` → tanıtım sitesinde Google etiketleri açılır |

### 6.3 Yol A — Demo verileriyle kurulum (önerilen)

`demo-veri/duzlem-demo.dump`, geliştirmede kullanılan veritabanının tam kopyasıdır:
- Örnek firma, iş emri ve farklı durumlarda 5 rapor.
- Rapor taslağı, cihaz, 2 teklif, işlem geçmişi.
- 242 izin, 3 rol, 251 yardım makalesi.

Ekli dosyalar `storage/1/` klasöründe gelir.

```bash
createdb kontrolix_dev
pg_restore --no-owner --no-acl -d kontrolix_dev demo-veri/duzlem-demo.dump
npm install
npm run dev
```

**Giriş:** http://localhost:3000/login

| Hesap | E-posta | Şifre |
|---|---|---|
| Sistem Yöneticisi | `admin@demo.test` | `Demo-Duzlem-2026` |
| Örnek Yetkili (firma) | `ornek-yetkili@ornek.invalid` | `Demo-Duzlem-2026` |

> Demo şifresini ilk girişten sonra **Profil** sayfasından değiştirin. Yedekteki bütün kişi, firma ve adres bilgileri örnektir.

### 6.4 Yol B — Sıfırdan kurulum (boş veritabanı + tohum betikleri)

```bash
createdb kontrolix_dev
npm install
npm run db:migrate                         # tablolar
npm run db:seed                            # kiracı, roller, izinler, SEED_ADMIN_* yöneticisi
npx tsx scripts/sync-permissions.ts        # izin adları/grupları
npm run db:seed:yardim                     # yardım makaleleri
npx tsx scripts/seed-demo-templates.ts     # örnek rapor taslakları
npx tsx scripts/seed-orijinal-ornek.ts     # örnek firma, iş emri, raporlar, cihaz
npm run dev
```
Giriş: `.env.local` dosyasındaki `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`.

> Her iki yol da 12.12.2026'da boş veritabanında denendi; sonuçta kayıt sayıları aynı çıktı.

### 6.5 Kurulumu doğrulama (kontrol listesi)

Aşağıdakilerin hepsi çalışıyorsa kurulum tamamdır:

- [ ] `http://localhost:3000/` → duzlem.io tanıtım sitesi açılıyor
- [ ] `/login` ile giriş yapılıyor, `/dashboard` açılıyor
- [ ] `/admin/reports` → 5 rapor listeleniyor (M.26.00001–5)
- [ ] `/admin/reports/5` → onaylı raporun PDF önizlemesi görünüyor (**Chrome gerekir**)
- [ ] `/admin/reports/4/form` → rapor formu açılıyor; tarih alanında takvim çıkıyor; "Taslak Kaydet" başarılı oluyor
- [ ] Rapor 5 detayındaki "Genel Görüntüleme" bağlantısı (`/r/...`) → doğrulama sayfası, "PDF Görüntüle" çalışıyor
- [ ] `/offline-report` açılıyor
- [ ] `npm run typecheck` → hata yok (bkz. 9. bölüm)

### 6.6 Üretim derlemesi

```bash
npm run build
npm run start            # varsayılan port 3000
```
Üretimde ayrıca:
- `AUTH_SECRET` verin.
- Gerçek `SMTP_URL` tanımlayın.
- Alan adını `APP_ROOT_DOMAIN` ile verin; kiracılar alt alan adından çözülür.
- `storage/` klasörünü kalıcı diske koyun.

---

## 7. Günlük komutlar

| Komut | İş |
|---|---|
| `npm run dev` | Geliştirme sunucusu (http://localhost:3000) |
| `npm run typecheck` | TypeScript denetimi |
| `npm run lint` | ESLint |
| `npm run db:generate` | `src/db/schema` değişince yeni göç üretir → `drizzle/` |
| `npm run db:migrate` | Göçleri uygular |
| `npx tsx scripts/seed-orijinal-ornek.ts` | Örnek verileri sıfırlar. ⚠️ Kiracının iş verilerini siler. |
| `pg_restore --clean --if-exists --no-owner --no-acl -d kontrolix_dev demo-veri/duzlem-demo.dump` | Demo veritabanına geri döner |
| `python3 -I scripts/front-ayna.py` | Tanıtım sitesi aynasını duzlem.io'dan yeniden indirir |

---

## 8. Cursor / yapay zekâ ile çalışırken kurallar

1. **Birebirlik esastır.** Bir ekranı "daha iyi" yapmak için orijinalden farklılaştırmayın: adres, metin, sınıf, renk ve akış aynı kalmalı. Hata düzeltmeleri bunun dışında.
2. **Next.js 16:** kod yazmadan önce `node_modules/next/dist/docs/` altındaki ilgili rehberi okuyun (`AGENTS.md`).
3. **Orijinal dosyalara dokunmayın:** `public/js/**`, `public/build/assets/**`, `front-ayna/sayfalar/**`, `src/components/**/sablon.ts`.
4. **Gizli bilgiler** (`.env.local`, şifreler, token'lar) asla commit'lenmez. Dosyaları tek tek ekleyin; `git add .` kullanmayın.
5. **Her anlamlı değişiklik** için `docs/degisiklik-notlari/YYYY-AA-GG_SSDD_konu.md` notu yazılır. Şablon: Sebep, Yapılanlar, Sonuç, Alternatifler, Riskler / geri alma.
6. **Commit mesajları Türkçe:** `<tür>(<alan>): başlık`, ardından Neden / Ne değişti / Etki ve test bölümleri. `<tür>` şunlardan biri: ozellik, duzeltme, iyilestirme, yeniden-duzenleme, dokuman, ayar.
7. Bu projenin bir **GitHub deposu yok** (zip ile dağıtıldı). Depo açılırsa push ve PR işlemleri sahibinin onayıyla yapılır.

---

## 9. Bilinen eksikler ve notlar

| Konu | Durum |
|---|---|
| Excel canlı hesap | Rapor formunda Excel'e bağlı hücreler canlı hesaplanmaz ("Manuel" görünür); PDF'teki hesap çalışır. Excel modeli derleyicisi yok (`/api/reports/{id}/excel-model` → `{model:null}`). |
| `/demo` formu | "Beni arayın" gönderiminin sonuç ekranı yok. Orijinale gönderim gerçek talep oluşturacağı için ölçülmedi. |
| Firma portalı | Ekranlar tamam (bkz. bölüm 4, "Firma yetkilisi (portal) ekranları"). Fark: orijinal portal oturumunu sekme başına `?portal=…` ile tutar; burada çerezle tutulur, aynı tarayıcıdaki tüm sekmeleri etkiler. Ayrı denemek için `http://demo.localhost:3000` gibi başka bir yerel adres kullanın (çerezler ayrıdır). |
| Portal itiraz / teklif onay düğmeleri | Orijinal örnekte yalnız "uygun" rapor ve "onaylanmış" teklif vardı; "İtiraz Et" düğmesi, "İtirazlarım" listesi ve "Teklifi Onayla/Reddet" düğmeleri orijinal stil ve betiklerle tahmini yerleşimle yapıldı. |
| `npm run typecheck` | Hata çıkmamalı. Yalnız `.next/types/validator.ts` içinde "Cannot find module …/page.js" türü hatalar görürseniz bunlar silinmiş eski sayfaların `.next` kalıntısıdır: `.next` klasörünü silip `npm run dev` ile yeniden başlatın. |
| Ölçüm etiketleri | Tanıtım sitesinde Google Ads / Tag Manager ve Cloudflare etiketleri yerelde çıkarılır (`FRONT_ANALYTICS=1` ile açılır). |

---

## 10. Sorun giderme

| Belirti | Çözüm |
|---|---|
| `database "kontrolix_dev" does not exist` | `createdb kontrolix_dev` |
| `role "…" does not exist` | `DATABASE_URL` içindeki kullanıcı adını `whoami` ile değiştirin; Linux'ta `sudo -u postgres createuser -s $USER` |
| `ECONNREFUSED 127.0.0.1:5432` | PostgreSQL çalışmıyor: `brew services start postgresql@17` / `sudo service postgresql start` |
| `pg_restore` "already exists" hataları | Veritabanı boş değil: `dropdb kontrolix_dev && createdb kontrolix_dev` sonra tekrar yükleyin |
| Giriş olmuyor | Yol A'da demo şifresini, Yol B'de `.env.local` içindeki `SEED_ADMIN_*` değerlerini kullanın. Adres `localhost:3000` olmalı (kiracı `DEFAULT_TENANT` ile çözülür). |
| PDF oluşmuyor / "spawn … ENOENT" | Chrome yok ya da yolu farklı: Chrome'u kurun veya `PDF_CHROME_PATH` verin |
| Ana sayfa "Ön yüz aynası bulunamadı" | `front-ayna/sayfalar/` eksik → `python3 -I scripts/front-ayna.py` |
| Port 3000 dolu | `npm run dev -- -p 3001` |
| Sayfa stilleri bozuk / eski | `.next` klasörünü silip `npm run dev` ile yeniden başlatın |
| Rapor formu "boş" geliyor | Tarayıcı konsoluna bakın; `public/js/pages/reports-form.js` yükleniyor olmalı (200). Uygulama içinden forma tekrar girince sayfa bilerek bir kez tam yenilenir. |

---

## 11. Daha fazla bilgi

- `docs/mimari-ve-yol-haritasi.md`: mimari kararlar.
- `docs/analiz/2026-12-10_duzlem-modul-envanteri.md`: orijinal modül envanteri.
- `docs/degisiklik-notlari/`: 40'a yakın not; her değişikliğin neden ve nasıl yapıldığı.
- `KURULUM.md`: kurulumun kısa hâli.
