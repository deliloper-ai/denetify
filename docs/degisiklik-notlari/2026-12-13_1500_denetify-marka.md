# Ürün adı Denetify; yeni tanıtım sayfası

## Sebep
Ürünün adı Denetify oldu. Uygulama herkese açık bir sunucuda ve açık bir GitHub reposunda yayında; DÜZLEM markası ve duzlem.io tanıtım sitesinin kopyası artık kullanılamaz.

## Yapılanlar
- **Tanıtım aynası kaldırıldı:** `front-ayna/` (556 sayfa), `src/app/front-sayfa`, `src/lib/front`, `src/front`, `scripts/front-ayna.py`, `public/assets/`, duzlem.io sitemap ve mevzuat XML'leri. `proxy.ts`'teki ayna yönlendirmesi çıkarıldı; `robots.txt` sadeleşti. `FRONT_ANALYTICS` ayarı kalktı.
- **Yeni tanıtım sayfası:** `src/app/page.tsx` + `page.module.css`. Mor-beyaz palet, Bricolage Grotesque (`next/font`, latin-ext). Ana öğe: karekodlu örnek rapor kâğıdı ve yüklenince basılan "Denetify ile doğrulandı" mührü (hareket azaltma tercihinde kapalı). Altında 6 adımlı iş akışı, modül listesi ve giriş çağrısı.
- **Görünen metinler:** `BRAND.name`, sayfa başlıkları, giriş/şifre sayfaları, e-posta konusu, 2FA uygulamasındaki ad, takvim (iCal) adı, karekod etiket ve tarama sayfası alt yazısı, çevrimdışı uygulama adı (`manifest.json`), iş emri uyarıları ve 251 yardım makalesi (`src/db/veri/yardim-makaleleri.json`; Türkçe ekler uyduruldu: DÜZLEM'de → Denetify'da, 'in → 'ın, 'e → 'a…).
- **Logo ve simgeler (geçici):** `public/denetify-logo.svg`, `public/icons/*`, `public/favicon.ico`, açılış ekranları. Kalıcı logo gelince bu dosyalar değiştirilecek.
- Paket adı `denetify`; demo yedeği `demo-veri/denetify-demo.dump`.
- Dokümanlar (README, KURULUM, PROJE-REHBERI, CLAUDE.md, Cursor kuralları) yeni ada ve "panelde birebir, marka Denetify'ın" kuralına göre güncellendi.

## Sonuç
`npm run build`, `npm run typecheck` ve değişen dosyalarda ESLint temiz. Tanıtım sayfası masaüstünde Chrome'da kontrol edildi.

## Alternatifler ve kararlar
- **İç tanımlayıcılar değişmedi:** `window.duzlem*`, `duzlem-qr-scanner.js`, CSS sınıfları ve kod yorumlarındaki "orijinal DÜZLEM" atıfları. Orijinal betikler (`public/js`, `public/build`) bu adlara bağlı; değiştirmek davranışı bozar ve kullanıcıya görünmez.
- **Karekod öneki `DZL` kaldı:** sahada basılmış etiketler bu önekle okunuyor.
- **Yerel veritabanı adı `kontrolix_dev` kaldı:** yalnız yerel ayar; değiştirmek mevcut kurulumları bozar.
- Demo şifresi (`Demo-Duzlem-2026`) yedekteki hash'e bağlı olduğu için değişmedi; ilk girişte değiştirilmeli.

## Riskler / geri alma
- Var olan veritabanlarındaki yardım makaleleri için `npm run db:seed:yardim` çalıştırılmalı (id üzerinden günceller).
- Daha önce eklenmiş 2FA kayıtları doğrulama uygulamasında eski adla görünmeye devam eder; kodlar çalışır.
- Geri almak için bu commit geri alınır; ayna dosyaları git geçmişinde durur.
