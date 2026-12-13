# Ürün & Hizmetlerim: altı sayfa ve API orijinalle birebir

## Tarih
2026-12-11

## İsteyen/kaynak
Ürün sahibi: "tüm menüler, sayfalar, indirmeler birebir aynı olacak" yönergesi.

## Durum
Tamamlandı (yerelde doğrulandı; commit/push yapılmadı).

## Sebep
Ürün listemiz orijinalden farklıydı: başlık, Dışa/İçe Aktar düğmeleri, sütun süzgeçleri. Orijinaldeki `/admin/products/{id}/edit`, `/{id}/save-as` ve `/import` sayfaları bizde hiç yoktu.

## Yapılanlar
- **Sayfalar**: liste, oluştur, detay, düzenle, farklı kaydet ve içe aktar. Orijinal Blade gövdeleri `src/components/urunler/sablon.ts` dosyasında, sayfa betikleri `betik.js` dosyasında olduğu gibi duruyor.
  - Liste betiği `products-transfer.js` (dışa aktarma) içerir; içe aktar betiği `products-import.js` içerir.
  - DOMContentLoaded dinleyicileri betik sonunda sırayla çalışır.
  - Orijinaldeki tam adresli yönlendirmeler göreli yapıldı.
- **Seçiciler**: orijinal `tag-multi-select` modülü `src/components/vanilla/tag-multi-select.js` olarak alındı (departman ve dokümantasyon seçicileri).
- **API** (`src/lib/urun-api.ts`):
  - `GET/POST /api/products`
  - `GET/PUT/DELETE /api/products/{id}`
  - `GET /api/products/export` (noktalı virgüllü UTF-8 CSV)
  - `GET /api/products/import-template`
  - `POST /api/products/import` (CSV/XLSX; atla ya da güncelle; önizleme)
  - `GET /api/documentations` (seçici için)
- Eski React formu (`form.tsx`) ve sunucu eylemleri (`actions.ts`) kaldırıldı.
- **Kırıntılar**: "Ürün & Hizmetlerim" (önceden "&" eksikti), ayrıca "Farklı Kaydet" ve "İçe Aktar" eklendi.
- **Tohum verisi**: örnek ürün açıklaması orijinaldeki gibi "düzenleyebilir ya da silebilirsiniz" yapıldı (betik ve veritabanı).

## Sonuç
- Orijinalle öğe öğe ölçüm:

  | Sayfa | Sonuç |
  |---|---|
  | Liste | 124/124 |
  | Oluştur | 79/79 |
  | Detay | 66 öğe; yalnızca tarih verisi farklı |
  | Düzenle | 86/86 (form değerleri dahil) |
  | Farklı kaydet | 95/95 |
  | İçe aktar | 36/36 |

- CSV şablonu orijinalle bayt bayt aynı (BOM ve başlıklar dahil). Dışa aktarılan CSV de içerik, `Content-Type` ve dosya adı biçimiyle aynı.
- İşlev testleri yerelde yapıldı:
  - oluştur (departman seçimi, çoklu nokta), düzenle (doğrulama hatası ve başarılı kayıt), farklı kaydet ("(Kopya)" / "-kopya");
  - listeden silme (onay penceresi ve toast);
  - içe aktarmada önizleme, çalıştırma ve güncelleme modu.
- Test kayıtları silindi, diziler sıfırlandı.

## Alternatifler ve kararlar
- Orijinal API'nin doğrulama hata metinleri görülemedi (orijinalde kayıt yapılmadı). Form yalnız genel "Lütfen işaretli alanları düzeltin." toastını gösterdiği için ekranda fark oluşmaz.
- İçe aktarma sonuç mesajları ("Önizleme hazır." vb.) orijinalde doğrulanamadı.

## Riskler / geri alma
- Eski sayfaların yedekleri iş klasöründe (`urun-yedek/`).
- Satır menüsündeki Düzenle / Farklı Kaydet / Sil bağlantıları yetkiden bağımsız gösteriliyor. Orijinal yetki yoksa bunları Blade'de gizliyor olabilir; yönetici hesabında görünüm aynı.
