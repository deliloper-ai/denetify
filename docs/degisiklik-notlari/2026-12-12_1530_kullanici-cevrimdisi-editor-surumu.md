# Kullanıcı detayı rozetleri, çevrimdışı rapor sayfası ve zengin metin editörü sürümü

- **Tarih:** 2026-12-12 15:30
- **İsteyen / kaynak:** Kullanıcı — birebir yeniden yazım ("bana sormadan en doğru seçimleri yap ve devam et")
- **Durum:** Tamamlandı

## Sebep
Menü menü ölçümde üç fark çıktı:
- **`/admin/users/1`:** "Durum" ve "E-posta Doğrulama" rozetleri fazladan bir `span` içindeydi. Orijinalde rozet kimliği (`status-badge`, `email-verified-badge`) doğrudan rozetin üzerinde. Bu yüzden rozet 2 px kısa çıkıyor ve alttaki her şey kayıyordu.
- **`/offline-report`:** orijinalde olmayan bir açıklama satırı vardı. Sayfada başka satır farkı yoktu.
- **Zengin metin editörü:** orijinal editörü yeni sürüme geçirmiş: `zengin-metin-giris-C9GdF14C.js`, `zengin-metin-editor-DQep3k6h.js`, `quill-editor-BSyyeKsD.js`, `rapor-alanlari-DCsNgAIB.js`.
  - Editör kodu aynı; yalnız dosya adları değişti.
  - Yer tutucu listesinden "Şube adı" ve "Şube adresi" (`%company_branches.name%` / `%company_branches.address%`) kaldırıldı.

## Yapılanlar
- `src/app/(app)/admin/users/[id]/page.tsx`: `badge()` kimliği rozetin kendisine veriyor; sarmalayıcı `span`'lar kaldırıldı.
- `src/lib/offline/sayfa.ts`: fazla açıklama satırı silindi.
- Yeni editör dosyaları `public/build/assets/` altına kopyalandı. Eski dosyalar yerinde bırakıldı; artık kullanılmıyor.
- Dosya adları güncellendi:
  - `src/components/rapor-form/form.tsx`
  - `src/lib/offline/sayfa.ts`
  - `src/components/teklif-taslak/duzenleyici.tsx`
- `src/components/ui/zengin-metin.tsx`: şube yer tutucuları menüden çıkarıldı. Rapor ve PDF tarafında bu anahtarlar çözülmeye devam ediyor (eski taslaklar bozulmasın diye).

## Sonuç
- **`/admin/users/1`:** 127/127 görünür öğe aynı. Kalan farklar yalnız veri: son giriş zamanı, e-posta adresi, güncelleme zamanı.
- **`/offline-report`:** 6754 satırın tümü aynı. Tek fark adres önekleri: orijinal `https://fc.duzlem.io/...`, yerel göreli adres.
- **Editör:** `/admin/reports/4/form` ve `/admin/offer-templates/create` sayfalarında editör yeni dosyalarla açılıyor; konsolda hata yok.
- **`/ara`:** zaten aynıydı. Fark yalnız ölçüm etiketleri (Google Ads/Tag Manager) ve Cloudflare e-posta koruması; bunlar ayna katmanında bilerek çıkarılıyor.

## Alternatifler ve kararlar
- Eski editör dosyaları silinmedi; önbellekteki eski sayfalar 404 almasın diye bırakıldı.

## Riskler / geri alma
- Şube yer tutucusu kullanan eski taslaklar etkilenmez; yalnız editör menüsünde artık görünmez.
- Geri alma: üç dosyadaki adlar eski adlara döndürülür ve `zengin-metin.tsx` listesine iki satır geri eklenir.
