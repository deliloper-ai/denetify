# Proje rehberi, Cursor kuralları ve paket temizliği

- **Tarih:** 2026-12-12 16:40
- **İsteyen / kaynak:** Kullanıcı — "kurulum için cursor da çalıştıracaklar… projeyi genel tanıtan ve kurulumu anlatan bir .md bırak detaylı"
- **Durum:** Tamamlandı

## Sebep
Paketi alacak ekip projeyi Cursor ile kurup geliştirecek. Projeyi tanıtan, mimariyi, kuralları ve kurulumu ayrıntılı anlatan tek bir belge, ayrıca Cursor'un otomatik okuyacağı bir kural dosyası gerekiyordu.

## Yapılanlar
- `PROJE-REHBERI.md` (yeni). İçeriği:
  - Proje tanıtımı ve teknoloji yığını.
  - Mimari: çok kiracılılık, yetki, React ve vanilla ekran türleri, rapor yaşam döngüsü.
  - Modül/menü tablosu ve klasör yapısı.
  - macOS, Ubuntu ve Windows (WSL) için kurulum; demo verili ve sıfırdan iki yol.
  - Kurulum doğrulama listesi, günlük komutlar, Cursor çalışma kuralları, bilinen eksikler, sorun giderme.
- `.cursor/rules/duzlem.mdc` (yeni, her zaman uygulanır). İçeriği: rehbere yönlendirme, birebirlik, Next.js 16 uyarısı, dokunulmayacak orijinal dosyalar, gizli bilgi, değişiklik notu ve commit kuralları.
- `README.md`: rehbere bağlantı eklendi.
- `.env.example`: eksik isteğe bağlı ayarlar eklendi (`AUTH_SECRET`, `PDF_CHROME_PATH`, `STORAGE_DIR`, `FRONT_ANALYTICS`).
- **Kaldırılan geçici uç:** `src/app/api/gecici-aktar/route.ts`. Önceki bir oturumda veri aktarmak için eklenmişti. Yalnız development ortamında çalışıyordu, oturum istemeden geliştirici makinesindeki bir klasöre dosya yazıyordu ve "iş bitince silinecek" notu vardı. Dosya silinmedi; geçici çalışma klasörüne yedeklendi.

## Sonuç
- Rehberdeki iddialar koddan doğrulandı:
  - PDF için Chrome gerekiyor (`src/lib/pdf.ts`).
  - Hatalı deneme kilidi yalnız 2FA kodunda var.
  - Örnek Yetkili hesabının panel erişimi açık.
  - `/portal/*` ekranları yok.
- `npm run typecheck`: hatalar yalnız `.next/types/validator.ts` içindeki eski kalıntılar (silinen sayfalar ve uç).

## Riskler / geri alma
- Geçici uca ihtiyaç olursa yedekten geri konabilir. Önerilmez, oturum istemeden diske yazıyor.
