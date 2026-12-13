# Dokümantasyonlar liste/oluştur birebir + vanilla çift kurulum düzeltmesi

## Tarih
2026-12-11 16:40

## İsteyen/kaynak
Ürün sahibi: "tüm menüleri tek tek gezip tüm sayfaları birebir yap".

## Durum
Tamamlandı (liste + oluştur). Detay/düzenle orijinalde kayıt olmadığı için karşılaştırılamadı; mevcut React sürümü duruyor.

## Sebep
Bizim Dokümantasyonlar listesi orijinalden farklıydı (başlık kartı, filtreler, kart listesi, sayfalama, işlem menüsü).

## Yapılanlar
- `src/components/dokumanlar/{sablon.ts,betik.js,sayfa.tsx}`: orijinal Blade gövdeleri ve sayfa betikleri olduğu gibi (yalnızca localStorage token yönlendirmesi çıkarıldı, mutlak fc.duzlem.io adresleri göreliye çevrildi).
- `src/lib/dokuman-api.ts` + `src/app/api/documentations/route.ts` (GET liste {success,data,pagination}, POST multipart) ve `[id]/route.ts` (DELETE). Doğrulama 422 {success:false,errors}.
- `src/lib/urun-api.ts`: eski küçük dokümantasyon arama fonksiyonu kaldırıldı (ürün seçicisi yeni ucu kullanıyor).
- `src/components/vanilla/kureseller.tsx`: toastr(mesaj, başlık) başlığı gösterir; `window.confirmAsync` eklendi; onay düğmesi varsayılanı orijinaldeki gibi "Onayla"; `duzlemFormHata.otomatik=false`.
- `src/components/vanilla/tek-kur.ts` (`useTekKur`): sayfa betiği kök öğe başına bir kez kurulur. İSG Katip (liste/ayarlar/aktar/detay/düzenle) ve Dokümantasyon sarmalayıcıları buna geçirildi. Geliştirmede StrictMode çift efekti dinleyicileri iki kez bağlıyor, formu iki kez gönderiyordu.

## Sonuç
- Ölçüm: liste 0 fark / 43, oluştur 0 fark / 51.
- İşlev: boş ad → alan hatası + tek toast; dosyalı kayıt → listeye dönüş + "Dokümantasyon başarıyla oluşturuldu!"; İndir bağlantısı dosyayı döndürüyor; Sil → "Onaylıyor musunuz?" + Onayla/İptal → silindi toastı. Tek kayıt oluştuğu doğrulandı.
- Test verisi (kayıtlar, dosyalar, denetim kayıtları) silindi, diziler sıfırlandı.

## Alternatifler ve kararlar
- Oluşturan bilgisi ayrı sütun yerine "created" denetim kaydındaki kullanıcıdan okunuyor (şema değişikliği gerekmedi).
- Detay/düzenle: orijinal kaydı olmadan birebir taşınamaz; bir kayıt eklenince orijinalden alınmalı.

## Riskler / geri alma
Eski sayfalar `$CLAUDE_JOB_DIR/tmp/dok-yedek/` altında yedekli (iş dizini silinince kaybolur). Geri almak için `src/app/(app)/admin/documentations/{page.tsx,create/page.tsx}` eski React sürümüne döndürülür.
