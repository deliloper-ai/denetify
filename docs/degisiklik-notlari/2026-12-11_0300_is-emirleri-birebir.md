# İş Emirleri modülü orijinal DÜZLEM ile birebir

- **Tarih:** 2026-12-11 03:00
- **İsteyen / kaynak:** Kullanıcı: "TÜM SAYFALARA TEK TEK GİDİP ... BİREBİR AYNI"
- **Durum:** Tamamlandı

## Sebep
İş emri liste/form/detay ekranları orijinalden farklıydı; "Benim İş Emirlerim" adresi ve iş emri işlem geçmişi sayfası yoktu.

## Yapılanlar
- `work-orders/list.tsx` (+ `page.tsx`, `my/page.tsx`): orijinal liste; toplu seçim, alttaki "N seçildi · Raporları gönder" çubuğu, üç nokta menü (Görüntüle, İşlem Geçmişi, Düzenle, Farklı Kaydet, Onay İçin Klonla, Özet İndir, Saha Formu İndir, İptal Et, Sil).
- `work-orders/wo-bulk.tsx`: seçim bağlamı, Rapor Gönder penceresi (alıcı etiketleri, önerilen alıcılar, kapsam, özet), İş Emrini İptal Et penceresi.
- `work-orders/form.tsx`: orijinal form (Müşteri Bilgileri / İş Emri Ayarları, personel sözleşme kartları, "Ekle" menüsü: Ürün/Hizmet Ekle + Tekliften Aktar (sıralanabilir tablo), Görev Atama Önizleme: rapor bazında personel seçimi).
- `lib/work-orders.ts`: kalem başına `assignees` (rapor bazında atama); düzenlemede yalnız başlanmamış raporların ataması değişir. Durum adları/renkleri orijinal (Başlanmadı, Kısmen tamamlandı, Tamamlandı, Gönderildi, İptal edildi).
- `work-orders/actions.ts`: `cloneWorkOrder`, `woRecipients`, `sendWorkOrderReports`, `bulkEditReports` (önizleme + kaydet, saat yerleştirme); Müşteri Yetkilisi zorunlu.
- `work-orders/[id]/page.tsx`: orijinal detay (üst kart, Gönderimler, 4 özet kutusu, bilgiler, adres + Haritada Göster, personel + sözleşme no, Raporlar kartı: Sıradaki raporu doldur, Toplu Düzenle, Toplu İşlemler → Etiket/Hızlı Etiket/Karekod).
- `work-orders/[id]/history/page.tsx`: tam sayfa işlem geçmişi.
- `print/work-orders/[id]/summary`, `print/work-orders/[id]/field-form`: Özet PDF ve Saha Formu (tarayıcıdan PDF).
- `offers/create?offer=` → iş emri formuna teklif kalemleri hazır gelir.

## Sonuç
Tarayıcıda test edildi: liste, seçim çubuğu, menü, Rapor Gönder penceresi (göndermeden), düzenle-kaydet, detay, toplu düzenle önizleme, özet yazdırma.

## Alternatifler ve kararlar
- "Onay İçin Klonla"nın orijinaldeki tam davranışı sayfadan okunamadı; aynı firma/kalem/personelle yeni iş emri açacak şekilde yapıldı. Kullanıcıya doğrulatılacak.
- Personel müsaitliği (izin/takvim) henüz hesaba katılmıyor; yerleştirme 08:00–18:00 penceresinde sıralı.

## Riskler / geri alma
- `contactUserId` artık zorunlu: yetkilisi olmayan eski iş emirleri düzenlenirken yetkili seçmek gerekir.
