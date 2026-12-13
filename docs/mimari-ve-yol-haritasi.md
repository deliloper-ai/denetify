# Denetify — Mimari ve Yol Haritası

> Ürün adı **Denetify** (13.12.2026). Eski kod adı "Kontrolix" yalnız paket/veritabanı adlarında kalmış olabilir.
> Fonksiyonel referans: `docs/analiz/2026-12-10_duzlem-modul-envanteri.md`. Bu belgede akışlar ve
> özellikler birebir hedeflenir. Başka bir ürünün adı, logosu, pazarlama ve yardım metinleri kopyalanmaz.

## 1. Teknoloji

| Katman | Seçim | Not |
|---|---|---|
| Uygulama | Next.js 16 (App Router, `src/`), React 19, TypeScript | Middleware'in adı bu sürümde **proxy** (`src/proxy.ts`) |
| Stil | Tailwind CSS 4, kendi tasarım belirteçleri (`globals.css`) | Açık/koyu tema, `@utility` bileşen sınıfları |
| Veritabanı | PostgreSQL 17 | Yerel: `kontrolix_dev` |
| ORM / göç | Drizzle ORM + drizzle-kit | `src/db/schema/*`, `drizzle/` |
| Doğrulama | Zod 4 | `src/lib/zod.ts` form yardımcıları |
| Kimlik | Kendi oturum sistemi (DB'de hash'li token, httpOnly çerez), bcrypt | TOTP 2FA alanları hazır |
| İkon | lucide-react | |

**Render modeli:** `cacheComponents` kapalı. Panelin neredeyse her ekranı kiracıya ve kullanıcıya özel
ve istek anında oturum okuyor. Statik kabuk kazancı düşük, karmaşıklığı yüksek olduğu için klasik dinamik render seçildi.

## 2. Çok kiracılılık

- Her iş tablosunda `tenant_id` var; tüm sorgular `user.tenantId` ile filtrelenir.
- Kiracı alt alan adından çözülür (`src/lib/tenant.ts`): `fc.alanadi.com` → `fc`. Yerelde `DEFAULT_TENANT`.
- Paket limiti: `tenants.user_limit` (aktif personel sayısı). Abonelik durumu: active / grace / suspended / cancelled.

## 3. Yetki modeli

- **İzin kataloğu:** `src/lib/auth/permission-catalog.ts` (241 anahtar, `grup.işlem` biçiminde). Seed ile `permissions` tablosuna yazılır.
- **Roller:** kiracıya özel; kapsam `staff` (panel) veya `company` (müşteri portalı). Sistem rolleri: Sistem Yöneticisi, Personel (varsayılan), Firma Yetkilisi.
- **Kullanıcıya özel izin:** `user_permissions` → `grant` / `revoke`, isteğe bağlı bitiş tarihi. Etkin izin = rol + grant − revoke (süresi dolmamış).
- **Kontrol noktaları:** `requirePerm("x.y")` her sayfa ve her server action'da çağrılır. Proxy yalnız iyimser çerez kontrolü yapar.
- **Portal taklidi:** `companies_users.impersonate`. Yöneticinin oturumu `sid_admin` çerezinde saklanır, üstte uyarı bandı çıkar ve tek tıkla geri dönülür.

## 4. Denetim izi

`audit_logs`: aktör, varlık, eylem, önce/sonra farkı, IP, tarayıcı. Hassas alanlar (TC, diploma vb.) maskeli yazılır.
Detay sayfalarındaki "Geçmiş" sekmesi `src/components/history.tsx` ile çizilir.

## 5. Kod düzeni

```
src/
  proxy.ts                    iyimser oturum kontrolü
  db/schema/                  core, crm, catalog, sales-ops, resources, misc
  lib/auth/                   session, password, permission-catalog, permission-actions, impersonation
  lib/                        tenant, audit, numbering (D/IE/M.YY.NNNNN), zod, action, queries, nav, utils
  components/shell/           sidebar, topbar (app-frame), Ctrl+K komut paleti
  components/ui/              form, table, tabs, page-header, search-box, filter-select
  app/(auth)/login            giriş
  app/(app)/…                 modüller (her biri: page, new, [id], form.tsx, actions.ts)
scripts/seed.ts               izinler, roller, departman/sektör/izin türleri, ilk yönetici
```

**Modül kalıbı:** liste (URL tabanlı arama, filtre ve sayfalama) → `new` → `[id]` (sekmeli detay ve düzenleme).
Form = istemci bileşeni + `ActionForm` (hata durumunda değerleri korur). Yazma işlemleri server action ile yapılır ve
her biri `requirePerm`, kiracı kontrolü ve `audit` adımlarından geçer.

## 6. Yol haritası

| Faz | Kapsam | Durum |
|---|---|---|
| **1** | Şema (63 tablo), çok kiracı, oturum, RBAC + izin kataloğu, kabuk (menü, Ctrl+K, tema), Departman, Sektör, Ürün/Hizmet, Firma (+şube, yetkili, geçmiş), Firma Yetkilisi (+izin, portal taklidi), Personel (+departman, hassas bilgi, limit), Roller ve izin matrisi | **Tamamlandı** |
| 2 | Rapor taslağı tasarımcısı (bölüm → kategori → soru, 5 cevap tipi, sürümleme, PDF tasarım ayarları), Dokümantasyon, Teklif taslakları | Sırada |
| 3 | Teklif (kalemler, iskonto, KDV, PDF, e-posta, müşteri onay linki ve izleme) → İş emri (personel ve İSG-KATİP sözleşmesi, kalem × adet = rapor) | |
| 4 | Rapor doldurma, havuz, muayeneci/onaylayıcı akışı, revizyon (RV-n), QR doğrulama sayfası, karekod stoğu, PDF (Playwright) | |
| 5 | Müşteri portalı (teklif onay/ret, raporlar, itiraz, vade takvimi) | |
| 6 | Cihazlar (bakım/doğrulama/kalibrasyon, izlenebilirlik), Araçlar, İSG-KATİP içe aktarma | |
| 7 | Takvim (katmanlar, boyama, iCal), İzinler, Yol planlayıcı, Saha görev formu, Bildirimler, Analiz, Ayarlar (13 sekme), Kayıtlar, Yardım | |
| 8 | Çevrimdışı PWA + senkron, Excel hesaplama motoru, e-imza, 2FA, entegrasyonlar (muhasebe, araç takip) | |

## 7. Yerel çalıştırma

```bash
cp .env.example .env.local        # değerleri doldurun
createdb kontrolix_dev
npm run db:migrate && npm run db:seed
npm run dev                       # http://localhost:3000
```
