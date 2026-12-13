# Rapor detayı sayfası orijinalle birebir

- **Tarih:** 2026-12-12 13:30
- **İsteyen / kaynak:** Kullanıcı — "tamam devam et hızlı bitir kanka", "devam et kanka kaldığın yerden" (detay sayfalarının birebir yeniden yazımı)
- **Durum:** Tamamlandı

## Sebep
`/admin/reports/[id]` sayfası orijinalden (fc.duzlem.io) farklıydı:
- Başlık kartı, düğmeler ve rozetler farklıydı.
- "Rapor Bilgileri" satırları farklıydı.
- "Genel Görüntüleme" ve "Müşteriye Gönderim" kartları ile PDF alanı farklıydı.
- "PDF Yenile" ve "Taslaktan çek ve PDF oluştur" farklı çalışıyordu.

Ölçümde orijinalde 116, bizde 112 görünür öğe vardı ve çok sayıda fark çıkıyordu.

## Yapılanlar
- `src/app/(app)/admin/reports/[id]/page.tsx`:
  - Orijinal Blade işaretlemesine göre baştan yazıldı: sınıflar, boşluklar, rozet renkleri, satır sırası, boş durum kartları ("Rapora Henüz Başlanmadı" / "Rapor Taslak Hâlinde").
  - "Seri No" ve "Bulunduğu Yer" satırları kaldırıldı; orijinal göstermiyor.
- `src/components/rapor-detay/betik.js`:
  - Orijinal satır içi betikler (`regenerateReportPdf`, `taslaktanCek` önizleme penceresi) birebir alındı.
  - Rapor kimliği ile onay ve e-imza durumu parametreyle geliyor.
- `src/components/rapor-detay/istemci.tsx`:
  - Betik kurulumu.
  - Orijinal "Kopyala" düğmesi (1,5 sn "check" gösterir).
  - "Müşteriye Gönderim" kartı; gönderim penceresi olarak uygulamadaki `SendModal` kullanılıyor.
- `src/lib/taslak-senkron.ts`:
  - Rapor taslak sürümü ile güncel sürüm arasındaki farkı çıkarır.
  - Çıktı alanları: taşınan, değişmeyen, taşınamayan cevaplar; seçenek uyarıları; hazır cevaplar; eklenen ve kaldırılan alt başlıklar ve sorular; önizleme özeti.
- Yeni uç noktalar:
  - `PATCH /api/reports/[id]/regenerate-pdf`: PDF önbelleğini sıfırlar. Onaylı veya e-imzalı raporda onayı kaldırır ve raporu "Onay Bekliyor"a döndürür; orijinal uyarı metni de bunu söylüyor.
  - `GET /api/reports/[id]/sync-template/preview`
  - `POST /api/reports/[id]/sync-template`: önizleme özeti tutmazsa 409 döner. Eski cevaplar ve sürüm denetim kaydına (`template_synced`) yedeklenir.

## Sonuç
- Rapor 5 (onaylı): görünür öğeler 116/116. Kalan iki fark ortam kaynaklı:
  - Genel bağlantı adresi (localhost ve token farklı).
  - PDF alanının yüksekliği (`100vh`, iki pencerenin boyu farklı).
- Rapor 1 ve 4 (dolduruluyor): "Taslaktan çek ve PDF oluştur" düğmesi ve boş durum kartı orijinaldeki gibi görünüyor.
- Rapor 4'te önizleme penceresi açıldı ve Vazgeç ile kapandı; uygula denenmedi. Konsolda hata yok.
- tsc temiz; yalnız `.next/types/validator.ts` içindeki eski hata duruyor.

## Alternatifler ve kararlar
- Orijinaldeki `#raporGonderModal` (Vite paketi `rapor-gonder-*.js`) taşınmadı. Aynı işi yapan mevcut React gönderim penceresi kullanılıyor; tetikleyici düğme birebir.
- Yerelde PDF anlık üretildiği için "yeniden üretim" yalnızca önbellek alanını (`pdfFileId`) sıfırlıyor.

## Riskler / geri alma
- Bunlar tahmin, orijinalde görülmedi:
  - "PDF Yenile"nin onayı sıfırlama ayrıntıları.
  - Taslak eşitlemenin taşıma kuralları.
- Geri alma: sayfa dosyasının önceki React sürümü geri konur; yeni uç noktalar ve `src/components/rapor-detay/` silinir.
