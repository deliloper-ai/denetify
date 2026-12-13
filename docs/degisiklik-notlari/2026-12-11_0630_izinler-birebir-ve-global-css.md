# İzinler & Tatil birebir + global CSS düzeltmeleri (space-*, font, sayfa başlığı)

## Tarih
2026-12-11 06:30

## İsteyen/kaynak
Ürün sahibi — "tüm menüleri tek tek gezip tüm sayfaları birebir yap" talimatı (fc.duzlem.io ile karşılaştırma).

## Durum
Tamamlandı (yerelde test edildi, test verisi temizlendi).

## Sebep
- /admin/leaves sayfası eksikti.
- Karşılaştırmada global farklar çıktı:
  - **space-y / space-x:** Tailwind v4'te bunlar `:where()` + margin-block-end ile uygulanıyor. Orijinaldeki v3 ise sonraki kardeşe yüksek özgüllüklü margin-top veriyor. Sonuç: `space-y-3` içindeki `mt-4` gibi sınıflar bizde fazladan boşluk açıyordu (İzin modalı 4px uzundu).
  - **Font:** Biz Inter'ı next/font ile web fontu olarak yüklüyorduk. Orijinal `Inter, system-ui, -apple-system, sans-serif` diyor ama Inter'ı yüklemiyor, yani sistem fontu kullanılıyor. Tüm metinler ~%3 genişti.
  - **PageHeader:** Kart sınıfları orijinalden farklıydı (çerçevesiz, `text-2xl font-bold`; yükseklik 113 / 115).

## Yapılanlar
- **İzinler & Tatil — yeni dosyalar:**
  - `src/lib/leaves.ts`;
  - `src/app/api/leave-requests/*` (liste/oluştur, approve/reject/cancel, balance);
  - `src/app/api/leave-types`;
  - `src/app/(app)/admin/leaves/{page.tsx,hub.tsx,leaves.css,export/route.ts,[id]/page.tsx}`.
- **İzinler & Tatil — orijinal leaveHub birebir karşılığı:**
  - sekmeler ve sayaçlar, bakiye kartları;
  - Yeni İzin Talebi modalı: başkası adına talep, yarım gün, belge, bayram uyarısı;
  - red modalı ve onay/iptal onay pencereleri;
  - sayfalama;
  - CSV dışa aktarım: BOM, `;` ayraç, orijinal başlıklar ve dosya adı.
- **Tatiller:** `src/lib/tatiller.ts` orijinal tatil verisiyle aynı. Takvim de bu modülü kullanıyor; 2027 Ramazan tarihi düzeltildi.
- **Breadcrumb:** Takvim ve İzinler sayfalarına eklendi.
- **globals.css:** v3 uyumlu `space-y-*` / `space-x-*` katmanı eklendi (kullanılan tüm değerler + `sm:space-x-4`).
- **Font:**
  - `layout.tsx` içinden next/font (Inter, Geist Mono) kaldırıldı;
  - `--font-sans` / `body` için orijinal yığın kullanılıyor;
  - mono için Tailwind'in varsayılan yığını kullanılıyor.
- **PageHeader:**
  - varsayılan, orijinaldeki en yaygın kart oldu (`border shadow-sm rounded p-6`, `text-h2 font-semibold`, 40px ikon, `mb-4 sm:mb-0`);
  - sayfa farkları için `cls` parametresi eklendi;
  - otomatik geri düğmesi orijinal gri "Geri Dön" oldu.
- **Sınıflar orijinalle eşitlendi:** Teklifler (liste/oluştur/düzenle) ve İş Emirleri (liste/benim/oluştur) başlık ve düğme sınıfları.

## Sonuç
- **Ölçümler orijinalle birebir:**
  - İzin modalı (1455,374,448,485);
  - İş Emri ve Teklif başlık kartları (konum ve yükseklik);
  - başlık metin genişliği (311 = 311).
- **Formlar:** Firma ve Personel oluşturma formlarındaki tüm alan konumları aynı.
- **Yerel testler:**
  - 422 doğrulamaları, mazeret limiti, çakışma, belge zorunluluğu ve işe giriş tarihi kontrolü çalışıyor;
  - yarım gün talep, onay ve red (gerekçeli) çalışıyor;
  - CSV ve detay sayfası çalışıyor.
- **Temizlik:** leave_requests, geçici personel ve audit kayıtları silindi, sekanslar sıfırlandı.

## Alternatifler ve kararlar
- **space-y:** Her sayfadaki `mt-*` sınıflarını tek tek silmek yerine global uyum katmanı seçildi. Orijinal markup aynen korunabiliyor.
- **Font:** Inter'ı yüklemeye devam etmek, Inter yüklü olmayan makinelerde orijinalden farklı görünüm demekti. Orijinal davranış kopyalandı.

## Riskler / geri alma
- **Kapsam:** space-* ve font değişikliği tüm sayfaları etkiler (orijinale yaklaştırır). Geri almak için:
  - globals.css sonundaki "Orijinal Tailwind v3 space-x/y" bloğunu silin;
  - layout.tsx'te next/font'u geri ekleyin.
- **PageHeader:** Henüz birebir karşılaştırılmamış sayfaların (Cihazlar, Araçlar, İSG, Ürünler, Dokümantasyon, Taslaklar, Roller) başlıkları da yeni varsayılana geçti. Bu sayfalar sıradaki menü işlerinde tek tek eşitlenecek.
- **Tahmine dayalı kısımlar:** Orijinalde izin kaydı olmadığı için şunlar tahmini:
  - izin detay sayfası tasarımı;
  - bazı hata mesajları (işe giriş tarihi, belge zorunluluğu).
