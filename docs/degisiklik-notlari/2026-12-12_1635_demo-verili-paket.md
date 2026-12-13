# Demo verili kurulum paketi

- **Tarih:** 2026-12-12 16:35
- **İsteyen / kaynak:** Kullanıcı — "tüm herşeyi demo datalarla birlikte zip alacağız"
- **Durum:** Tamamlandı

## Sebep
Paketi alan kişinin tohum betiklerini çalıştırmadan, geliştirmedeki verilerle aynı demo ortamını tek komutla kurabilmesi.

## Yapılanlar
- `demo-veri/duzlem-demo.dump` eklendi: yerel veritabanının `pg_dump -Fc` kopyası.
- Döküm, asıl veritabanına dokunmadan geçici bir kopyadan alındı. Kopyada:
  - Oturumlar silindi.
  - 2FA kapatıldı, 2FA sırları silindi.
  - Hesap şifreleri `KURULUM.md` içinde yazan demo şifresine çevrildi.
- Asıl yerel veritabanında hiçbir şey değişmedi.
- `KURULUM.md`:
  - "2A. Hızlı kurulum — demo verileriyle" bölümü eklendi (`pg_restore`, giriş bilgileri).
  - Eski adımlar "2B. Sıfırdan kurulum" başlığına alındı.
  - Güvenlik ve klasör bölümleri güncellendi.
- Zip'e `storage/1/` (demo logo ve ek) girdi. `storage/outbox.log` dışarıda kaldı.

## Sonuç
- Döküm boş bir veritabanına yüklendi; 12 temel tabloda kayıt sayıları kaynakla aynı çıktı.
- Göç kaydı (13) dökümün içinde geliyor; sonradan `db:migrate` çalışırsa değişiklik yapmıyor.
- Demo şifresi bcrypt ile doğrulandı.
- Test veritabanları silindi.

## Riskler / geri alma
- Demo şifresi pakette açık yazılı; gerçek kullanımda ilk girişte değiştirilmeli (rehberde belirtildi).
- Geri alma: `demo-veri/` silinir, `KURULUM.md` içindeki 2A bölümü kaldırılır.
