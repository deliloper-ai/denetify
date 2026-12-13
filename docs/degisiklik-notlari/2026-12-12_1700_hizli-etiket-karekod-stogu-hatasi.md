# Hızlı Etiket: karekod stoğu modunda "reading 'metin' / 'renk'" hatası

- **Tarih:** 2026-12-12 17:00
- **İsteyen / kaynak:** Kullanıcı, iki ekran görüntüsüyle: "bunlar neden var" (Next.js geliştirme penceresinde `Cannot read properties of undefined (reading 'metin')` ve `(reading 'renk')`)
- **Durum:** Tamamlandı

## Sebep
`/admin/reports/quick-label?tur=qr_code` (Karekod Stoğu) açılınca sihirbaz rapor modunun Blade gövdesini basıyordu. O gövdedeki "Baskı rengi" ve "Kategori yazıları ve renkleri" bölümleri, Alpine `x-model` ile `kategoriAyar[kategori].metin / .renk` okur. Stok modunda kategori listesi `["stok"]`, ama `kategoriAyar` içinde `stok` yok; bu yüzden iki hata çıkıyordu. Orijinal sunucu aynı veriyi gönderir, ama bu modda o bölümleri hiç basmaz ve metinleri "rapor" yerine "karekod" olarak yazar.

## Yapılanlar
- `src/components/hizli-etiket/stok-sablon.ts` (yeni): `HIZLI_ETIKET_STOK_HTML`, rapor gövdesinden türetildi. Orijinaldeki gibi:
  - "rapor" metinleri "karekod" metinleriyle değiştirildi: alt başlık, adımlar, "Hangi karekodlar?", boş liste mesajı, "karekod seçili".
  - Kategori etiketi (`ql-tag`) ve kategori grubu (`ql-kat`) çıkarıldı.
  - Baskı rengi/kategori bölümünün yerine orijinal bilgi cümlesi kondu.
- `src/components/hizli-etiket/sihirbaz.tsx`: `tur === "qr_code"` ise stok gövdesi basılıyor.

## Sonuç
Hata penceresi artık çıkmıyor. Yerel stok gövdesinin 702 satırı orijinal blokla karşılaştırıldı ve aynı. Tek fark son blokta: orijinal kesitte `<script>` satırları da vardı.

## Alternatifler ve kararlar
- `kategoriAyar.stok` için sahte değer eklemek hatayı gizlerdi, ama orijinalde olmayan bölümler ekranda kalırdı. Bu yüzden seçilmedi.

## Riskler / geri alma
`sihirbaz.tsx` içindeki koşulu kaldırıp `stok-sablon.ts` dosyasını silmek yeterli.
