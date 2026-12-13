# Rapor formunda takvim (flatpickr) ve /dogrula sonuç ekranı

- **Tarih:** 2026-12-12 16:00
- **İsteyen / kaynak:** Kullanıcı — "ikisini de yap sonra zipi yenile". İki iş: flatpickr eklenmesi ve orijinal /dogrula formuna deneme kodunun bir kez gönderilmesi.
- **Durum:** Tamamlandı

## Sebep
- **Takvim:** rapor formundaki tarih alanları (muayene, rapor, sonraki muayene tarihi) orijinalde flatpickr takvimiyle açılıyor. Bizde düz metin kutusuydu.
- **`/dogrula`:** tanıtım sitesindeki doğrulama formunun gönderim sonrası ekranı yoktu.

## Yapılanlar
- **Takvim:** orijinalin `flatpickr-init` dosyası projede zaten vardı: `src/components/vanilla/flatpickr-init.js`, CSS'i `globals.css` içinde. Önceki notta "eklenmedi" denmişti; bu yanlıştı, bu notla düzeltildi.
- `src/components/rapor-form/form.tsx`:
  - `window.flatpickr` yoksa bu modül form betiklerinden önce yükleniyor. Orijinalde de `app.js`, `[data-datepicker]` görünce aynı dosyayı yüklüyor.
  - Sayfadan çıkınca takvim örnekleri `destroy()` ediliyor.
- **`/dogrula`:** orijinale bir kez `DZL-ORNEK-2418` gönderildi. Sonuç sayfaları yalnız GET ile okundu.
  - `POST /dogrula` → `303 /dogrula/{KOD}`.
  - `GET /dogrula/{kod}`: kod yalnız harf, rakam ve tireden oluşuyorsa 200 döner; değilse "Sayfa bulunamadı" (404).
  - Kod büyük harfe çevrilip kutuya yazılır.
  - `DZL-ORNEK-2418` için "Geçerli" kartı gösterilir; diğer kodlar için "Bu koda ait bir rapor bulunamadı." uyarısı.
  - Sonuç sayfasında `hreflang` bağlantıları ve "Son güncelleme" satırı yoktur; robots etiketi `noindex, follow` olur.
- **Yeni ve değişen dosyalar:**
  - `src/lib/front/dogrula.ts` (yeni): sonuç sayfası üretimi (orijinal işaretleme).
  - `src/app/front-sayfa/[...yol]/route.ts`: `/dogrula/{kod}` için GET, `/dogrula` için POST eklendi.
  - `src/proxy.ts`: `/dogrula/{kod}` ön yüze yönlendiriliyor (oturum istemiyor).

## Sonuç
- **Takvim:** rapor 4 formunda üç tarih alanında da takvim açılıyor. Takvim Türkçe, haftası pazartesiden başlıyor, saat seçimi var. Uygulama içinde başka sayfaya geçince takvim kalıntısı kalmıyor. Konsolda hata yok.
- **`/dogrula`:** dört durumda yerel çıktı orijinalle karşılaştırıldı: geçerli kod, bulunmayan kod, küçük harfli kod, kısa kod.
  - Dördünde de normalleştirilmiş HTML'de fark yok. Normalleştirme: alan adı öneki, Cloudflare e-posta koruması, ölçüm etiketleri ve CSRF jetonu ayıklandı.
  - `A_B` gibi geçersiz kodlar 404 veriyor.
  - Tarayıcıda formdan gönderim kartı gösteriyor.

## Alternatifler ve kararlar
- **Takvimin kapsamı:** orijinal, takvimi panelde tarih alanı olan her sayfada çalıştırıyor. Bizde React sayfaları kendi `DateInput` bileşenini kullanıyor; burada yalnız orijinal betikle çalışan rapor formuna bağlandı.
- **Boş kod gönderimi:** orijinalde ölçülmedi (izin yalnız tek gönderim içindi). Boş kod `/dogrula` sayfasına geri yönleniyor.
- **`/demo`:** gönderimi gerçek bir "beni arayın" talebi oluşturacağı için ölçülmedi ve yapılmadı.

## Riskler / geri alma
- **Geri alma:**
  - `form.tsx` içindeki `flatpickr-init` yükleme satırı silinir.
  - `dogrula.ts` silinir; route ve proxy değişiklikleri geri alınır.
