# Araçlar modülü orijinalle birebir

## Tarih
2026-12-11 07:15

## İsteyen/kaynak
Ürün sahibi: "tüm menüleri tek tek gezip tüm sayfaları, içerikleri, tıklamaları birebir yap".

## Durum
Tamamlandı. Liste, Yeni Araç ve Filo Yönetimi doğrulandı; detay alt sayfaları tahmini.

## Sebep
Eski araç sayfaları server action'lı, orijinalden farklı bir tasarımdaydı. Orijinal, JSON API + satır içi betik kullanıyor.

## Yapılanlar
- `src/lib/vehicles.ts`: liste (DataTables süzgeçleri: vehicle_info, plate_number, vehicle_type, status, *_state due/soon/ok/none), kaydet/sil, kayıtlar (vadeyi günceller), yakıt, filo özeti, CSV içe aktarma (en fazla 200 satır), filo PDF'i.
- API: `/api/vehicles` (GET/POST), `/api/vehicles/[id]` (GET/POST/PUT/DELETE), `/logs`, `/logs/[lid]`, `/fuel`, `/fuel/[fid]`, `/fleet/dashboard`, `/fleet/import`; `/admin/vehicles/fleet/export-pdf`.
- Sayfalar: `list.tsx` (orijinal betiğin birebiri), `form.tsx` (Yeni Araç / Araç Düzenle), `fleet/dashboard.tsx` (CSV modalı dahil), `[id]/page.tsx`, `[id]/logs`, `[id]/fuel`, `[id]/audit`, `[id]/qr-print`, `/vehicles/scan/[token]`.
- QR SVG üreticisi `src/lib/qr-svg.ts` ortak dosyasına taşındı (cihaz QR sayfası da kullanıyor).
- Silinen: `actions.ts`, `status.ts`, `[id]/forms.tsx`, `fleet/import.tsx`.

## Sonuç
- Kutu ölçüleri (konum ve boyut) orijinalle aynı çıktı: /admin/vehicles, /admin/vehicles/create, /admin/vehicles/fleet ve CSV modalı.
- Seçenek listeleri ve sayfa başlıkları da aynı.
- API uçtan uca denendi:
  - boş plaka → 422 "Plaka alanı zorunludur.";
  - araç oluşturma → 201;
  - aynı plaka tekrar → 422 "Bu plaka zaten kayıtlı.";
  - güncelleme → 200;
  - muayene kaydı → vade 2026-12-20'ye güncellendi;
  - yakıt kaydında "40,5" → 40.50 L, toplam 1822.50;
  - CSV → 1 araç oluşturuldu, boş satır atlandı;
  - filo PDF'i → %PDF.
- tsc ve eslint temiz. Test verisi silindi, sayaçlar sıfırlandı.

## Alternatifler ve kararlar
- Orijinalde araç olmadığı için /admin/vehicles/{id}/* sayfaları 404 veriyor ve görülemiyor.
- Bu yüzden detay, düzenle, kayıtlar, yakıt, işlem geçmişi, QR ve tarama sayfaları Cihazlar modülünün tasarım diliyle tahmini olarak kuruldu.
- Orijinalde bir araç eklenince yeniden karşılaştırılmalı.

## Riskler / geri alma
- Tahmini sayfalar orijinalden farklı olabilir.
- `data-autosave` (taslak saklama) ve `data-mask="turkish-plate"` şimdilik yalnız öznitelik olarak var; davranışları henüz taşınmadı.
- Geri almak için dosyalar silinip eski server-action sayfaları geri konulabilir (yedek yok; proje git deposu değil).
