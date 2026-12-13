# Teklifler modülü orijinal DÜZLEM ile birebir

- **Tarih:** 2026-12-11 01:35
- **İsteyen / kaynak:** Kullanıcı: "TÜM SAYFALARA TEK TEK GİDİP SONRA TEK TEK BİZDE YAPA YAPA GİDECEKSİN ... BİREBİR AYNI"
- **Durum:** Tamamlandı

## Sebep
Teklif ekranları (liste, oluştur/düzenle, detay, işlem geçmişi) orijinal fc.duzlem.io ekranlarından farklıydı. Hedef, adres, düzen, düğme ve pencerelerin birebir aynı olması.

## Yapılanlar
- `src/app/(app)/admin/offers/page.tsx`: modern liste (sütun filtreleri, durum ikonlu rozet, iş emri bağlantısı, üç nokta menü: Görüntüle / PDF İndir / İşlem Geçmişi / Düzenle / Kopyala / İş Emrine Dönüştür / Durum Değiştir / Sil).
- `src/app/(app)/admin/offers/form.tsx`: orijinal form; aranabilir firma/yetkili/şube seçimi, "Yeni Şube" penceresi, Ürün/Hizmet Seç penceresi (arama + sayfalama), Fiyat Düzenle penceresi, adet artı/eksi, AK/KD rozeti, Ek Ayarlar + Özet kutusu, "Kaydedilmemiş bilgiler — geri yüklensin mi?" taslak kurtarma.
- `offers/actions.ts`: Firma Yetkilisi ve Teklif Taslağı zorunlu (orijinaldeki gibi).
- `offers/create`, `offers/[id]/edit`: başlıklar "Yeni Teklif Oluştur" / "Teklif Düzenle", "Geri Dön" düğmesi.
- `offers/[id]/page.tsx`: orijinal detay (başlık kartı, Gönderimler, Firma/Şube/Yetkili + İletişim Bilgileri, #sekmeler: Teklif Dosyası, İş Emirleri, Muayeneler, Dosyalar, Geçmiş).
- `offers/[id]/history/page.tsx`: tam sayfa İşlem Geçmişi (Teklif Özeti, Müşteri Etkileşimi, İşlem Akışı).
- `offers/[id]/duplicate`, `offers/[id]/pdf/download`: orijinal adresler.
- Ortak: `components/history.tsx` (zaman çizelgesi, "N kez" birleştirme, "Sonrasında:" kutusu), `components/files/*` (Dosyalar sekmesi, yükleme/silme), `components/ui/hash-tabs.tsx`, `mini-table.tsx`, `alert-dialog.tsx`, `row-menu.tsx`, `data-table.tsx`.
- `components/shell/sidebar.tsx`: "Menüyü Düzenle" artık sürükle-bırak sıralama + "Bitti".
- `lib/utils.ts`: para biçimi "1.500,00 ₺" (orijinal).

## Sonuç
Tarayıcıda test edildi: liste, düzenleme (ürün ekleme, fiyat değiştirme, kaydetme → detaya yönlenme), detay sekmeleri, dosya yükleme/silme, tam sayfa geçmiş.

## Alternatifler ve kararlar
- PDF: sunucuda PDF üretimi (headless tarayıcı) yok; `/pdf/download` yazdırma sayfasına yönlenir, tarayıcıdan PDF kaydedilir.
- Menü sırası tarayıcıda (localStorage) tutulur.

## Riskler / geri alma
- Para biçimi değişikliği tüm ekranları etkiler (₺ sona geçti).
- Yetkili/taslak zorunluluğu eski kayıtları etkilemez, yalnızca yeni kaydetmelerde istenir.
