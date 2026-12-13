# İSG Katip: liste, ayarlar, Excel içe aktarma, detay, düzenleme ve iş emri kısayolu birebir

## Tarih
2026-12-11

## İsteyen/kaynak
Ürün sahibi: "tüm menüleri, sayfaları, butonları, modalları birebir aynı yap" yönergesi.

## Durum
Tamamlandı (yerelde doğrulandı; commit/push yapılmadı).

## Sebep
İSG Katip sayfaları önceden kendi React tasarımımızla yazılmıştı. Orijinal (fc.duzlem.io) Blade şablonu ve sayfa betikleriyle çalışıyor; görünüm, uç noktalar ve akışlar farklıydı.

## Yapılanlar
- **Liste** (`/admin/isg-katip`): orijinal gövde ve betik olduğu gibi (`src/components/isg-katip/sablon.ts`, `betik.js`). Uç noktalar: `GET /api/isg-katip`, `GET /api/isg-katip/status-counts`, `DELETE /api/isg-katip/{id}`.
- **Ayarlar** (`/admin/isg-katip/settings`): ekipman ↔ departman eşleştirme kartları. Uç nokta: `GET/PUT /api/isg-katip/settings`. `isg_equipment_departments` tablosunun yerine `isg_equipment_matches` geldi (göç 0011/0012).
- **Excel içe aktarma** (`/admin/isg-katip/import`):
  - Orijinal sayfa ve app.js `duzlemIsgAktarim` yardımcıları alındı.
  - Uç noktalar: `POST /api/isg-excel/parse`, `GET parse-status`, `GET parse-chunk`, `POST save-chunk` (`src/lib/isg-excel.ts`). Önizleme oturumu sunucu belleğinde 90 dk tutulur; kayıt 1000'lik parçalarla yapılır.
  - Son parçada ekipman eşleştirme satırları otomatik oluşur.
- **Detay** (`/admin/isg-katip/{id}`) ve **Düzenle** (`/{id}/edit`):
  - Orijinal Blade gövdesi, gömülü `contract` JSON'u ve betik alındı.
  - `PUT /api/isg-katip/{id}` eklendi. Kayıttan sonra detay sayfasına dönülür ve "Sözleşme güncellendi" toastı çıkar.
  - Kırıntılar "İSG Katip › Detay / Düzenle".
- **Oluşturma sayfası kaldırıldı**: orijinalde `/admin/isg-katip/create` 404 veriyor. Bizdeki create sayfası, `form.tsx`, `load.ts` ve `actions.ts` silindi.
- **İş emri kısayolu** (`/admin/work-orders/create?isg_contract_id=<sözleşme no>`):
  - Orijinal "İSG Katip Sözleşmesinden İş Emri" kartı eklendi.
  - Personel TC ile, firma SGK sicil no ile (önce firma, sonra şube) eşleşir. Eşleşmezse "Firma eşleşmedi" / "Personel eşleşmedi" uyarıları çıkar ve eşleşmeyen firma adı arama kutusuna yazılır.
  - Personel kilitlenir: arama kapalı, kilit notu görünür, sözleşme no salt okunur, "İSG ✓" rozeti çıkar.
  - Ürün seçici, eşleşen departmanların ürünleriyle sınırlanır. Eşleşme yoksa "Departman eşleşmedi" bilgisi verilir.
- **Ortak**: `src/components/vanilla/kureseller.tsx` (toastr, confirmDialog/confirmDelete, esc/escapeHtml, duzlemMenuKonumla, duzlemFormHata). `flatpickr-init.js` orijinalden alındı. İlgili CSS (`.status-tab`, `.eq-card`, `.dept-*`, `isg-*` animasyonları, `.drop-active`) `globals.css`'e eklendi.

## Sonuç
Orijinalle öğe öğe ölçüm (konum, boyut, renk, yazı):

| Sayfa | Sonuç |
|---|---|
| Liste | 133/133 öğe aynı |
| Ayarlar | 40/40 öğe aynı |
| İçe aktarma | 36/36 öğe aynı |
| Detay | 104 öğe; farklar yalnızca veri metni (sözleşme no, firma, ad, tarih) |
| Düzenle | 86 öğe; fark yalnızca sözleşme no |
| İş emri kısayolu | metni olan 62 öğenin 57'si aynı; farklar veriden (uzun firma adı satır kaydırıyor) |

İşlev testleri yerelde nötr test verisiyle yapıldı:
- Excel önizleme, kaydetme, güncelleme, boş dosya (422) ve süresi dolmuş oturum (404).
- Düzenleme kaydı ve 422/404 hata yolları.
- İş emri kısayolunda eşleşen ve eşleşmeyen senaryolar.

Test verileri silindi ve diziler sıfırlandı.

## Alternatifler ve kararlar
- Orijinal Excel dosyasını kuyrukta okuyor. Bizde dosya yüklenirken hemen okunuyor. İstemci yine `parse-status` ile ilerlemeyi sorguluyor ve ilk yanıtta "bitti" alıyor.
- İş emri formu React kaldı (önceden birebir ölçülmüştü). Kısayol davranışı bu forma eklendi; orijinal betik taşınmadı.

## Riskler / geri alma
- Önizleme oturumu bellekte tutulur. Birden çok sunucu örneğinde aynı örneğe gitmek gerekir; tek örnekte sorun yok.
- Kısayolda personel eşleştiğinde orijinal kartın gösterdiği rozet görülemedi (orijinal veride eşleşme yok). Bizde eşleşmede rozet gösterilmiyor.
- Eski sayfaların yedekleri iş klasöründe duruyor. Geri almak için `isg_equipment_matches` göçü ve silinen dosyalar geri yüklenir.
