# Analiz sayfası, Analiz PDF'i, 404/403 sayfaları, muayene bitiş saati

- **Tarih:** 2026-12-11 10:40
- **İsteyen/kaynak:** Ürün sahibi — "tüm menüler/sayfalar/PDF'ler orijinalle birebir"
- **Durum:** Tamamlandı (yerelde doğrulandı)

## Sebep
`/admin/analytics` bizde yoktu (yer tutucu catch-all sayfası "Sayfa bulunamadı" gösteriyordu); orijinal 404 sayfası da farklıydı.

## Yapılanlar
- `src/lib/analytics.ts`: dönem çözümleme (bu ay, geçen ay, son 3 ay, bu yıl, geçen yıl, son 12 ay, özel aralık) ve tüm analiz hesapları.
- `src/app/(app)/admin/analytics/` altında:
  - `page.tsx`, `charts.tsx` (Chart.js), `filters.tsx` (dönem ve süzgeçler);
  - `pdf/route.ts` (`sistem-analizi-{dönem}-{YYYYMMDD-HHmm}.pdf`).
- `src/lib/analytics-pdf.ts`: orijinal dompdf çıktısının düzeni (A4, 2 sayfa, lacivert bölüm şeritleri).
- `src/app/api/analytics/options/[tur]/route.ts`: süzgeç seçenekleri.
- `src/app/not-found.tsx` ve `src/app/403/page.tsx`, ikisi de `HataSayfasi` bileşeniyle.
- Silinenler:
  - `src/app/(app)/[...slug]` catch-all;
  - `departments/[id]` yönlendirmesi (orijinalde 404).
- `reports.inspection_end_at` sütunu (migration 0007): rapor kaydında başlangıç + ürünün muayene süresi.

## Sonuç
- Analiz sayfası, aynı pencere genişliğinde (1728 px) orijinalle metin ve konum olarak birebir aynı; 140 öğe ölçüldü.
- 404 sayfası birebir aynı.

## Alternatifler ve kararlar
- Muayene bitişi: orijinal ortalama "90 dk", ürün sürelerinin (120/60/90) ortalaması olduğu için ürün süresi esas alındı.
- PDF: dompdf yerine mevcut headless Chrome altyapısı kullanıldı; yazı tipi makinedeki DejaVu/Arial'e düşer.

## Riskler / geri alma
- Tahmine dayalı kısımlar:
  - 403 sayfası (orijinali güvenle tetiklenemedi);
  - avatar renk paleti;
  - sektör/il satırlarındaki değişim rozeti renkleri.
- PDF'te logo, firma logosu yüklenmişse çıkar; yoksa firma adı yazılır.
- Geri alma: yeni dosyaları silmek ve 0007 sütununu `DROP COLUMN` ile kaldırmak yeterli.
