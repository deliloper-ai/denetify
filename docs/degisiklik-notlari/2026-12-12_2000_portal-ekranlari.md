# Firma yetkilisi (portal) ekranları

- **Tarih:** 2026-12-12 20:00
- **İsteyen / kaynak:** Kullanıcı: "portal ekranlarını da yap"; ardından "https://fc.duzlem.io/admin/my-reports/5?portal=… bu ekranlar yok bizde"; indirme onayı: "evet ya full olsun işte olum"
- **Durum:** Tamamlandı

## Sebep
Firma yetkilisi (müşteri) girişinde veya yöneticinin "Portala Giriş Yap" oturumunda görülen ekranlar yereldeki kopyada yoktu.
- Menüde orijinalde olmayan `/portal/*` adresleri vardı ve bunlar 404 veriyordu.
- Firma panosu orijinalden farklı, uydurma bir sayfaydı.

## Kaynak
Kullanıcının açtığı portal oturumuyla orijinal sayfalar yalnız okundu (GET). Hiçbir kayıt değiştirilmedi.
- Okunan sayfalar: `/dashboard`, `/admin/my-offers`, `/admin/my-offers/1`, `/admin/my-reports`, `/admin/my-reports/5`, `/admin/my-reports/vade`, `/admin/my-work-orders`, `/admin/my-work-orders/1`, `/admin/my-company`, `/admin/notifications`, `/profile/edit`.
- Bunlarla birlikte liste ve pano API yanıtları da okundu.
- Hepsi kullanıcının onayıyla iki JSON dosyası olarak indirildi: `duzlem-portal-sayfalari.json` ve `duzlem-portal-detay.json`. Portal oturum anahtarı dosyalara yazılmadı.
- Herkese açık üç paket de alındı: `my-dashboard-C4OdoJCs.js`, `my-dashboard-D8zYgQ8K.css` ve `chart-BxESx-Sb.js` (`public/build/assets/`). Ayrıca `liste-durum.js` (`public/js/`).

## Yapılanlar
- **Şablonlar:** `src/components/portal/sablonlar.ts` dosyası, orijinal Blade gövdelerini ve betiklerini olduğu gibi içerir:
  - dört liste sayfası (teklifler, raporlar, vade, iş emirleri) ve firma panosu;
  - liste ayarları (CFG);
  - rapor itiraz penceresi ve teklif karar betiği.
  - Veri `__X__` yer tutucularıyla sunucuda doldurulur.
- **Ortak çalıştırıcı:** `src/components/portal/sayfa.tsx` (`PortalSayfa`):
  - gövdeyi basar ve satır içi betikleri sırasıyla çalıştırır;
  - `DOMContentLoaded` ve `alpine:init` dinleyicilerini yakalayıp sonra çağırır;
  - Alpine'i betikler tanımlandıktan sonra başlatır (`x-ignore` → `initTree`).
- **Veri katmanı:** `src/lib/portal/`:
  - `veri.ts`: liste, özet, vade, iş emri ve pano verisi. JSON biçimi orijinalle alan alan aynı.
  - `firma.ts`, `teklif.ts`, `rapor.ts`: kayıt erişimi. Her sorgu yetkilinin firmalarıyla sınırlı (`users.company_id` + `user_companies`). Taslak teklif ve onaylanmamış rapor görünmez.
  - `detay.ts`: detay sayfaları ve pano rol satırı, orijinal HTML ile.
  - `html.ts`: kaçış ve yer tutucu yardımcıları.
  - `pano.ts`: firma panosu.
- **Sayfalar** (`src/app/(app)/admin/`):
  - `my-offers` (+ `[id]` ve `[id]/pdf/view|download`), `my-reports` (+ `[id]`, `vade`), `my-work-orders` (+ `[id]`, `list`), `my-company`.
  - `/dashboard`: firma kullanıcısında orijinal pano gösteriliyor; eski `CompanyDashboard` kaldırıldı.
- **API uçları:**
  - `GET /api/my-offers`, `POST /api/my-offers/{id}/approve|reject`
  - `GET /api/my-reports`, `/api/my-reports/stats`, `/api/my-reports/vade`
  - `POST /api/my-reports/{id}/appeal` (gerekçe en az 10 karakter; en çok 5 kanıt, her biri en çok 20 MB, PDF/JPG/PNG/WEBP/DOCX/XLSX)
  - `POST /api/my-reports/{id}/appeals/{appealId}/withdraw`
  - `GET /api/my-reports/{id}/appeals/{appealId}/evidence/{sira}`
  - `GET /api/my-dashboard`
  - `POST /api/portal-sessions/ping`
- **Menü** (`src/lib/nav.ts`): `/portal/*` yerine orijinal menü geldi:
  - Gösterge Paneli, Tekliflerim, Firmama Ait Raporlar, Vade Takvimi, Firmama Ait İş Emirleri, Firma Bilgilerim.
  - Simgeler ve yetkiler orijinaldeki gibi.
