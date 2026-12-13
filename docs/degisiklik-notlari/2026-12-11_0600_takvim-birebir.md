# Takvim (/admin/takvim) birebir taşındı

## Tarih
2026-12-11 06:00

## İsteyen/kaynak
Ürün sahibi — "tüm menüleri tek tek gezip tüm sayfaları, modalları, tıklamaları birebir yap" talimatı (menü sırası: Takvim).

## Durum
Tamamlandı (yerelde test edildi, orijinal ile yan yana ölçüldü).

## Sebep
`/admin/takvim` bizde yoktu. Orijinal sayfa Alpine bileşeni `takvimSayfa` (`/js/pages/takvim.js`, ~55 KB) ve `/api/takvim*` uç noktalarıyla çalışıyor.

## Yapılanlar
- `src/app/(app)/admin/takvim/takvim.tsx`: `takvim.js` mantığının React karşılığı — Ay / Hafta / Gün / Liste görünümleri, katmanlar (localStorage `takvim_katmanlar`), durum rengi süzgeci, Fırça (boyama + geri al), "Renkleri ayarla" penceresi, Yaklaşanlar paneli (tür süzgeci), sağ "Bugün/Seçili gün" paneli, ayrıntı penceresi (durum rengi, Taşı formu, Kayda git), etkinlik ekle/düzenle/sil formu (tekrar, katılımcı, hatırlatma kanalları), Telefon takvimi (abonelik) penceresi, sağ tık / uzun basış bağlam menüsü, sürükle-bırak taşıma, klavye gezintisi, komşu ay ön yükleme ve 60 sn önbellek.
- `src/app/(app)/admin/takvim/takvim.css`: orijinal `screens.css` içindeki `tk-*` kuralları (birebir çıkarıldı).
- `src/app/(app)/admin/takvim/page.tsx`: `calendar.view` izni; palet yönetimi `calendar.manage`.
- `src/app/api/takvim/[[...yol]]/route.ts`: orijinal yollar — `GET /api/takvim`, `/yaklasanlar`, `/personel`, `/renk-paleti`, `/abonelik`; `POST/PUT/DELETE /etkinlik(/{id})`; `PUT /renk`, `PUT /renk-paleti`; `PATCH /is-emri/{id}/tarih`; `POST/DELETE /abonelik`; herkese açık iCal akışı `GET /api/takvim/ical/{token}.ics`.
- `src/lib/takvim.ts`: veri katmanı (yanıt biçimi orijinalle aynı: tatiller, izinler, isEmirleri, etkinlikler, hatirlatmalar, renkEtiketleri, cakismalar, yetkiler, cihazArac).
- `src/db/schema/resources.ts` + `drizzle/0005_calendar_color_tags.sql`: `calendar_color_tags` tablosu (kayıt başına durum rengi).
- `src/proxy.ts`: `/api/takvim/ical/` herkese açık yollara eklendi.

## Sonuç
- Ölçüm (aynı pencere): `.tk-ust`, `.tk-arac`, `.tk-duzen`, `.tk-izgara`, hücre, yaklaşan öğe, sağ panel, lejant konum ve boyutları orijinalle aynı piksel.
- Ayrıntı, Yeni etkinlik, Telefon takvimi pencerelerinin boyutu ve metni orijinalle aynı.
- Yerel uçtan uca test: doğrulama hataları (422), haftalık tekrar eden etkinlik, seri taşıma (`ornek_tarih`), durum rengi verme/kaldırma, abonelik oluşturma/iptal, iCal çıktısı. Test kayıtları silindi, sıralar sıfırlandı.

## Alternatifler ve kararlar
- Alpine'i projeye eklemek indirme izni gerektirdiği için seçilmedi; mantık React'e satır satır taşındı.
- Resmi tatiller: sabit milli bayramlar + 2026/2027 dini bayramlar kodda; `holidays` tablosu ek tatiller için okunuyor.
- "Teklif yenileme" katmanı: orijinalin yenileme kurallarını gösteren veri bizde olmadığından şimdilik kayıt üretmiyor; `teklif-yenileme` uç noktaları 404 döner.
- "Karar bekleyen teklif": durumu `sent` olan tekliflerin geçerlilik bitiş tarihi kullanıldı (tahmin).
- Cihaz/araç tarihleri katmanı boş dizi döner (orijinalde de bu tenant için boş).

## Riskler / geri alma
- Geri alma: `src/app/(app)/admin/takvim/`, `src/app/api/takvim/`, `src/lib/takvim.ts` silinir; `calendar_color_tags` tablosu düşürülür; `proxy.ts` satırı geri alınır.
- Yaklaşanlar penceresi (bugün + 30 gün ve gecikenler) orijinalden çıkarımla belirlendi.
