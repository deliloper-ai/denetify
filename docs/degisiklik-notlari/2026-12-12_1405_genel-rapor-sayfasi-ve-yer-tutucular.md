# Genel rapor bağlantısı (/r/{token}) birebir + rapor yer tutucularının çözülmesi

- **Tarih:** 2026-12-12 14:05
- **İsteyen / kaynak:** Kullanıcı, `/r/P-HArE…` bağlantısını ekran görüntüsüyle gönderdi. Görüntüde `%work_order_reports.start_time%` gibi yer tutucular ham basılıyordu, "Şebeke gerilimi" kutusu işaretsizdi.
- **Durum:** Tamamlandı

## Sebep
- Orijinalde `/r/{token}` bir "Rapor Doğrulama" sayfası: sonuç kartı, firma ve kontrol bilgileri, PDF Görüntüle/İndir. Bizde ise tam rapor belgesi basılıyordu.
- Rapor cevaplarında yer tutucular ham olarak saklanıyor (orijinal veride de öyle). Orijinal bunları gösterim anında çözüyor ("resolved_defaults"); biz çözmüyorduk.
- Seçenek metinlerinin sonundaki boşluk (`"400 "`) yüzünden belge bileşeni seçili cevabı eşleştiremiyordu.

## Yapılanlar
- `src/app/r/[token]/page.tsx` silindi; yerine `src/app/r/[token]/route.ts` geldi. Orijinal HTML birebir:
  - Şablon `src/lib/misafir/rapor-dogrulama-sablon.ts` dosyasında.
  - CSS `public/build/assets/web-public-DzJOsoqk.css`, orijinalden kopyalandı.
- `src/app/r/[token]/download/route.ts`: PDF'i indirir; `?inline=1` ile tarayıcıda açar. Oturum gerekmez, yalnız onaylı rapor. Dış kaynak PDF varsa o döner.
- `src/lib/report-yer-tutucu.ts`:
  - Orijinal anahtar kümesiyle yer tutucu sözlüğü (`work_order_reports.*`, `companies.*`, `firma_*`, `muayene_*` …).
  - `cozulmusCevaplar()`: tablo satırları dahil bütün cevaplarda yer tutucuları çözer; saklanan veri değişmez.
- Sözlüğün kullanıldığı yerler: `src/lib/reports.ts` (`reportDocProps`) ve `src/lib/report-pdf.ts` (`reportPdfHtml`).
- `src/components/reports/report-document.tsx`: seçim karşılaştırması artık boşlukları kırparak yapılıyor.

## Sonuç
- `/r/{token}` orijinalle satır satır aynı. Kalan farklar:
  - Mutlak/göreli adres.
  - Kiracı adı (yerel veride "Örnek Mühendislik").
- `/r/{token}/download?inline=1` 200 dönüyor, PDF yaklaşık 235 KB.
- PDF metninde "Başlangıç ve Bitiş" hücresi `08:00 - 09:30` (orijinal değerle aynı), SGK hücresi boş, "Şebeke gerilimi" 400 işaretli.

## Alternatifler ve kararlar
- Doğrulama sayfası React yerine düz HTML olarak verildi. Böylece orijinal CSS ile kök yerleşim birbirine karışmıyor.
- "Şartlı uygun", "uygun değil" ve "onay bekliyor" kartlarının metin ve renkleri tahmin. Orijinal CSS'te karşılık gelen renk sınıfları var; içerikleri görülmedi.

## Riskler / geri alma
- Belgeyi `/r/{token}` üzerinden gösteren eski bağlantılar artık doğrulama sayfasını açar; bu orijinal davranış.
- Geri alma: route.ts ve download klasörü silinir, eski page.tsx geri konur; `cozulmusCevaplar` çağrıları `d.r.answers` ile değiştirilir.
