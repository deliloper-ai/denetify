# Rapor İtirazları, Yol Planlayıcı ve kaydırma ipucu

**Tarih:** 2026-12-11 08:15
**İsteyen/kaynak:** Ürün sahibi; orijinal fc.duzlem.io ile birebir yeniden yazım
**Durum:** Tamamlandı (Leaflet haritası indirme izni bekliyor)

## Sebep
Menü sırasıyla Rapor İtirazları ve Yol Planlayıcı ekranlarının orijinalle aynı olması gerekiyordu.

## Yapılanlar
- **Rapor İtirazları** (`/admin/report-appeals`):
  - liste ekranı birebir taşındı: sekmeler, filtreler, tablo ve sayfalama;
  - `src/lib/appeals.ts` ve `/api/report-appeals` uçları eklendi;
  - detay sayfası ve kabul / red / çözüldü işlemleri eklendi.
- **Global CSS:**
  - Tailwind v3 `divide-y` uyumluluğu eklendi;
  - orijinal "kaydırma ipucu" CSS kuralları eklendi;
  - aynı özellik için `KaydirmaIpucu` modülü eklendi (`src/components/shell/kaydirma-ipucu.tsx`).
- **Yol Planlayıcı** (`/admin/route-planner`):
  - `route_plans` şeması genişletildi (migration 0006);
  - `src/lib/route-planner.ts` eklendi;
  - tek bir catch-all API eklendi: `/api/route-planner/[[...yol]]` (geocode, osrm, companies/search, manual, settings, plans, export-pdf, share);
  - `/data/turkey-cities.json` eklendi;
  - Alpine `routePlanner` bileşeni React'e birebir taşındı;
  - orijinal `rp-*` CSS'i ve keyframe'leri `route-planner.css`'e alındı.

## Sonuç
- Ana ekran ve Manuel Konum modalı, eleman eleman bounding box ölçüsünde orijinalle aynı.
- API akışı denendi:
  - kayıt, liste, paylaşım ve PDF uçları çalışıyor;
  - silme onayı çalışıyor;
  - 422 ve 404 yanıtları doğru dönüyor.
- Test verileri silindi ve sequence'lar sıfırlandı.

## Alternatifler ve kararlar
- Harita orijinaldeki gibi `window.L` (Leaflet) bekliyor; kütüphane `/vendor/leaflet/` altından yükleniyor.
  - Bu dosyalar indirme izni olmadan eklenmedi.
  - Dosyalar yokken harita alanı boş kalıyor; geri kalan her şey çalışıyor.
- Aşağıdakiler orijinal sunucu kodu görülemediği için tahmindir:
  - geocode için Nominatim, güzergâh için OSRM kullanıldı;
  - PDF tasarımı;
  - itiraz detay sayfası ve işlem mesajları.

## Riskler / geri alma
- Global `divide-y` uyumluluk kuralı bütün listeleri etkiler; geri almak için globals.css'teki ilgili blok silinir.
- Migration 0006 yalnızca kolon ekliyor; `route_plans` tablosu boştu.
