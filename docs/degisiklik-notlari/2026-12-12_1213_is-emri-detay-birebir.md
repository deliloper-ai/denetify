# İş Emri Detayı sayfası orijinal şablondan birebir yeniden yazıldı

- **Tarih:** 2026-12-12 12:13
- **İsteyen / kaynak:** Kullanıcı: "evet devam et". Bu, "İş Emri detay sayfasını baştan yazıp diğer detay sayfalarına geçeyim mi?" sorusuna verilen onay.
- **Durum:** Tamamlandı

## Sebep
`/admin/work-orders/{id}` sayfası React ile yeniden kurulmuştu. Ölçümde orijinalden belirgin biçimde farklı çıktı:
- Görünür öğelerde 225'e karşı 221.
- Sınıf imzası karşılaştırmasında (gizli pencereler dahil) 427'ye karşı 244.

Eksikler:
- "Tüm Raporları Birleştir" düğmesi ve mobil "Diğer" menüsü.
- Gönderim, onaysız İSG sözleşmesi, toplu düzenleme ve etiket ilerleme pencerelerinin orijinal yapısı.
- Sınıflar ve renkler.

## Yapılanlar
- **`src/components/is-emri/sablon.ts`:** Orijinal sayfanın `<main>` gövdesi. 70 KB'lık HTML, 850 karakterlik 83 parça hâlinde aktarıldı ve her parça hash ile doğrulandı. Değişiklikler:
  - Mutlak `fc.duzlem.io` adresleri göreli yapıldı.
  - İş emri kimliği `__ID__` yer tutucusuyla değiştirildi.
  - Satır içi betikler çıkarıldı.
- **`src/components/is-emri/betik.js`:** Orijinal sayfa betikleri birebir: iki satır içi betik ile `gonderimler.js`, `etiket-arka-plan.js` ve `report-label-actions.js`. Uyarlamalar:
  - `workOrderData`, `CURRENT_USER_ID` ve `WORK_ORDER_ID` parametre olarak gelir.
  - `DOMContentLoaded` ve `load` dinleyicileri, tüm betikler çalıştıktan sonra sırayla çağrılır.
  - `onclick` özniteliklerinin aradığı üst düzey işlevler `window`'a bağlanır.
  - `etiket-arka-plan.js` içindeki `module.exports` dalı kaldırıldı.
- **`src/components/is-emri/detay.tsx`:** Gövde ile betiği tek kez kurar (`useTekKur`). İzin yoksa "Raporları Gönder" ve "Düzenle" düğmelerini gövdeden çıkarır.
- **`src/app/(app)/admin/work-orders/[id]/page.tsx`:** Bizim veritabanından orijinal `workOrderData` JSON biçimini üretir (alanlar, rozet HTML'leri, `is_ready`, rapor `approval_status` eşlemesi).
- Eski `reports-panel.tsx` ve `send-button.tsx` silindi (başka yerde kullanılmıyordu).
- **Yeni uç noktalar** (orijinal adresler ve yanıt biçimleri):
  - `GET /api/work-orders/{id}/suggested-emails`: firma e-postası "(Firma)" ve iş emri yetkilisi "(Yetkili)".
  - `POST /api/work-orders/{id}/send-reports`: mevcut `sendWorkOrderReports` eylemini çağırır. `kapsam=gonderilmemis` seçilirse yalnız gönderilmemiş raporlar gider.
  - `POST /api/work-orders/{id}/reports/bulk-reschedule` ve `/preview`: mevcut `bulkEditReports` eylemini çağırır.
  - `GET /api/work-orders/{id}/download-reports-merged-pdf`: tamamlanmış raporları tek PDF'te birleştirir. Atlanan rapor sayısı `X-Atlanan-Rapor` başlığında döner.
  - `GET /api/work-orders/helpers/personnel`: onaylayacak kullanıcı listesi.
  - `GET /admin/work-orders/{id}/gonderimler`: `gonderimler.js` için gönderim geçmişi.
- **`src/app/globals.css`:** Vanilla gövdeli sayfalarda (`[data-dz-vanilla]`) Tailwind v3 sırası taklit edildi: `hidden` ile `inline-flex`, `flex` veya `block` birlikteyse öğe gizli kalır. Duyarlı görünürlük sınıfı (`sm:inline-flex` vb.) taşıyan öğeler bu kuralın dışında tutuldu. Bu kural olmadan "Raporları Gönder" düğmesi orijinalde gizliyken bizde görünüyordu.

## Sonuç
- **Görünür öğe ölçümü:** orijinal 225, biz 224. Kalan 9 farkın tamamı veriden geliyor:
  - Gizlenmiş e-postalar: gönderim alıcısı ve personel giriş e-postası.
  - M.26.00001 bizim DB'de "dolduruluyor" ve atanmış durumda; orijinalde atanmamış havuz raporu.
- **Tüm DOM (gizli öğeler dahil):** orijinal 427, biz 423. Fark şunlardan geliyor:
  - Orijinalde gövdedeki `<script>` etiketleri.
  - Yukarıdaki M.26.00001 hücreleri.
  - Orijinalde daha önce açılmış onaylayıcı listesinin seçenekleri.
- **Uç noktalar oturum açık sekmede denendi:** hepsi 200 döndü ve yanıt biçimleri orijinalle aynı. Birleşik PDF 234 KB oldu, atlanan rapor sayısı 4.
- **Arayüz denendi:** seçim sayacı, Toplu Düzenle penceresi, onaylayıcı listesi, Toplu İşlemler menüsü ve "Sıradaki raporu doldur" bağlantısı çalışıyor.
- `tsc --noEmit` (`.next/types` hariç) ve `eslint` temiz.

## Alternatifler ve kararlar
- React bileşeniyle tek tek benzetmek yerine orijinal gövde ve betik kullanıldı. Böylece metin, sınıf ve davranış birebir kalıyor; aynı yöntem Roller ve İSG Katip sayfalarında da kullanılmıştı.
- Birleşik PDF için ek PDF kitaplığı kurulmadı. Raporların HTML gövdeleri sayfa sonlarıyla art arda tek belgede basılıyor.
- Gönderimde orijinalin "rapor sayısı eksik" ve "onaysız İSG sözleşmesi" ön denetimleri henüz yok; bizde bunlara karşılık veri bulunmuyor. Betik bu yanıtları anlayacak durumda.
- M.26.00001'in DB durumu sıfırlanmadı. Rapor formu sekmesi açık olduğundan kullanıcının çalışması bozulmasın diye seed yeniden çalıştırılmadı. `scripts/seed-orijinal-ornek.ts` yeniden çalıştırılınca orijinal duruma döner.

## Riskler / geri alma
- Yeni CSS kuralı tüm vanilla gövdeli sayfaları etkiler. Ancak yalnız orijinalde de gizli olması gereken öğeleri gizler.
- Geri almak için:
  - `src/components/is-emri/` klasörünü ve yeni rota klasörlerini silin.
  - `page.tsx` dosyasını önceki sürümüne döndürün (proje git deposu olmadığı için önceki sürüm bu nottaki tanımdan yeniden kurulmalı).
  - globals.css'teki `[data-dz-vanilla] .hidden…` satırını kaldırın.
