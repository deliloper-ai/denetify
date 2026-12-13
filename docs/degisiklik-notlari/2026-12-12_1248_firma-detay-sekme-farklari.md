# Firma detayı (/admin/companies/{id}) sekme farkları giderildi

- **Tarih:** 2026-12-12 12:48
- **İsteyen / kaynak:** Kullanıcı: "tamam devam et hızlı bitir kanka" (menü menü birebir ölçüm)
- **Durum:** Tamamlandı

## Sebep
Orijinalle görünür öğe ölçümünde Firma Bilgileri sekmesi birebir (79/79) çıktı. Diğer altı sekmede her birinde bir öğe eksikti.
İş Emri ve Rapor sekmelerinde ise sütun genişlikleri 1–5 px farklıydı.

## Yapılanlar
- `src/app/(app)/admin/companies/[id]/detail.tsx`:
  - Şubeler, Yetkili, Teklif, İş Emri, Rapor ve Dosya sekme içerikleri, orijinaldeki `x-show` sarmalayıcısı gibi ek bir `<div>` içine alındı.
  - İş Emri ve Rapor tablolarının "İşlem" hücresinde bağlantılar arasına orijinal Blade'deki boşluk (`{" "}`) eklendi. Inline-flex düğmeler arasındaki bu boşluk sütun genişliğini belirliyor.

## Sonuç
Sekme sekme ölçüm (orijinal / bizde, fark):
- Bilgiler: 79/79
- Şubeler: 67/67, 0
- Yetkili: 83/83, 0
- Teklif: 113/113, 0
- İş Emri: 70/70, 0
- Rapor: 152/152
- Dosya: 63/63, 0

Rapor sekmesindeki tek fark M.26.00001'in durum rozeti. Yerel veride bu rapor "Dolduruluyor", orijinalde "Başlangıç" görünüyor; kod farkı değil, veri farkı.

## Alternatifler ve kararlar
Orijinal tüm sekmeleri gizli olarak sayfada tutuyor (Alpine `x-show`), bizde yalnız etkin sekme çiziliyor. Görünür çıktı aynı olduğu için bu fark bırakıldı.

## Riskler / geri alma
Yalnız işaretleme sarmalayıcısı ve boşluk değişti, davranış değişmedi. Geri almak için iki değişiklik geri çevrilir.