- **Gezinti yolu** (`src/lib/kirinti.ts`): portal sayfalarının orijinal gezinti yolları eklendi.
- **Taklit şeridi:**
  - `src/components/shell/taklit-seridi.tsx`: orijinal `imp-bar` şeridi, kalan süre sayacı ve "Kendi Hesabıma Dön".
  - Portal oturumu 60 dakika sürer; etkileşim olunca ping ile yeniden 60 dakika uzar. Değişen dosyalar: `src/lib/auth/session.ts` (`ttlMs`, `oturumBitis`, `portalOturumuUzat`) ve `src/lib/auth/impersonation.ts` (`PORTAL_SURE_MS`).
- `src/components/vanilla/kureseller.tsx`: orijinal `confirmSuccess` (yeşil onay penceresi) eklendi.
- **Güvenlik düzeltmesi:** `src/app/(app)/admin/offers/[id]/pdf/view|download`
  - Önceden yalnız `offers.view_own` yetkisi olan bir kullanıcı, kiracıdaki herhangi bir teklifin PDF'ini indirebiliyordu.
  - Artık personel yalnız hazırladığı teklifi, firma yetkilisi yalnız kendi firmasına gönderilmiş teklifi indirebilir.
- Belgeler: `PROJE-REHBERI.md` (bölüm 4'e portal tablosu, bölüm 9 güncellendi) ve `KURULUM.md` (bölüm 7).

## Sonuç
- **Detay sayfaları:** orijinal örnek veriyle üretilen HTML, orijinalle satır satır karşılaştırıldı:
  - `my-work-orders/1` 77/77, `my-offers/1` 73/73 ve `my-reports/5` 83/83 satır, fark yok.
  - `my-company` 109/109; tek fark, canlıda Cloudflare'in e-postayı gizlemesi.
- **API yanıtları:** orijinal yanıtlarla alan alan karşılaştırıldı. Yapı aynı; kalan farklar veriden geliyor (yereldeki M.26.00004 onaylı, orijinalde değil).
- **Tarayıcı denemesi:** firma yetkilisi oturumuyla (`demo.localhost:3000`) tüm sayfalar açıldı ve konsolda hata yok. Çalıştığı görülenler: listeler, grafikler, yardım kutusu, pano kartları, PDF önizlemesi.
- **Yazma akışları denendi, sonra demo verisi geri alındı:**
  - Teklif reddi çalışıyor; ikinci karar 422 ile reddediliyor.
  - Kısa gerekçeli itiraz 422 veriyor; kanıtlı itiraz kaydoluyor ve ikinci itiraz engelleniyor.
  - Kanıt indirme çalışıyor; başka rapor adresinden kanıta erişim 404.
  - Geri çekme (Alpine onay penceresiyle) ve "İtiraz Et" penceresi çalışıyor.
- **Yetki:** taslak teklif ve onaylanmamış rapor 404 veriyor.

## Alternatifler ve kararlar
- **Sekme başına portal oturumu (`?portal=…`):** orijinal, portal oturumunu her bağlantıya, fetch ve XHR çağrısına parametre ekleyerek sekmeye bağlar. Bunu Next istemci yönlendirmesiyle güvenilir kurmak büyük ve kırılgan bir değişiklik olurdu. Mevcut çerez tabanlı taklit korundu.
  - Bu yüzden şeritten orijinaldeki "diğer sekmeleriniz kendi hesabınızda" ibaresi çıkarıldı; bizde doğru olmazdı.
- **Tahmini yerleşimler:** orijinal örnekte yalnız onaylı teklif ve uygun rapor vardı. Şu parçalar orijinal stil ve betiklerle tahmini yerleşimle yapıldı:
  - "Teklifi Onayla/Reddet" düğmeleri ile "Gönderildi" ve "Süresi Doldu" kutuları;
  - "İtiraz Et" düğmesi ve "İtirazlarım" listesi;
  - dolu "Onayım Bekleyenler" listesi ve dolu şube listesi.
- **Şablon üretimi:** şablonlar indirilen ham sayfalardan bir betikle üretildi. Ham sayfalar (yaklaşık 1,2 MB) pakete konmadı.
- **Değişmeyen sayfalar:** `/admin/notifications` ve `/profile/edit` firma kullanıcısında da mevcut ortak sayfalarla açılıyor; ayrıca değiştirilmedi.

## Riskler / geri alma
- Portal oturumunun süresi artık 60 dakika (önceden 30 gün). Etkileşim olmazsa oturum düşer ve sayfa yenilenince giriş istenir.
- **Geri alma:**
  - `src/app/(app)/admin/my-*`, `src/app/api/my-*`, `src/app/api/portal-sessions`, `src/lib/portal`, `src/components/portal` ve `src/components/shell/taklit-seridi.tsx` silinir.
  - `nav.ts`, `kirinti.ts`, `app-frame.tsx`, `(app)/layout.tsx`, `dashboard/page.tsx`, `session.ts`, `impersonation.ts` ve `kureseller.tsx` değişiklikleri geri alınır.
  - Teklif PDF güvenlik düzeltmesi geri alınmamalı.
