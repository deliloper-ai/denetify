# Firmalar ve Firma Yetkilileri orijinal DÜZLEM ile birebir

- **Tarih:** 2026-12-11 04:50
- **İsteyen / kaynak:** Kullanıcı: "TÜM MENÜLERİ TEK TEK GEZİP ... HEPSİNİ YAP"
- **Durum:** Tamamlandı

## Sebep
Firmalar ve Firma Yetkilileri menüsündeki liste, form, detay, işlem geçmişi ve yetki ekranları orijinalden farklıydı. Bazı alt sayfalar (referanslar, yetkili yetkileri, işlem geçmişi) hiç yoktu.

## Yapılanlar
- **Firmalar:**
  - `companies/list.tsx` ve `page.tsx`: orijinal liste.
  - `create/create-form.tsx`, `[id]/edit/edit-form.tsx`: orijinal formlar.
  - `[id]/detail.tsx`: detay sekmeleri, dosyalar, teklifler ve raporlar.
  - `[id]/audit/page.tsx`: firma işlem geçmişi.
- **Firma Yetkilileri:**
  - `companies-users/list.tsx`: liste.
  - `user-form.tsx`: ortak kullanıcı formu.
  - `[id]/detail.tsx`: detay.
  - `[id]/permissions`: yetkiliye özel yetkiler.
  - `[id]/audit`: işlem geçmişi.
  - `referrals`: referanslar.
- `lib/user-form.ts`: yetkili ve personel formlarının ortak doğrulama ve kayıt katmanı.
- `components/user-audit.tsx`: orijinal `userAuditTable` (kapsam düğmeleri, detay penceresi).
- `components/permissions/*`: orijinal yetki ekranları.

## Sonuç
Her ekran, orijinal sayfanın HTML dökümüyle ve tarayıcıda yan yana karşılaştırıldı. Orijinalde yalnızca açma, önizleme ve iptal yapıldı; kayıt, silme ve gönderme yapılmadı.

## Alternatifler ve kararlar
Orijinal sunucu kodu elimizde olmadığı için uç davranışlar sayfa betiklerinden çıkarıldı.

## Riskler / geri alma
Eski dosyaların yedekleri iş klasöründe (`tmp/eski/`) tutuluyor. Bu klasör kalıcı değildir.
