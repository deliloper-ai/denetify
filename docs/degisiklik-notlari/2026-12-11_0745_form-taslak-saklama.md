# Form taslak saklama (FormAutosave) orijinalle birebir

## Tarih
2026-12-11 07:45

## İsteyen/kaynak
Ürün sahibi: "tüm girişler, sistemler birebir aynı olmalı".

## Durum
Tamamlandı.

## Sebep
Orijinal, `form[data-autosave]` taşıyan formlarda yarım kalan girişleri tarayıcıda saklıyor ve geri yüklemeyi öneriyor (build/assets/form-autosave-*.js). Bizde öznitelik vardı ama davranış yoktu.

## Yapılanlar
- `src/components/shell/form-autosave.tsx`: orijinal FormAutosave sınıfının birebir karşılığı.
  - anahtar `form.draft.{form}.{kullanıcı}`; 24 saat ömür; 600 ms gecikmeli kayıt;
  - "Taslak kaydedildi" rozeti;
  - "Kaydedilmemiş taslak bulundu — Devam Et / Sil" bandı;
  - ilk 12 saniye yükleme izleme; `autosave:clear` olayı.
  - Fark: React denetimli alanlarda da çalışsın diye değer yerel ayarlayıcıyla yazılıyor.
- `(app)/layout.tsx`: `<FormAutosaveKur userId>` her sayfa geçişinde formları bağlıyor.
- Orijinaldeki gibi `data-autosave` eklendi:
  - firma (oluştur/düzenle);
  - cihaz (oluştur `device-create`, düzenle `device-edit-{id}`; farklı kaydet sayfasında yok);
  - araç (oluştur/düzenle);
  - departman (oluştur/düzenle).
- Başarılı kayıtta `taslakSil(form)` çağrılıyor (orijinal: `autosave:clear`).

## Sonuç
Tarayıcıda denendi:
- Plaka yazıldı → `form.draft.vehicle-create.1` kaydedildi, rozet göründü.
- Sayfa yenilendi → bant "1 sn önce otomatik kaydedildi" dedi; "Devam Et" ile değer geri geldi.
- Firma formunda (React denetimli) geri yüklenen değerin üzerine yazmaya devam edilebildi, yani React durumu da güncelleniyor.
- Deneme taslakları silindi. tsc ve eslint temiz.

## Alternatifler ve kararlar
- `data-mask="turkish-plate"`: orijinalin hiçbir betiğinde bu maskenin kodu yok; orijinalde de yalnız öznitelik. Taşınacak davranış yok.
- Teklif formu: önceden orijinalin "Kaydedilmemiş bilgiler / Geri yükle / Yeni form" penceresiyle kurulmuş kendi taslak düzeneği korunuyor; dokunulmadı.
- Ürün ve dokümantasyon formları o menüler taşınırken eklenecek (orijinalde `product-create`, `product-edit-{id}`, `documentation-create`).

## Riskler / geri alma
- Bağlayıcı bileşen layout'tan çıkarılırsa davranış tamamen kapanır.
- localStorage'da yalnız `form.draft.*` anahtarları kullanılıyor. Parola ve dosya alanları saklanmıyor.
