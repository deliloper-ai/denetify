# Sistem Ayarları (/admin/settings) birebir taşındı

## Tarih
2026-12-11 11:05

## İsteyen/kaynak
Ürün sahibi: "Gösterge panelinden sistem ayarlarına kadar tüm menüler, sayfalar, modallar, tıklamalar birebir aynı olacak."

## Durum
Tamamlandı (yakıt fiyatı canlı kaynağı hariç; aşağıya bakın).

## Sebep
Sistem Ayarları sayfası yeni sistemde yoktu. Orijinalde Alpine `settingsPage()` ile 13 sekmeli bir ayar ekranı çalışıyor.

## Yapılanlar
- `src/app/(app)/admin/settings/page.tsx` + `ayarlar.tsx`: orijinal Alpine şablonunun birebir React karşılığı.
  - 13 sekme, kirli durum şeridi, alt çubuk ("Son kayıt", "Değişiklik var"), Ctrl/Cmd+S, beforeunload uyarısı.
  - Kaydedilmemiş değişiklikle sekme değiştirme onayı.
  - Logo sürükle-bırak/önizleme, çalışma saati şablonları, bildirim kartları, takvim katmanları, renk paleti (sil/varsayılan onayları).
  - Saha görev formu, e-posta şablonu (zengin metin, değişken çipleri, tablo düzeni, önizleme penceresi), izin ve tatiller (bayram günü listesi, yaklaşan tatiller, metin görünümü), güvenlik, rapor.
- Sunucu: `src/lib/system-settings.ts`, `src/lib/wo-email.ts`, `src/lib/tatil-metin.ts`, `src/lib/renk-paleti.ts`.
- API: `/api/settings` (GET, POST dosya), `/api/settings/bulk`, `/api/settings/eposta-onizleme`, `/api/fuel-settings` (GET/POST).
- `src/components/ui/zengin-metin.tsx`:
  - `kip="eposta"` (Değişken menüsü, görsel düğmesi yok).
  - Taşma hesabı düzeltildi: gizlenen grupların genişliği saklanıyor. Önceden son grup "Diğer araçlar" menüsüne taşınmıyordu.
- `src/app/globals.css`:
  - var-chip, dz-ayar mobil, dz-izin-*, dz-renk-*, dz-tatil-* kuralları eklendi.
  - Tailwind v4 preflight'ın tarih/saat alanı iç dolgu sıfırlaması geri alındı. Orijinalde bu kural yok; saat/tarih girdileri artık 40 px (önce ~38,7 px). Tüm uygulamadaki tarih/saat girdilerini etkiler.

## Sonuç
1718 px genişlikte sekme sekme sınır kutusu karşılaştırması yapıldı.
- Piksel düzeyinde aynı: Firma, Çalışma Saatleri, Cihaz, Araç, Takvim, Çevrimdışı, Saha Görev Formu, E-posta, Güvenlik ve Rapor sekmeleri.
- Yalnız veriden kaynaklı farklar:
  - Logo & Marka: orijinal kiracıda yüklü logo var.
  - İzin ve Tatiller: orijinalde kayıtlı 9 bayram günü var, bizde otomatik 12 gün.
  - Lokasyon & Yakıt: fiyat kaynağı yazısı.

Diğer kontroller:
- E-posta önizlemesi metni birebir aynı. HTML'de tek fark logo hücresi; logo yüklenince aynı hücre üretiliyor.
- Onay penceresi 448×262 ve sınıfları aynı.
- API testleri geçti: toplu kayıt, 422 alan hataları, yakıt il doğrulama, dosya türü reddi, arayüzden kaydet + bildirim.
- Test verisi ve denetim kayıtları silindi, sıra (sequence) sıfırlandı.

## Alternatifler ve kararlar
- Yakıt fiyatları orijinalde saatlik canlı piyasa API'sinden geliyor. Bizde dış servis yok; sabit varsayılanlar "Varsayılan" etiketiyle gösteriliyor.
- Ayarlar `settings` tablosunda `ayar.<ad>` anahtarıyla tutuluyor. Firma alanları mevcut `company_profile` ile, renk paleti `takvim.renk_paleti` ile ortak; böylece PDF ve takvim aynı veriyi kullanıyor.

## Riskler / geri alma
- Tarih/saat girdisi yüksekliği bütün sayfalarda yaklaşık 1,3 px arttı (orijinale uyum). Geri almak için globals.css sonundaki `::-webkit-datetime-edit` bloğunu silin.
- Sayfayı kaldırmak için `src/app/(app)/admin/settings/` ve `src/app/api/settings`, `src/app/api/fuel-settings` klasörlerini silin.
