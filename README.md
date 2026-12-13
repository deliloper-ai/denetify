# Kontrolix (kod adı)

Periyodik kontrol ve muayene kuruluşları için çok kiracılı yönetim platformu:
teklif → iş emri → rapor → onay → müşteri portalı.

- Mimari ve yol haritası: [docs/mimari-ve-yol-haritasi.md](docs/mimari-ve-yol-haritasi.md)
- Fonksiyonel analiz: [docs/analiz/](docs/analiz/)
- **Proje tanıtımı ve detaylı kurulum: [PROJE-REHBERI.md](PROJE-REHBERI.md)** (Cursor ile çalışacaklar önce bunu okusun)
- Kısa kurulum: [KURULUM.md](KURULUM.md)
- Değişiklik notları: [docs/degisiklik-notlari/](docs/degisiklik-notlari/)

## Kurulum

```bash
cp .env.example .env.local   # DATABASE_URL ve seed değerlerini doldurun
createdb kontrolix_dev
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

Komutlar: `npm run typecheck`, `npm run lint`, `npm run db:generate` (şema değişince göç üretir).
