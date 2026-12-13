# PDF motoru, iş emri ekranları ve muayene raporu PDF'i birebir

- **Tarih:** 2026-12-11 03:45
- **İsteyen/kaynak:** Ürün sahibi. İstek: "BÜTÜN FORMLAR PDFLER İNDİRMELER … HERŞEYİ" (orijinal fc.duzlem.io ile birebir).
- **Durum:** Tamamlandı. Yerelde tarayıcıda orijinalle yan yana karşılaştırıldı.

## Sebep
Orijinal sistem PDF'leri sunucuda dompdf ile üretip iframe içinde gösteriyor ve indiriyor. Bizde bunlar yazdırılabilir HTML sayfasıydı. İş emri formu, geçmişi ve toplu düzenleme ekranları da orijinalden farklıydı.

## Yapılanlar
**PDF motoru** (`src/lib/pdf.ts`)
- Headless Chrome `--print-to-pdf` kullanılıyor.
- `htmlToPdf`, `pdfBrand` (logo data URI olarak gömülür), `pdfResponse` ve `pdfShell` eklendi.

**Muayene raporu PDF'i** (`src/lib/report-pdf.ts`)
- Orijinal dompdf düzeni:
  - çerçeveli başlık;
  - pembe numaralı bölüm şeritleri, mavi-gri etiket hücreleri, ■/○ seçimler;
  - 3. Ölçüm Aletleri, 7. Kusur Açıklamaları, 8. Sonuç ve Kanaat, 9. Yetkili kişi + karekod + "ONAYLIDIR";
  - sabit alt bilgi, "Sayfa x / y" ve "Rapor Formu No | Kontrol Formu No".
- Yeni rotalar:
  - `/admin/reports/{id}/pdf/view`: satır içi gösterim; detay sayfasındaki iframe bunu kullanıyor;
  - `/admin/reports/{id}/download-pdf`: ek olarak indirme.
- Detay sayfasındaki "Rapor PDF" kartı orijinal işaretlemeye getirildi: mobilde "PDF'i Aç / İndir", masaüstünde `calc(100vh-380px)` yüksekliğinde iframe.

**İş emirleri**
- Form yeniden yazıldı: flatpickr tarih-saat, personel arama, ürün modalı, alan doğrulamaları, Farklı Kaydet.
- İşlem Geçmişi sayfası yeniden yazıldı.
- Toplu Düzenle modalı orijinal toplu yeniden planlama akışına getirildi.
- Liste filtre hücreleri ve harita bağlantısı düzeltildi.

**Kenar çubuğu**
- Düzenle sayfasında ilk alt menü aktif görünüyor.
- Açık grubun sayısı gizleniyor.

**Seed** (`scripts/seed-orijinal-ornek.ts`)
- M.26.00005 cevapları, 08:00 muayene saati ve 22.12.2026 rapor tarihi.
- "Şebeke gerilimi" seçenekleri orijinaldeki gibi "400" ve "380/230".
- Geçmiş olayları eklendi; IP adresleri 2001:db8:: belgeleme aralığıyla maskelendi.

## Sonuç
- Rapor 5 PDF'i orijinaldeki gibi tek sayfa; bölümler, sıralar ve değerler aynı.
- Tek fark yazı tipi. Orijinal Calibri kullanıyor; makinede Calibri/Carlito olmadığı için Arial'a düşüyor ve punto biraz küçültüldü.

## Alternatifler ve kararlar
- Puppeteer paketi indirmek yerine makinedeki Chrome kullanıldı (paket indirme izni gerekmesin diye).
- Logo dosyası orijinalden indirilmedi; izin bekleniyor. Logo yoksa firma adı yazılıyor.

## Riskler / geri alma
- Sunucuda Chrome yoksa `PDF_CHROME_PATH` ayarlanmalı; ayarlanmazsa PDF rotaları 500 döner.
- Geri almak için `download-pdf` rotasını eski yönlendirmeye (`/print/reports/{id}?print=1`) döndürmek yeterli.
