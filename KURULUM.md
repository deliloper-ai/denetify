# DÜZLEM — Kurulum Rehberi

Bu paket DÜZLEM'in PostgreSQL üzerinde yeniden yazılmış hâlidir:
- `http://localhost:3000/` adresinde duzlem.io tanıtım sitesinin yerel aynası açılır.
- `http://localhost:3000/admin` adresinde yönetim paneli (fc.duzlem.io'nun birebir karşılığı) açılır.

## 1. Gerekenler

| Araç | Sürüm | Kontrol |
|---|---|---|
| Node.js | 20.19 veya üstü | `node -v` |
| npm | Node ile gelir | `npm -v` |
| PostgreSQL | 15 veya üstü (17 ile denendi) | `psql --version` |

macOS'ta (Homebrew ile):
```bash
brew install node@20 postgresql@17
brew services start postgresql@17
```

## 2A. Hızlı kurulum — demo verileriyle (önerilen)

Paketteki `demo-veri/duzlem-demo.dump` dosyası, geliştirme sırasında kullanılan veritabanının tam kopyasıdır. İçeriği:
- Kiracı, firma, iş emri ve 5 rapor (taslak, dolduruluyor, onaylı vb.)
- Rapor taslağı, cihaz ve 2 teklif
- 242 yetki, 3 rol, 251 yardım makalesi, işlem geçmişi

Yüklenen dosyalar (firma logosu, ekler) `storage/1/` klasöründe gelir.

Zip'i açtığınız klasörde:

```bash
cp .env.example .env.local        # DATABASE_URL satırını kendi kullanıcı adınızla düzeltin (aşağıdaki tabloya bakın)
createdb kontrolix_dev
pg_restore --no-owner --no-acl -d kontrolix_dev demo-veri/duzlem-demo.dump
npm install
npm run dev
```

Panel girişi: http://localhost:3000/login

| Hesap | E-posta | Şifre |
|---|---|---|
| Sistem Yöneticisi | `admin@demo.test` | `Demo-Duzlem-2026` |
| Örnek Yetkili (firma kullanıcısı) | `ornek-yetkili@ornek.invalid` | `Demo-Duzlem-2026` |

> Bu demo şifresini ilk girişten sonra **Profil → Şifre** bölümünden değiştirin.
> Yedekte oturum kaydı ve 2FA sırrı yoktur. Firma, kişi ve adres bilgilerinin tamamı örnektir.
> 12.12.2026'da boş bir veritabanına yüklenerek denendi: kayıt sayıları kaynakla aynı, şifre doğrulandı.

Bu yolla kurulumdan sonra `npm run db:migrate` çalıştırmanız gerekmez; çalıştırırsanız da zararı olmaz.

## 2B. Sıfırdan kurulum (boş veritabanı + tohum betikleri)

Zip'i açtığınız klasörde:

```bash
# 1) Ayar dosyası
cp .env.example .env.local
```

`.env.local` dosyasını açıp doldurun:

| Değişken | Ne yazılır |
|---|---|
| `DATABASE_URL` | `postgres://KULLANICI_ADINIZ@localhost:5432/kontrolix_dev` (macOS'ta kullanıcı adı genelde `whoami` çıktısıdır) |
| `APP_ROOT_DOMAIN` | `localhost` (değiştirmeyin) |
| `DEFAULT_TENANT` | `demo` (değiştirmeyin) |
| `SEED_ADMIN_EMAIL` | Panele gireceğiniz e-posta, ör. `admin@demo.test` |
| `SEED_ADMIN_PASSWORD` | Panele gireceğiniz şifre (kendiniz belirleyin) |
| `SMTP_URL`, `MAIL_FROM` | Boş bırakılabilir. Boşsa giden e-postalar gönderilmez, `storage/outbox.log` dosyasına yazılır. |

```bash
# 2) Veritabanı ve paketler
createdb kontrolix_dev
npm install

# 3) Tabloları oluştur
npm run db:migrate

# 4) Başlangıç verileri (bu sırayla)
npm run db:seed                          # kiracı, roller, 242 yetki, yönetici hesabı
npx tsx scripts/sync-permissions.ts      # yetki adlarını/gruplarını eşitler
npm run db:seed:yardim                   # 251 yardım makalesi
npx tsx scripts/seed-demo-templates.ts   # örnek rapor taslakları
npx tsx scripts/seed-orijinal-ornek.ts   # fc.duzlem.io'daki örnek veriler (firma, iş emri, 5 rapor, cihaz…)

# 5) Çalıştır
npm run dev
```

Tarayıcıda açın:
- Tanıtım sitesi: http://localhost:3000/
- Panel: http://localhost:3000/login → `.env.local` dosyasındaki `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` ile giriş yapın.

> Bu adımlar 12.12.2026'da boş bir veritabanında sırasıyla denendi. Sonuçta ana geliştirme veritabanıyla aynı kayıt sayıları elde edildi: 1 kiracı, 2 kullanıcı, 1 firma, 1 iş emri, 5 rapor, 1 cihaz, 242 yetki, 3 rol, 251 yardım makalesi.

## 3. Sonraki çalıştırmalar

```bash
npm run dev
```

## 4. Üretim derlemesi (isteğe bağlı)

```bash
npm run build
npm run start        # http://localhost:3000
```

## 5. Faydalı komutlar

| Komut | İş |
|---|---|
| `npm run typecheck` | TypeScript denetimi |
| `npm run lint` | ESLint |
| `npm run db:generate` | `src/db/schema` değişince yeni göç (migration) üretir |
| `npx tsx scripts/seed-orijinal-ornek.ts` | Örnek verileri sıfırlar. **Kiracının iş verilerini siler**; yönetici hesabı korunur. |
| `python3 -I scripts/front-ayna.py` | Tanıtım sitesi aynasını duzlem.io'dan yeniden indirir (`front-ayna/sayfalar/`) |

## 6. Klasör yapısı

| Klasör | İçerik |
|---|---|
| `src/app/(app)/admin/…` | Panel ekranları (adresler orijinalle aynı) |
| `src/app/api/…` | Panelin kullandığı API uçları |
| `src/lib/…` | İş kuralları, veritabanı erişimi, PDF üretimi |
| `src/components/…` | Ekran bileşenleri; orijinal Blade/JS'ten taşınanlar `sablon.ts` / `betik.js` dosyalarında |
| `src/db/` | Drizzle şeması ve sabit veriler |
| `drizzle/` | Veritabanı göçleri |
| `public/js`, `public/build/assets` | Orijinalden alınan betikler ve paketler |
| `front-ayna/` | duzlem.io tanıtım sitesinin indirilmiş sayfaları |
| `scripts/` | Tohum (seed) ve ayna betikleri |
| `demo-veri/` | Demo veritabanı yedeği (`pg_restore` ile yüklenir) |
| `docs/degisiklik-notlari/` | Her değişikliğin nedeni ve ayrıntısı |
| `storage/` | Yüklenen dosyalar ve üretilen PDF'ler (demo dosyaları `storage/1/` içinde gelir) |

## 7. Bilinen eksikler

- **Excel canlı hesap:** rapor formunda Excel'e bağlı hücreler canlı hesaplanmaz ("Manuel" görünür). PDF'teki hesap çalışır.
- **`/demo`:** tanıtım sitesindeki "Beni arayın" formunun gönderim sonrası ekranı yok. Orijinale gönderim gerçek bir talep oluşturacağı için ölçülmedi.
- **Firma portalı oturumu:** "Portala Giriş Yap" orijinalde yalnız açılan sekmeyi etkiler (`?portal=…`); burada çerezle tutulduğu için aynı tarayıcıdaki tüm sekmeler firma yetkilisine geçer. "Kendi Hesabıma Dön" ile geri dönülür. İki hesabı yan yana denemek için ikinciyi `http://demo.localhost:3000` adresinden açın.
- **Analiz kodları:** tanıtım sitesinde Google Ads / Tag Manager kodları yerelde kapalıdır. Açmak için `.env.local` dosyasına `FRONT_ANALYTICS=1` ekleyin.

## 8. Sorun giderme

| Belirti | Çözüm |
|---|---|
| `database "kontrolix_dev" does not exist` | `createdb kontrolix_dev` |
| `role "…" does not exist` | `DATABASE_URL` içindeki kullanıcı adını `whoami` çıktısıyla değiştirin |
| `ECONNREFUSED 5432` | PostgreSQL çalışmıyor: `brew services start postgresql@17` |
| Giriş yapılamıyor | Önce `npm run db:seed` çalışmış mı bakın; e-posta/şifre `.env.local` ile aynı olmalı |
| Port 3000 dolu | `npm run dev -- -p 3001` |
| Ana sayfa "Ön yüz aynası bulunamadı" | `front-ayna/sayfalar/` eksik: `python3 -I scripts/front-ayna.py` |

## 9. Güvenlik notu

Paket şunları **içermez**:
- `.env.local` (veritabanı adresi ve şifreler)
- `.yedek-db/` (geliştirici makinesindeki eski veritabanı yedekleri)
- `storage/outbox.log` (giden e-posta kayıtları)
- `node_modules/` ve `.next/`

Bunlar kurulumda yeniden oluşur.

`demo-veri/duzlem-demo.dump` yalnız örnek veri içerir:
- Oturum kayıtları silindi, 2FA kapatıldı.
- Hesap şifreleri yukarıdaki demo şifresine çevrildi.
- İşlem geçmişindeki IP adresleri yerel ya da belge örneği adreslerdir.
