# Teklif / Rapor Taslakları listeleri birebir, Analiz süzgeç kabı düzeltmesi

## Tarih
2026-12-11 18:30

## İsteyen/kaynak
Ürün sahibi: "tüm menüleri tek tek gezip tüm sayfaları birebir yap".

## Durum
- Listeler tamamlandı.
- Taslak düzenleyicileri (teklif ve rapor: oluştur / düzenle / farklı kaydet) orijinal Quill paketine bağlı; izin bekliyor.

## Sebep
Teklif Taslakları ve Rapor Taslakları listeleri orijinalden tamamen farklıydı. Analiz süzgeçlerinde fazladan bir sarmalayıcı div vardı.

## Yapılanlar
- Analiz:
  - `TagMultiSelect` bileşenine `id` özelliği eklendi; Analiz süzgeçlerindeki dış `div#ds-select-*` kaldırıldı.
  - Orijinal kitaplık, Blade'deki kabı doğrudan `tag-ms-container` yapıyor.
- Teklif Taslakları:
  - `src/components/teklif-taslak/{sablon.ts,betik.js,liste.tsx}`: orijinal liste gövdesi ve betiği.
  - `src/lib/teklif-taslak-api.ts`.
  - Uçlar: `GET /api/offer-templates`, `GET /api/offer-templates/{id}/preview` ({status, html}; örnek olarak ilk teklif, seçilen taslağın metinleriyle — `offerPdfHtml`'e taslak parametresi eklendi), `DELETE /api/offer-templates/{id}`.
  - `/admin/offer-templates/{id}` orijinaldeki gibi 404.
  - `/admin/offer-templates/{id}/save-as` eklendi (geçici olarak bizim form; aynı adla yeni taslak).
  - Kaydedince listeye dönüş ve "Taslak kaydedildi." / "Yeni taslak oluşturuldu." mesajı.
  - Sayfa başlıkları ve kırıntılar orijinal.
- Rapor Taslakları:
  - `src/components/rapor-taslak/{sablon.ts,betik.js,liste.tsx}` ve `src/components/vanilla/report-templates-ortak.js` (orijinal).
  - `src/lib/rapor-taslak-api.ts`.
  - Uçlar: `GET /api/report-templates`, `PATCH /api/report-templates/{id}/toggle-status`, `DELETE /api/report-templates/{id}`, `GET /api/report-templates/{id}/download-excel`.
  - `/admin/report-templates/{id}/save-as` eklendi (düzenleyici "Farklı Kaydet" kipinde).
  - Başlıklar orijinal: "Yeni Rapor Taslağı", "Rapor Taslağı Düzenle", "Rapor Taslağı Farklı Kaydet".

## Sonuç
- Ölçümler (orijinal ↔ bizim):

  | Sayfa | Sonuç |
  |---|---|
  | Analiz | Yalnız "Oluşturulma" zaman damgası farklı / 565 |
  | Teklif Taslakları listesi | 0 fark / 52 |
  | Rapor Taslakları listesi | 0 fark / 54 (2 yalnız renk gösterimi) |

- İşlev:
  - Teklif taslağı: farklı kaydet → listede yeni taslak + toast → satır menüsünden sil (onay "Taslağı Sil") → silindi; önizleme ucu HTML döndürüyor.
  - Rapor taslağı: satır menüsü, Pasif Yap / Aktif Yap ("Durum güncellendi"), farklı kaydet sayfası açılıyor.
- Test verisi ve denetim kayıtları temizlendi.

## Alternatifler ve kararlar
- Rapor taslağı "Önizle": orijinal, taslak içeriğinden sunucuda PDF üretiyor (`/api/report-templates/preview-pdf`). Bizim veri modelimiz farklı (draftSchema); bizim yazdırma önizlemesi (`/print/report-templates/{id}`) açılıyor.
- Taslak düzenleyicileri: orijinal `quill-editor-*.js` paketi (Quill + lodash + Sortable + TipTap) üçüncü taraf kitaplık içeriyor. Paket ekleme izni alınmadan taşınmadı; mevcut düzenleyicilerimiz duruyor.

## Riskler / geri alma
- Eski liste sayfaları `$CLAUDE_JOB_DIR/tmp/{ot-liste-yedek,rt-liste-yedek,ot-detay-yedek}.tsx` (iş dizini silinince kaybolur).
