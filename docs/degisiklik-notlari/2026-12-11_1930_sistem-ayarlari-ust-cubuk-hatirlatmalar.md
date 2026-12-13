# Sistem Ayarları, üst çubuk ve günlük hatırlatma bildirimleri

## Tarih
2026-12-11 19:30

## İsteyen/kaynak
Ürün sahibi: "tüm menüleri tek tek gezip tüm sayfaları birebir yap" (son menü: Sistem Ayarları ve üst çubuk).

## Durum
Tamamlandı.

## Sebep
Orijinalle karşılaştırmada çıkan farklar:
- İzin ve Tatiller'deki bayram listesinde 23 Nisan / 19 Mayıs / 30 Ağustos fazladan vardı; çakışan dini günler düşüyordu.
- Tarih kutuları flatpickr değildi.
- Üst çubukta erişilebilirlik etiketleri ve Çıkış Yap yapısı farklıydı.
- Orijinalin günlük "Hatırlatması" bildirimleri hiç üretilmiyordu.

## Yapılanlar
- `src/lib/tatiller.ts`: yalnız Ramazan/Kurban günlerini veren `dinTatilleri(y)` eklendi; `yilTatilleri` bunu kullanıyor, sonucu değişmedi.
- `src/lib/system-settings.ts`: `leave_religious_holidays` varsayılanı artık `dinTatilleri` ile üretiliyor (yılda 9 gün; orijinal ile aynı).
- `src/app/(app)/admin/settings/ayarlar.tsx`: bayram satırlarındaki tarih kutuları `DateInput` (flatpickr) oldu. Gizli girdi + metin girdisi yapısı orijinal ile aynı.
- `src/components/shell/app-frame.tsx`:
  - etiketler "Menüyü aç", "Hızlı arama (Ctrl+K)", "Hızlı ara (Ctrl+K)";
  - Çıkış Yap artık `<form>` içinde değil, orijinaldeki gibi düz buton (sunucu eylemini `startTransition` ile çağırır).
- Yeni `src/lib/hatirlatma-bildirim.ts` (`gunlukHatirlatmalar`):
  - Ayarlar: `reminder_inapp_enabled`, `reminder_include_overdue`, `reminder_repeat_days`, tür başına `reminder_*_enabled` ve `reminder_*_thresholds`.
  - Takvimdeki hatırlatma verisinden (`takvim.ts` → `hatirlatmalar`, artık dışa açık) "… Hatırlatması" bildirimleri üretiyor.
  - Metin biçimi orijinal ile aynı:
    - iş emri: "IE.. — FİRMA — 3 gün gecikti (08.12.2026)" / "— bugün (…)";
    - birden çok rapor: "N kayıt için vade yaklaşıyor. En yakını: … — durum.".
  - Gecikmişte "warning", diğerlerinde "info".
  - Orijinal zamanlanmış görevle üretiyor; bizde zil listesi yüklenince kullanıcı başına günde bir kez üretiliyor (bellek + veritabanı tekrar denetimi).
- `scripts/seed-orijinal-ornek.ts` ve yerel veritabanı: orijinal firmanın gerçek ad/adres/telefon/e-postası yerine nötr değerler ("Örnek Mühendislik", info@ornek.invalid).

## Sonuç
- Sistem Ayarları, 13 sekme ölçüldü. 9 sekme 0 fark, İzin ve Tatiller de düzeltmeden sonra 0 fark (önce 725).
- Kalan farklar veriden geliyor:

  | Sekme | Fark |
  |---|---|
  | Logo & Marka | Orijinalde yüklü logo var |
  | Lokasyon & Yakıt | Orijinalde dış servisten "Güncel · Kartal" fiyatlar; bizde varsayılan |
  | Firma Bilgileri / Saha Görev Formu | Textarea metin düğümü: React değeri textContent'e yazar; görünen değer aynı |

- Üst çubuk: 37 öğede yalnız okunmamış sayısı farklı. Kullanıcı menüsü ve bildirim paneli yapısı aynı.
- Bildirim zili: bugünkü iki hatırlatma metin, sıra, tür ve adres olarak orijinal ile aynı; ikinci yüklemede tekrar oluşmuyor.

## Alternatifler ve kararlar
- Arka planda zamanlayıcı (cron) yerine "ilk zil yüklemesinde üret" seçildi. Yeni bağımlılık ve süreç gerekmiyor.
- Doğrulanmamış biçimler: "N gün kaldı" metni (orijinalde yalnız "bugün" / "gecikti" görüldü), tek kayıtlı rapor hatırlatmasının biçimi, `reminder_repeat_days` anlamı (gecikmiş hatırlatmanın kaç gün süreceği olarak yorumlandı).
- Yakıt fiyatları dış servisten çekilmiyor. Kullanıcı verisi dışarı gönderilmemesi kuralı ve servis bilinmediği için.

## Riskler / geri alma
- Hatırlatma üretimi hata verirse zil listesi yine açılır (hata yalnız sunucu günlüğüne yazılır).
- Geri almak için `bildirim.ts` içindeki `gunlukHatirlatmalar` çağrısını kaldırmak yeterli.
