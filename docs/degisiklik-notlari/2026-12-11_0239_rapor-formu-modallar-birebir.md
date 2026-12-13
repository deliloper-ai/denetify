# Rapor Doldur ekranı: modallar, editör ve tema birebir

- **Tarih:** 2026-12-11 02:39
- **İsteyen/kaynak:** Ürün sahibi. Rapor Doldur ekranındaki Karekod Ata modalı orijinalden farklıydı. İstek: sayfadaki her tıklanabilir öğe ve açılan her modal birebir aynı olsun.
- **Durum:** Rapor Doldur ekranında tamamlandı. Tamamla akışının modalları sırada.

## Sebep

- **Karekod Ata:** Bizde satır içi bir kutuydu. Orijinalde tam ekran bir tarayıcı modalı (`DuzlemQrScanner`) var: kamera, fotoğraf ve kod yazma seçenekleri ile "zaten karekod var" seçim penceresi.
- **Metin bölümleri:** Bizde basit bir editör vardı. Orijinalde TipTap tabanlı zengin editör kullanılıyor; araç çubuğunda 30'dan fazla araç ve Hazır metin, Alan, bul-değiştir, tam ekran, kaynak kodu ile görsel araçları var.
- **Tablo hücreleri:** Orijinalde Excel'den okunan sütunlar otomatik dolu geliyor; "Manuel" ve "Otomatik değere geri dön" düğmeleri var. Bizde bu davranış yoktu.
- **Ayrıl:** Orijinal önce onay soruyor, sonra cevapları ve taslak seçimini siliyor. Bizde onaysız çalışıyor ve yalnızca havuza bırakıyordu.

## Yapılanlar

- **Karekod modalı** (`src/components/reports/qr-scanner.tsx`):
  - Orijinal `dz-qr-*` işaretlemesi ve 36 CSS kuralı birebir alındı; metinler orijinalle aynı.
  - Kamera ve fotoğraf okuma tarayıcının yerleşik BarcodeDetector'ı ile yapılıyor; ek paket yok.
- **Karekod etiketleri:**
  - Bir rapora birden çok etiket bağlanabiliyor.
  - "Değiştir / Yine de Ekle / Vazgeç" penceresi eklendi.
  - ✕ ile bağlantı kaldırılabiliyor; kaldırmadan önce onay soruluyor.
  - Kod `DZL-…` biçimine normalize ediliyor.
  - Offline rapordaki `prompt()` kutusu da aynı modala çevrildi.
- **Zengin editör** (`src/components/ui/zengin-metin.tsx`):
  - DOM ve sınıflar orijinalle aynı (`dz-zm-*`, `dz-gorsel-*`, `dz-kaynak-*`).
  - Yazı tipi, boyut, renk ve vurgu, hizalama, satır aralığı, tablo ızgarası ve tablo işlemleri var.
  - Özel karakterler ile Alan menüsü (`%alan%` belirteçleri) eklendi.
  - Hazır metinler kaydedilip siliniyor (yeni `report_snippets` tablosu, migration 0001).
  - Bul-değiştir, kaynak kodu ve tam ekran (Esc ile çıkış) var.
  - Görsel yükleme, boyutlandırma, döndürme, alternatif metin ve kelime/karakter sayacı var.
- **Tablo:**
  - Excel'den okunan sütunlar (`excel.mode = receive`) yeşil gösteriliyor. "Manuel" ile amber kutuya geçiyor, "Otomatik değere geri dön" ile geri dönüyor.
  - Manuel hücre bilgisi `<kategori>__manual` anahtarında saklanıyor.
- **Ayrıl:**
  - Orijinal onay penceresi geldi ("Rapordan Ayrıl" / "Evet, Ayrıl" / "İptal").
  - Sunucuda cevaplar, şablon, cihaz ve dokümanlar sıfırlanıyor; rapor `pending` durumuna dönüp havuza bırakılıyor.
- **Ortak onay penceresi** (`alert-dialog.tsx`):
  - Orijinal `global-confirm-modal` işaretlemesi ve tür/ikon eşlemesi kullanıldı (danger → warning).
  - Varsayılan vazgeç metni artık "İptal".
- **Alt çubuk:** Düğmelere orijinal id'ler verildi (`btn-reset`, `btn-draft`, `btn-complete`, `btn-complete-next`).
- **Liste ve tema:**
  - Rapor listesine `.rapor-liste-tablo` sütun genişlikleri eklendi.
  - Süzgeç kutularında orijinal sınıflar ve 40px en az yükseklik kullanılıyor.
  - Teklif süzgeçleri `rounded-md` sınıflarıyla ve kalın yazıyla gösteriliyor; tarih kutuları boşken düz metin görünüyor.
- **Gösterge paneli ve Bugünüm:**
  - Gösterge panelinde "doldurmanız gereken" sayısı, ciro (KDV hariç) ve onaylayan adı düzeltildi.
  - Bugünüm listesinde yalnız bana atanmış ve açık raporlar gösteriliyor.
- **Seed:** Topraklama şablonundaki iki sütuna Excel ayarı eklendi. M4 raporundaki SDA hücresi manuel olarak işaretlendi.

## Sonuç

- Karekod modalı, seçim penceresi, bağlantı kaldırma, editör menüleri, Hazır metin, tablo işlemleri, Ayrıl onayı ve otomatik/manuel hücre tarayıcıda denendi; orijinalle aynı çalışıyor.
- Karekod testi için geçici etiketler eklendi ve test sonrası silindi.
- `tsc` ve `eslint` temiz.

## Alternatifler ve kararlar

- **TipTap:** Kurmak için paket indirmek gerekiyordu. Bunun yerine contentEditable kullanıldı; görünüm ve araçlar aynı.
- **Hazır metin kapsamı:** Kayıtlar kullanıcıya özel. Orijinalde silme düğmesi yalnızca kendi kayıtlarında görünüyor.
- **Excel hesaplama motoru** (orijinaldeki `excel-model` / `excel-hesapla`): Örnek şablonda Excel dosyası olmadığı için (model `null`) şimdilik yalnızca davranış kopyalandı.

## Riskler / geri alma

- `report_snippets` tablosu yeni; geri almak için tabloyu silmek ve migration 0001'i kaldırmak yeterli.
- `releaseAndExit` artık cevapları siliyor; bu, orijinaldeki davranışla aynı.
