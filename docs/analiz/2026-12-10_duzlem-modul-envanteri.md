# DÜZLEM – Detaylı Ürün Analizi (Panel + Tanıtım Sitesi)

- **Tarih:** 2026-12-10
- **Kaynaklar:**
  - `fc.duzlem.io`: bir kiracının paneli, Sistem Yöneticisi rolüyle oturum açık.
  - `duzlem.io`: tanıtım sitesi.
- **Yöntem:**
  - Her ekran gerçek tarayıcıda açıldı ve JavaScript sonrası DOM'u okundu: sekmeler, gömülü modallar, form alanları, tablo kolonları, butonlar.
  - Mevcut kayıtların detay, düzenleme ve geçmiş sayfalarına girildi.
  - Bazı modallar ve sihirbaz adımları tıklanarak açıldı.
- **Güvenlik notu:**
  - Hiçbir kayıt oluşturulmadı, değiştirilmedi ya da silinmedi. Kaydet, Gönder, Onayla, Sil gibi butonlara basılmadı.
  - Müşteri bağlantıları (`/r/{token}`, teklif onay linki) **açılmadı**, çünkü açılmaları müşteri etkileşim istatistiklerine "görüntülendi" olarak düşerdi.
- **Gizlilik:** Panelde gerçek kişi ve firma verileri var (TC, SGK, e-posta, IP). Bu belgeye bilinçli olarak alınmadı.

---

## 0. Genel mantık (özet)

**DÜZLEM**, Türkiye'deki **A tipi muayene kuruluşları, mühendislik büroları, OSGB'ler ve kalibrasyon laboratuvarları** için çok kiracılı (multi-tenant) bir **SaaS** ürünü. İş ekipmanlarının **periyodik kontrolünü** uçtan uca yönetiyor: elektrik tesisatı, topraklama, vinç, forklift, basınçlı kap, yangın sistemleri vb.

**Ana iş akışı:**
```
Firma (müşteri) + Şube + Yetkili
   └─► Teklif (kalemler: hizmet × periyot × adet/ek nokta, iskonto, yol bedeli, KDV)
         └─ e-posta → müşteri linkten açar → ONLINE ONAY/RET (tıklama/görüntüleme izlenir)
              └─► İş Emri (muayene adresi, tarih aralığı, personel + İSG-KATİP sözleşme no)
                    └─ her kalem × adet = 1 Rapor
                         └─► Rapor doldurma (taslaktan dinamik form, sahada / çevrimdışı)
                               └─ Muayeneci tamamlar → (2. onaylayıcı onaylar) → e-imza/standart onay
                                    └─ PDF + karekod etiket → müşteriye e-posta (giriş gerektirmeyen link)
                                         └─ Müşteri portalı: raporlar, vade takvimi, itiraz → revizyon (RV-1, RV-2…)
```

**Destekleyen katmanlar:**
- **Uyum ("Geçersizlik Radarı"):** Rapor kesilmeden önce 5 çapraz kontrol yapılır: personel yetkisi, cihaz kalibrasyonu, İSG-KATİP sözleşmesi, form sürümü, imza yetkisi. Biri tutmazsa rapor kesilmez.
- **Kaynaklar:** Personel (yetki, diploma, bakanlık kayıt no, ıslak imza), ölçüm cihazları (bakım, ara doğrulama, kalibrasyon), araçlar (muayene, emisyon, sigorta, kasko, yakıt).
- **Planlama:** Takvim, hatırlatmalar, yol planlayıcı, izinler/tatiller (izinli kişiye iş atanırsa çakışma uyarısı).
- **Yönetim:** Analiz, roller ve izinler (225 izin anahtarı), sistem ayarları, denetim (audit) logları.
- **Ticari model:**
  - Kullanıcı sayısına göre paketler (Başlangıç 1–5, Kuruluş 6–10, Kurumsal 11+). Tüm özellikler her pakette açık.
  - Ek modüller ayrıca fiyatlanıyor: Paraşüt e-fatura, Arvento araç takibi, Ortak dosya yöneticisi.
  - Rapor başına ücret yok, yıllık ödemede 2 ay bedava, 24 saatte kurulum, Word/Excel formlarının ücretsiz aktarımı.
  - Her kiracıya alt alan adı: `kurulusadi.duzlem.io`. Doğrulama sayfası kiracının kendi markasıyla açılıyor.

---

## 1. Teknik gözlemler

- **URL yapısı:**
  - Yönetim panelinin tamamı `/admin/*` altında.
  - Ana sayfa `/dashboard`.
  - Profil `/profile/edit`, yardım `/help`.
  - Çevrimdışı saha uygulaması `/offline-report`. Ayrı bir PWA, "Uygulama olarak ekle" ile iOS/Android ana ekrana eklenebiliyor.
  - Herkese açık token'lı sayfalar:
    - `/r/{token}`: misafir rapor görüntüleme
    - `/devices/scan/{token}`: cihaz QR sayfası
    - teklif onay linki (müşteri)
- **CRUD ekran kalıbı:** Liste (filtre + sayfalama 10/25/50/100) → `/{id}` detay → `/{id}/edit` → `/{id}/history` veya `/audit` → `/{id}/save-as` (Farklı Kaydet / kopyala).
- **Güvenlik:**
  - 2FA (TOTP)
  - Rol bazlı yetki + kişiye özel izin verme veya geri alma (Grant/Revoke), istenirse süreli
  - "Portala giriş yap" (impersonation)
  - Her olayda IP kaydı
  - Şifre kuralları
- **Numaralandırma:** Teklif `D.YY.NNNNN`, İş emri `IE.YY.NNNNN`, Rapor `M.YY.NNNNN`, Karekod `DZL-XXXXXX`, revizyon eki `RV-n`.
- **Sürümleme:** Rapor taslakları sürümlü ("Şablon sürümü 3"). Uygulama sürümü de raporun geçmişine yazılıyor (`r20261207-…`).
- **Zengin metin editörü** her yerde ortak: tablolar, değişken ekleme (merge field), hazır metinler, bul-değiştir, HTML.
- **Kısayollar:** Ctrl+K hızlı arama, Ctrl+S ayarları kaydetme, koyu tema, sol menüyü sürükle-bırak ile kişiselleştirme.
- **İçe/dışa aktarma:**
  - Ürünler: CSV/XLSX
  - İSG-KATİP: Excel
  - Cihaz ve araç: CSV
  - Rapor tabloları: Excel
  - Veri dışa aktarma: Excel/JSON

---

## 2. Rol ve yetki modeli

| Rol | Kod | İzin sayısı | Kapsam |
|---|---|---|---|
| Sistem Yöneticisi | admin | 225 | Her şey |
| Personel | staff | 49 | Kendi raporları ve iş emirleri, izin talepleri, cihaz/araç görüntüleme, rota, ortak dosya, kişisel widget'lar. Varsayılan rol. |
| Firma Yetkilisi | – | 19 | Müşteri portalı: kendi firması/şubesi, firmaya ait raporlar ve iş emirleri, **teklifi onayla/reddet**, **rapora itiraz**, vade takvimi, rapor PDF indirme, firma widget'ları |

- Rol ekranı: ad, slug, açıklama, aktiflik ve gruplu izin checkbox'ları (arama ve "Tümü" seçeneği). Rol "Farklı Kaydet" ile kopyalanabiliyor.
- Kullanıcıya özel izin: Rol İzinleri, Bireysel İzinler ve Etkin İzinler sekmeleri. İzin Ekle formunda izin, tip (Grant/Revoke) ve isteğe bağlı son kullanma tarihi seçiliyor.

**İzin kataloğu (gruplar → işlemler):**
- **analytics:** view, revenue, export
- **billing:** view, manage (abonelik)
- **branches:** CRUD, view_own
- **calendar:** view, manage
- **companies:** CRUD, audit, assign_company, update_own, view_own
- **companies_users:** CRUD, audit, impersonate, permissions, reset_password, reset_2fa
- **dashboard:** view, reports, analytics, system_stats
- **departments:** CRUD
- **devices:** CRUD, calendar, certificate, export, fleet, import, maintenance, qr, schedule_templates.manage
- **documentations:** CRUD, download
- **field_surveys:** create, view
- **files:** CRUD
- **help:** view
- **isg_katip:** CRUD, import, settings
- **leaves:** create, create_for_others, cancel, approve, reject, adjust_balance, download, export, manage, types, view_own
- **logs:** view, audit
- **modules:** view, manage, update_settings
- **offer_templates:** CRUD, duplicate, manage_all
- **offers:** CRUD, duplicate, export, regenerate_pdf, send, view_contacts. Müşteri tarafı: approve_own / reject_own / view_own
- **parasut:** use
- **permissions:** CRUD
- **products:** CRUD, import, export
- **profile:** view, update, change_password, update_avatar
- **report_templates:** CRUD, download (Excel), **import_ai**, manage_all, set_default
- **reports:** create, update, delete, approve, reject, esign, revise, reset, release_pool, view, view_own, view_pending, view_all_departments, view_history, download, export, labels, label_stock, label_template, qr_codes, regenerate_pdf, upload_attachments, upload_external_pdf, upload_external_pdf_approved, handle_appeal
- **roles:** CRUD, assign_permissions
- **route_planner:** view, calculate, save, delete, share, export_pdf
- **sectors:** all
- **settings:** view, update, bulk_update
- **shared_files:** view, upload, download, share, delete, manage
- **system:** cache, opcache
- **users:** CRUD, audit, bulk, import, export, manage_company, manage_permissions, manage_roles, manage_signature, permissions, reset_password, reset_2fa, view_sensitive
- **vehicles:** CRUD, audit, export, import, logs, manage_all, qr, fuel.view, fuel.manage
- **work_orders:** CRUD, assign, bulk_actions, export, save_as, send_reports, view_own
- **widget.\*:** ~27 widget. Yönetici: KPI, aylık trend, gelir, cihaz/araç durumu ve uyarıları, en aktif firmalar ve personeller, yaklaşan kontroller… Personel: bana atanan iş emirleri, izin bakiyem, bu ay performansım, bugünkü görevlerim… Firma: firmamın teklifleri, onay bekleyen teklifler, son raporlar, yaklaşan kontroller, iş emirleri.

> Bir izin = bir menü/buton görünürlüğü. Departman kapsamı (`view_all_departments`) ile raporlar birime göre sınırlanıyor.

---

## 3. Modüller – ekran ekran

### 3.1 Gösterge Paneli (`/dashboard`)
- Widget'lar rol ve izne göre geliyor. "Özelleştir" ile sırası ve görünürlüğü düzenlenebiliyor; "Varsayılan" ile sıfırlanıyor.
- Hızlı aksiyonlar: Yeni Teklif, Yeni İş Emri, Yeni Firma, Yeni Personel.
- Ay seçmeli aylık özet (son 24 ay):
  - Teklif, iş emri ve rapor sayısı
  - Tamamlanma %, onay oranı %
  - Son 6 ay trend grafiği
- Durum kırılımları:
  - Cihazlar: aktif / bakımda / pasif
  - Araçlar: aktif / pasif / satıldı
  - Teklifler: 5 durum
  - İş emirleri: açık / devam eden / bu ay tamamlanan / gecikmiş
  - Raporlar: taslak / onay bekliyor / onaylı / reddedilen
- Gelir özeti: bu ay onaylı, geçen ay, bekleyen.
- Bugünün programı, onay bekleyenler, yaklaşan kontroller (7 gün).
- En aktif firmalar ve en üretken personeller (30 gün).
- Son aktiviteler.
- Cihaz uyarıları (15–60 gün) ve araç uyarıları (15–45 gün).

### 3.2 Bugünüm (`/admin/bugunum`)
Personelin günlük ekranı:
- "Sıradaki iş" kartı (İlk rapora başla).
- Sayaçlar:
  - Doldurulacak rapor
  - Düzeltme bekleyen
  - İş emri
  - **Havuzda bekleyen**: atanmamış raporlar personel tarafından üstlenilebiliyor
- Üzerimdeki iş emirleri → raporlar (durum ve Doldur butonu).
- Çevrimdışı durum:
  - Bağlantı durumu
  - Cihazda hazır rapor sayısı
  - Gönderilmeyi bekleyen
  - Son eşitleme
  - "Bekleyenleri gönder", "Çevrimdışı raporu aç"

### 3.3 Teklifler (`/admin/offers`)
**Liste**
- Kolonlar: No, Firma, Yetkili, Hazırlayan, Tarih, Durum, Tutar (KDV dahil).
- Filtreler: no, firma, yetkili, hazırlayan, tarih, durum, tutar min/max (KDV hariç).
- Durumlar: Taslak, Gönderildi, Onaylandı, Reddedildi, Süresi Doldu.
- Satır işlemleri:
  - Görüntüle, PDF indir
  - Bağlı iş emrine git
  - Taslağa al
  - Düzenle, Kopyala (duplicate)
  - Geçmiş
  - Sil
- Modallar:
  - **Teklif Mail Gönder**: çoklu alıcı.
  - **Hızlı İş Emri**: tarih (Bugün/Yarın kısayolu), muayene adresi, görevli personel (etiket olarak), not.

**Oluştur / Düzenle**
- Firma*, Firma Yetkilisi*, Şube (yerinde "Yeni Şube" eklenebilir).
- Teklif tarihi*, geçerlilik süresi*, Teklif Taslağı* (şablon).
- Kalem tablosu: Ürün/Hizmet, AK/KD (akredite mi), Periyot (ay), Adet / Ek Nokta, Birim fiyat, Toplam.
  - "Ürün/Hizmet Seç" modalı (arama).
  - "Fiyat Düzenle" modalı (birim fiyat, ek nokta fiyatı).
  - "Fiyatları Güncelle" (katalogdan yeniden fiyatlandırma).
- İskonto (% veya ₺ arasında geçiş), Yol ve Ulaşım Bedeli (₺), "KDV gösterilsin", Notlar.
- Canlı Özet (ara toplam, KDV, genel toplam).

**Detay** (`/offers/{id}`)
- Sekmeler:
  - **Teklif Dosyası**: PDF önizleme, Kontrol Et, Yeniden Oluştur
  - **İş Emirleri**
  - **Muayeneler**: sonuç filtresi Beklemede / Uygun / Uygun değil / Şartlı uygun
  - **Dosyalar**: yükleme modalı ile dosya, ad, açıklama, kategori (Döküman / Resim / Sözleşme / Sertifika / Rapor / Diğer), "herkese açık"
  - **Geçmiş**
- "Gönderimler" listesi.

**İşlem Geçmişi** (`/offers/{id}/history`)
- Müşteri etkileşim sayaçları:
  - Gönderim
  - E-posta açıldı (yaklaşık, piksel)
  - Bağlantı tıklandı
  - Görüntülendi
  - İndirildi
- Zaman akışı:
  - oluşturuldu
  - düzenlendi (n kez, değişen alanlar)
  - durum değişti (Taslak → Gönderildi → Onaylandı)
  - e-posta gönderildi (alıcı ve "sonrasında olanlar")
  - bağlantıya tıklandı (KESİN)
  - görüntülendi
  - **müşteri online onayladı**
  - iş emri açıldı ("satış hunisinin son adımı")
- Her olayda kim (personel ya da müşteri e-postası) ve IP kaydı var.
- Açıklama notu: tıklama ve görüntüleme kayıtları kesin, e-posta açılma kaydı yaklaşık.

### 3.4 İş Emirleri (`/admin/work-orders`, `/my`, `/create`)
**Liste**
- Kolonlar: No, Firma, Personel, Tarih, Durum, İlerleme %, Rapor sayısı.
- Durumlar: Başlanmadı, Kısmen tamamlandı, Tamamlandı, Gönderildi, İptal edildi.
- Satır işlemleri:
  - Onay İçin Klonla
  - Özet İndir, Saha Formu İndir
  - Farklı Kaydet (`edit?save_as=1`)
  - İptal Et (gerekçeyle), Sil
  - Geçmiş
- Toplu seçim → "Raporları gönder (n)".
- **Rapor Gönder** modalı: alıcılar (etiketli e-posta), kapsam (tümü / yalnız gönderilmemiş ve revize edilmiş), "özet raporu da ekle (muayene sonuçları tablosu)".
- **Onaylanmamış İSG-KATİP sözleşmesi** uyarı modalı: Vazgeç / Yine de gönder.

**Oluştur / Düzenle**
- Müşteri*, Şube (yeni şube eklenebilir), Muayene Adresi*, Müşteri Yetkilisi*.
- Tarihler: Açılış*, Görev Başlangıç*, Görev Bitiş* (tarih + saat).
- Muayene Personelleri* (çoklu). Her personel için **İSG-KATİP sözleşme no** seçimi (sözleşme arama).
- Kalemler: Ürün/Hizmet, AK/KD, Periyot (ay), Adet / Ek Nokta. "Tekliften Aktar" modalı firmanın onaylı tekliflerini listeliyor.
- Bilgilendirme ayarları, görev atama önizlemesi, açıklama.
- `?isg_contract_id=` ile İSG-KATİP sözleşmesinden doğrudan iş emri açılabiliyor.

**Detay**
- Üst butonlar: Saha Formunu İndir, Özet PDF, Raporları Gönder, Düzenle, İşlem Geçmişi.
- Gönderimler (tarih, alıcı, gönderen).
- Kartlar: firma, tarih, personel sayısı, ilerleme %.
- Bilgiler: no, firma, şube, yetkili, tarihler, tamamlanma, oluşturan, kaynak teklif.
- Muayene adresi ve "Haritada Göster".
- Görevli personeller (sözleşme no ile).
- Raporlar tablosu (no, hizmet, adet, atanan, sonuç) ve "Sıradaki raporu doldur".
- **Toplu Rapor Düzenle**: muayene başlangıcı, rapor tarihi, gelecek muayene tarihi, onaylayıcı. Önce eski/yeni önizlemesi gösteriliyor.
- Toplu: Etiket İndir, Hızlı Etiket, Karekod İndir.
- **Kural:** Her kalem × adet kadar rapor otomatik oluşuyor (örnekte 3 kalemden 5 rapor çıkmış).

**İşlem Geçmişi:** oluşturuldu; raporlar e-postayla gönderildi; müşteri raporu görüntüledi/indirdi (kesin); personel indirdi (iç kayıt, müşteri etkileşimi sayılmaz); portal açıldı.

### 3.5 Raporlar (`/admin/reports`, `/my`, `/my-pending`)
**Liste**
- Kolonlar: Seç, Rapor No, Ürün/Hizmet, Seri No / Yer, İş Emri, Firma, Atanan, Süreç Durumu (ikonlu adımlar).
- Süreç durumları: Taslak/Dolduruluyor → Muayeneci Onayı Bekliyor → Onaylayıcı Onayı Bekliyor → Tamamlandı / Reddedildi.
- Satır işlemleri:
  - Başla, **Üstlen ve Başla** (havuzdan alma), **Ayrıl** (havuza iade)
  - Revize Et, Sil
  - Müşteriye Gönder
  - Etiket Yazdır, Karekod İndir, PDF İndir
  - Geçmiş
- Toplu işlemler: Toplu Başlat, Toplu Ayrıl, Toplu Sil, Etiket İndir, Hızlı Etiket, Karekod İndir, Müşteriye Gönder. Onay Bekleyenler ekranında ek olarak Toplu Onayla ve Toplu Reddet.

**Rapor Başlat modalı (2 adım)**
1. Kaynak: **Rapor Taslağı Seç** (taslak arama) veya **Dış Kaynak PDF Yükle**.
2. Başlangıç: **Boş başla** veya **Önceki bir rapordan doldur**.
   - Önceki raporda arama alanları: no, firma, ürün, seri no, yer.
   - "Farklı firmadan seç" seçeneği var.
   - PDF modunda alanlar: PDF*, Sonuç (Uygun / Minör / Majör)*, Muayene tarihi-saat*, Gelecek muayene*, Onaylayacak kullanıcı, "onay istensin".

**Onay ve ret**
- Onay: **Standart Onay** (dijital imzasız) veya **E-İmzalı Onay** (abonelik özelliği).
- Ret: gerekçe zorunlu; rapor sahibine bildiriliyor ve geçmişe yazılıyor.

**Detay** (`/reports/{id}`)
- Sonuç ve onay rozetleri.
- Görüntüle, PDF İndir, PDF Yenile.
- Bilgiler: no, hizmet, iş emri, firma, muayene tarihi, sonraki muayene, atanan, sözleşme no.
- Kullanılan taslak.
- **Misafir erişimli bağlantı** (`/r/{token}`).
- Müşteriye gönderim durumu.

**Geçmiş:** Doldurulmaya başlandı (şablon sürümü) → Muayene tamamlandı (sonuç, uygulama sürümü) → Onaylandı → Müşteriye gönderildi (alıcı).

#### 3.5.1 Rapor Doldurma ekranı (`/reports/{id}/form`) — ÇEKİRDEK
- **Üst bilgi:** hizmet, iş emri, firma, taslak adı.
- **Ekipman alanları:** Seri No / Kod, Bulunduğu Yer.
- **Karekod Etiketi:** "Karekod Ata" ile okutularak eşleştirme.
- Form **taslaktan dinamik** üretiliyor. Örnek: Alçak Gerilim Topraklama taslağının bölümleri:
  - **Firma / Ekipman / Etiket ve detay bilgileri:**
    - enerji sağlayan kuruluş
    - şebeke gerilimi (400/380/230)
    - tek hat şeması (VAR/YOK)
    - topraklayıcı tipi (Ring/Derin/Yüzeysel/Temel/Belirlenemedi)
    - yapı cinsi, son kontrol tarihi, hava durumu ve sıcaklık (°C)
    - şebeke tipi (TT/IT/TN-S/TN-CS/TN-C)
    - proje var mı, kontrol nedeni (Periyodik/İlk), kullanım amacı
    - dolaylı dokunmaya karşı koruma önlemi (4 seçenek)
    - zemin nem durumu (KURU/ISLAK/NEMLİ)
  - **Tespit edilen bilgiler:** kapsamlı değişiklik, önceki etiket, pano tanımı.
  - **Test değerleri:** zengin metin (formül açıklamaları).
  - **Kontrol kriterleri / ölçüm metodu:** çoklu checkbox (çevrim empedansı, 3 uçlu, klamp).
  - **Ölçüm tabloları:**
    - Son tüketim noktalarında koruma: 12 kolon (In, eğri tipi, Ia, Ik1, Zx/Rx, Zs/RA, RCD, IΔ, TΔ, sonuç)
    - RCD selektivite tablosu
    - Tablo özellikleri: satır ekleme, **Excel'den içeri/dışarı aktarma**, klavye ile hücre gezintisi
    - Sonuç seçenekleri: Uygun / Uygun Değil / Uygulaması Yok / Görülemedi / Diğer
  - **Notlar:** zengin metin.
- **Zengin metin editörü:**
  - Biçim: başlıklar, font, punto, renk ve vurgu, hizalama, satır aralığı, listeler.
  - İçerik: resim (boyut, hizalama, döndürme), tablo (birleştirme/bölme, arka plan), özel karakterler (Ω, µ, ≤, Δ…).
  - **Alan ekleme (merge field):** rapor no ve tarihleri, hizmet, sözleşme, iş emri, muayene adresi, firma, vergi, SGK, yetkili, şube, personel, onaylayıcı, cihaz adı/marka/model/seri/kalibrasyon tarihleri, doküman adı.
  - **Hazır metinler**, bul-değiştir, HTML kodu, tam ekran.
- **Uygunluk değerlendirmesi:**
  - Tespit ve Bulgular
  - Kararı veren: Sistem / Kullanıcı
  - Sonuç: Kullanılması uygundur / (Minör) Yazılı eksiklikler giderilmeden kullanılması uygundur / Kullanılması uygun değildir
  - İstenirse rapora özel uygunluk cümlesi
- **Diğer bilgiler:**
  - Muayene tarihi ve saati*, Rapor tarihi*, Gelecek muayene tarihi*
  - Onaylayacak diğer kullanıcı
  - Rapor No*
  - **Kullanılacak cihazlar** (cihaz envanterinden; kalibrasyon kontrolü burada devreye giriyor)
  - **Dokümantasyon**
- **Alt butonlar:** Ayrıl, Taslak Kaydet, Tamamla, Tamamla ve Sıradaki.

#### 3.5.2 Çevrimdışı Rapor (`/offline-report`, PWA)
- Aktif hesap, çıkış, "Kaldığın yerden devam et", Raporlarım.
- Ekipman seri/yer girişi, karekod okutma.
- Modallar:
  - Başka Rapordan Doldur
  - Excel'den satır aktar
  - Rapor Taslağı Seç
  - Uygulama Olarak Ekle (iPhone/iPad ve Android talimatı)
- Reddedilen rapor uyarısı: "Düzenleyip tekrar Tamamla".
- Ayarla açılıp kapatılabilen özellik: çevrimdışıyken kendi eski raporlarından cevap kopyalama (rapor başına ~1 KB veri telefona iniyor).

### 3.6 Karekod Stoğu (`/admin/label-stock`, `/batches`)
- **Akış:** Boş karekodlar parti halinde üretilir ve yazdırılır (A4'e 20 etiket, 4×5). Etiket sahada ekipmana yapıştırılır. Raporda "Karekod Ata" ile okutulur. Çevrimdışı da çalışır.
- **Stoklarım:**
  - Kolonlar: kod (`DZL-XXXXXX`), durum (Boş / Tanımlı / İptal), bağlı rapor, tanımlayan, parti.
  - İşlemler: Okut (kamera), Rapor Eşleştir (kod + rapor/seri/konum araması), toplu İptal Et.
- **Baskılarım:**
  - Üretim: parti adı ve adet → "Üret ve Yazdır".
  - Parti listesinde boş / tanımlı / iptal sayıları.

### 3.7 Saha Görev Formu (`/admin/field-surveys/create`)
- **Kayıt tutmayan**, canlı PDF önizlemeli satış/keşif tutanağı.
- Firma: aranarak seçilir (seçince alanlar ve yetkililer otomatik dolar) ya da elle girilir. Alanlar: unvan, vergi dairesi/no, adres, telefon, ziyaret adresi.
- Katılımcılar: firma yetkilileri + görevli personelimiz.
- Görüşülen ürün/hizmet satırları (fiyat gösterilmiyor).
- Yapılacak işlemler, notlar.
- PDF indir / yeni sekmede aç.
- Doküman no, revizyon ve beyan metinleri Ayarlar'dan yönetiliyor.

### 3.8 Firmalar (`/admin/companies`, `/sectors`, `/companies-users`)
**Firma listesi**
- Filtreler: ad, il, ilçe, kullanıcı sayısı, durum.
- Satır işlemleri: Görüntüle, Düzenle, Şube Ekle, Dosya Yükle, Yetkili Ekle, Sil.

**Firma formu**
- Ad*, Şehir* (81 il), İlçe*, Sektör (yerinde yeni sektör eklenebilir), Adres*.
- Telefon, e-posta.
- Vergi dairesi/no, fatura unvanı, SGK sicil no.
- **Referans:** "Bu firmayı kim getirdi?" (firma yetkilisi ya da personel).
- **Muhasebe:** teklif indirim oranı %, fatura vadesi (gün), farklı fatura adresi (il/ilçe/adres).
- Oluşturma sırasında ilk yetkili de eklenebiliyor: ad, görev/unvan, rol, birden çok e-posta ve telefon.

**Firma detayı**
- Sekmeler:
  - Firma Bilgileri (genel, iletişim, firma kullanıcıları kartları)
  - **Şubeler**
  - Yetkili, Teklif, İş Emri, Rapor
  - Dosya
- **Yeni Şube** modalı: ad*, kod, SGK sicil, tel, e-posta, il, ilçe, posta kodu, adres, aktif.
- **İşlem Geçmişi (audit):** Tarih, Aksiyon, Kullanıcı, Önce, Sonra, IP.

**Sektörler:** ad, slug, açıklama, firma sayısı, durum.

**Firma yetkilileri** (müşteri kullanıcıları)
- Panel erişimi açılıp kapatılabiliyor. Kapalıyken yetkili e-postaları almaya devam ediyor.
- Portala Giriş Yap (yetkilinin gözünden görme), Şifre Sıfırla, 2FA Sıfırla, Sil.
- Detay: e-posta doğrulama, son giriş, izin özeti.
- İzinler sayfası: bkz. §2.

### 3.9 Personeller (`/admin/users`)
**Liste:** kart görünümü; filtreler rol, durum, e-posta doğrulama; aktif/pasif yapma, şifre ve 2FA sıfırlama.

**Form**
- Avatar, aktiflik, hoş geldin e-postası.
- Ad*, telefon.
- **Birden çok e-posta** (tip: Ana / İş / Kişisel / Faturalama; birincil seçimi).
- Rol, Birimler (departman).
- Şifre.
- Ek bilgiler: TC Kimlik No, Meslek/Unvan, **Bakanlık Kayıt No**, Diploma No ve tarihi, İşe Giriş Tarihi.
- **Islak imza** yükleme.

**Detay**
- Durum: aktif, e-posta doğrulama, son giriş, 2FA.
- Hızlı işlemler: izinler, işlem geçmişi, pasife alma, şifre/2FA sıfırlama.
- **İzin bakiyesi** ve "Bakiye Düzelt".
- Yetki özeti.

**İzin geçmişi** (`/users/{id}/leaves`): işe giriş tarihi, hizmet süresi, yasal yıllık izin hakkı, talepler.

### 3.10 Takvim (`/admin/takvim`)
- **Görünüm:** Ay / Hafta / Gün / Liste.
- **Kimin takvimi:** ben / tüm ekip / kişi.
- **Katmanlar:**
  - Resmi tatiller, izinler
  - İş emirlerim, etkinlikler
  - Teklif yenileme, karar bekleyen teklif
  - İş emri teslimi, sonraki muayene, yazılacak rapor
  - Cihaz tarihleri, araç tarihleri
- **Durum etiketleri ve fırça:** günler Acil / Beklemede / Tamamlandı / Müşteri onayı bekliyor / Kontrol edilecek / Planlandı olarak boyanabiliyor. Renkler ayarlanabiliyor, son boyama geri alınabiliyor.
- **Çakışma uyarısı:** "izinli kişiye iş emri atanmış".
- **Yaklaşanlar paneli:** gecikme günüyle.
- **Yeni etkinlik:**
  - başlık*, tüm gün
  - başlangıç/bitiş (tarih + saat)
  - görünürlük (yalnız ben / tüm personel)
  - renk
  - hatırlatma (5 dk – 1 gün; kanal: uygulama veya e-posta)
  - tekrar (günlük / haftalık / aylık / yıllık + aralık + bitiş)
  - katılımcılar, not
- **Telefon takvimi:** kişiye özel **iCal abonelik URL'si** (iPhone ve Google Takvim talimatlarıyla).

### 3.11 İzinler & Tatil (`/admin/leaves`)
- Üst bilgi: işe giriş tarihi, hizmet süresi, kullanılabilir yıllık izin bakiyesi.
- Sekmeler: İzinlerim, Onay Bekleyenler, Tüm İzinler, İzin Türleri. Dışa aktarma var.
- **Talep formu:**
  - talep sahibi (kendim / başkası adına)
  - tür*
  - başlangıç–bitiş* (tam gün / öğleden önce / öğleden sonra)
  - gerekçe, belge
- Red modalı: gerekçe.
- **İzin türleri (14):** ücretli mi, belge gerekli mi, yıllık üst sınır, talep başına üst sınır:

| Tür | Ücret | Yıllık / talep başına üst sınır |
|---|---|---|
| Yıllık | ücretli | –/26 |
| Ücretli | ücretli | –/10 |
| Ücretsiz | ücretsiz | – |
| Doğum | ücretli | 112/112 |
| Babalık | ücretli | 5/5 |
| Hastalık | ücretli | – |
| Evlilik | ücretli | 3/3 |
| Vefat | ücretli | 3/3 |
| Mazeret | ücretli | 10/3 |
| İdari | ücretli | – |
| Süt | ücretli | – |
| Askerlik | ücretsiz | – |
| Yol | ücretsiz | –/4 |
| Raporlu | ücretsiz | – |

### 3.12 Cihazlar (`/admin/devices`)
Muayenede kullanılan **ölçüm cihazları** (müşteri ekipmanı değil).

**Liste**
- Kolonlar: ad/model, kod, kullanım türü (Saha / Ara Doğrulama), durum (Aktif / Pasif / Bakımda), Bakım / Doğrulama / Kalibrasyon (Gecikmiş / Planlı / Yok).
- Satır işlemleri: Detay, Düzenle, **İzlenebilirlik Ağacı**, QR Kod, Farklı Kaydet, Sil.

**Form**
- Ad*, kullanım tipi*, durum, üretici, model, kod/seri no, fotoğraf.
- **Zimmet:** herkese açık / departman bazlı / personel bazlı (çoklu seçim).
- **Periyotlar:** bakım, ara doğrulama, kalibrasyon. Her biri için değer + birim (gün/hafta/ay/yıl) ve son tarih.
- **Ara doğrulama kriterleri:** kabul toleransı + birim (52 birim: mm, bar, °C, kg, N, Nm…), ölçüm noktaları.
- **Ara doğrulama soruları** (bölüm eklenebiliyor), notlar.

**Detay:** periyot durumları ("Periyot Ekle"), zimmet, geçmiş.

**İzlenebilirlik ağacı** (`/maintenance`)
- Bakım / doğrulama / kalibrasyon kayıtları (tür ve tarih filtresi).
- Yeni işlem kaydı (periyot tanımlı olmalı).
- Kalibrasyon sertifikası.

**Olay Takip Yönetimi** (`/devices/fleet`)
- Toplam / aktif cihaz.
- Gecikmiş ve yaklaşan bakım, doğrulama, kalibrasyon.
- 30 günlük vade tablosu, PDF, CSV ile toplu içe aktarma.

**QR yazdırma:** QR okutulunca `/devices/scan/{token}` açılıyor (cihaz bilgileri ve hızlı eylemler).

**Kural (siteye göre):** Kalibrasyonu dolmuş cihaz rapora bağlanamıyor; bu cihazla iş emri açılamıyor.

### 3.13 Araçlar (`/admin/vehicles`)
- **Liste:** plaka, tip (Hususi / Ticari), muayene / emisyon / sigorta / kasko vadesi (Gecikmiş / Yakın / Uzak / Yok), durum (Aktif / Pasif / Satıldı).
- **Form:** plaka*, tip*, marka, model, model yılı, durum, ruhsat belgesi, notlar.
- **Filo Yönetimi** (`/vehicles/fleet`): sayaçlar, 30 günlük vadeler, PDF, CSV içe aktarma.
- İzinlere göre ayrıca: **yakıt kayıtları** (il/ilçe güncel akaryakıt fiyatı otomatik), araç kayıtları (log), QR, audit.
- Ek modül: **Arvento** canlı araç takibi.

### 3.14 İSG-KATİP (`/admin/isg-katip`)
Bakanlık sistemindeki hizmet sözleşmelerinin takibi.

**Liste**
- Durum sekmeleri sayaçlı: Devam Eden, Onay Bekleyen, Güncellenmesi Gereken, Süre Güncelleme Onayı, Asgari Süreden Fazla, Sonlandırılmış, Geçmiş, İptal Edilen.
- Filtreler: sözleşme ID, firma / SGK, personel / TC, tarih, ekipman var/yok, firma onayı, personel onayı.
- Satır işlemleri: Detay, **İş Emri Aç**, Düzenle, Sil.

**Detay ve düzenleme alanları**
- Sözleşme ID, firma unvanı, SGK sicil, il, çalışan sayısı, tehlike sınıfı, NACE.
- Personel adı ve TC.
- Ekipman bilgisi (türe göre adet).
- Durum, firma onayı, personel onayı.
- Başlangıç / bitiş tarihleri, notlar.

**Excel içe aktarma:** İSG-KATİP'ten indirilen resmi `.xlsx` dosyası (≤50 MB) → önizleme (yeni / güncellenecek) → parça parça kaydetme, hata CSV'si, kaldığı yerden devam.

**Ayarlar:** Ekipman türü ↔ departman eşleştirmesi. İş emri açılınca bu eşleştirmeden **otomatik personel önerisi** yapılıyor.

**Kural:** İş emri ve rapor gönderiminde onaylanmamış veya eksik sözleşme uyarısı çıkıyor.

### 3.15 Rapor İtirazları (`/admin/report-appeals`)
- Firma yetkilisi portaldan itiraz açıyor.
- Durumlar: Açık → Revize Bekleyen → Çözüldü / Reddedildi / Geri Çekilen.
- Filtreler: rapor no, gerekçe, firma, itiraz eden.

### 3.16 Yol Planlayıcı (`/admin/route-planner`)
- **Başlangıç:** "Konumumu Kullan" veya "Manuel Konum" (Konum Seç modalı).
- **Duraklar:** İş Emirlerim (koordinatlı aktif iş emirleri) veya Firma Seç (ad / il / ilçe araması).
- **Optimizasyon:** düz mesafe / en yakın komşu / **2-opt**. Araç seçimi var.
- **Sonuç:** karayolu km, sürüş süresi, kuş uçuşu; optimize sıralı durak listesi (çıkar / geri al).
- **Çıktılar:** Google Maps'e aktarma, Plan Kaydet, geçmiş planlar, PDF, paylaşım.

### 3.17 Departmanlar (`/admin/departments`)
- Alanlar: ad*, kod, açıklama, sorumlu, yedek sorumlu, aktif.
- Örnek departmanlar: Elektrik Muayene, İSG, Mekanik Muayene.
- Kullanıldığı yerler: hizmetlerin, personelin, cihaz zimmetinin, rapor görünürlük kapsamının ve İSG-KATİP eşleştirmesinin temeli.

### 3.18 Ürün & Hizmetler (`/admin/products`)
- **Form:**
  - Hizmet adı*, kod, departman*
  - **kontrol periyodu (ay)**, açıklama
  - **muayene süresi (dk)***
  - akreditasyon gerekli (AK/KD)
  - fiyat*, KDV %
  - **çoklu nokta** (ek nokta fiyatı ve süresi)
  - aktif
- **Detay:** KDV dahil toplam, ilgili dokümantasyonlar.
- **İçe aktarma:** CSV/XLSX, ≤1000 satır, ≤2 MB, şablon CSV. Mükerrer kayıt için "atla" veya "güncelle" (kod ya da ad + departman eşleşmesi). Dışa aktarma da var.

### 3.19 Dokümantasyonlar (`/admin/documentations`)
- Alanlar: ad*, tip (Standart / Talimat / Prosedür / Diğer)*, tanım, dosya, aktif.
- Bağlantılar: rapor taslağına ("uyumlu dokümantasyonlar") ve hizmete bağlanıyor; raporda seçilip basılıyor.

### 3.20 Taslaklar
#### Teklif Taslakları (`/admin/offer-templates`)
- **Editör bölümleri:**
  - Taslak adı
  - **Ön Yazı Metni** (değişkenler: Yetkili Kişi, Hazırlayan, Teklif No, Firma Adı, Yeni sayfa)
  - **Şartlar ve Sözleşme Metni**
  - **E-posta Taslağı** (Teklif İndirme Linki, E-posta İmzası)
  - İmza
  - Ek Belgeler
  - **Müşteri Yanıtı** (onay/ret sayfası)
  - **PDF Tasarımı** (hazır temalar + kendi temaları)
- Sağ tarafta **canlı önizleme** var.

#### Rapor Taslakları (`/admin/report-templates`) — 3 adımlı sihirbaz + önizleme
1. **Genel Ayarlar ve PDF tasarımı**
   - Ad*, denetim tipi (Periyodik Kontrol / Standart Denetim / İSG Teknik / Bakım Kontrolü), açıklama.
   - Temalar: 6 hazır tema (Kurumsal lacivert, Sade gri, Koyu başlık, Yeşil, Bordo resmî, Endüstriyel). Kendi tema kaydedilip içe aktarılabiliyor.
   - **21 üst bilgi yerleşimi** (Klasik, Başlık ortada, Bantlı, Kutulu, Resmî form, Künye bloklu…).
   - Tipografi: font boyutu ve hizası (başlık / alt başlık / etiket / cevap / yan sütun / istifli), 16 font seçeneği.
   - Tablo görünümü: çerçeve kalınlığı, hücre boşluğu.
   - Sonuç etiketleri ve renkleri.
   - Metinler: kusur / sonuç / onay bölüm başlıkları; personel, yetkili onayı ve karekod sütunları; ad soyad, kayıt no, diploma ve imza satırları.
   - **Rozetler:** e-imzalı / onaylı / muayeneci imzalı / onay bekliyor (her birine renk).
   - Üst bilgide adres, telefon, e-posta, web gösterilsin mi.
   - Yasal cümleler: geçerlilik, çoğaltma yasağı (`{firma}`), imzasız nüsha, e-imza ibaresi.
   - Sayfa düzeni: form no etiketleri, sayfa numarası biçimi, sayfa altı serbest satır.
   - Davranış: kusur yoksa kusur bölümünü gizle, lejant göster.
   - Boyutlar: logo boyutu (0,5–1,8), karekod boyutu (0,6–1,4).
2. **Tasarımcı ve Sorular**
   - **Bölüm** (en fazla 100): sürükle-bırak, gizle, sırala, **kütüphaneye kaydet / kütüphaneden ekle**.
     - Bölüm yapısı: Denetim Soruları / Görsel-Fotoğraf Alanı / Not-Metin Alanı.
     - "Yeni sayfadan başlat" seçeneği.
   - **Kategori** (alt başlık): açıklama opsiyonel.
     - Diziliş: **Soru listesi** veya **Tablo** (sorular sütun olur, sahada satır eklenir).
     - Yan yana 1–12 soru; soru ile cevap yan yana ya da alt alta.
     - En fazla 250 soru.
   - **Soru ayarları:**
     - **Cevap türü:**
       - Kısa yazı
       - Seçeneklerden seç (seçenek ekle, çoklu seçim, "raporda yalnız seçileni yaz")
       - **Uygun / Uygun değil** (uygun değilse önem: **Hafif / Ağır** = minör/majör; hazır açıklamalar)
       - Uzun açıklama
       - Sayı / ölçüm
     - Personele ipucu.
     - **Hazır cevap** (`%companies.name%` gibi değişkenle otomatik doldurma).
     - Birim, "boş bırakılamaz".
     - Raporda soru ve cevap hizası, "basılı raporda gizle".
     - **Excel bağlantısı:** cevap bir Excel hücresine gönderilir (ör. B4) ya da sonuç bir hücreden alınır (ör. F12; "personel değiştirebilsin" seçeneğiyle). Yani **hesap motoru, taslağa yüklenen Excel dosyası.**
3. **Dokümantasyon**
   - Rapor formu no (FR.01), kontrol formu no (KF.01).
   - İkon, kapak fotoğrafı.
   - **Excel şablon dosyası** (.xlsx, hesaplama motoru).
   - **Uyumlu muayene cihazları**, uyumlu dokümantasyonlar.
   - "Taslağı Kaydet ve Yayınla" (sürüm oluşturur).
- Liste işlemleri: Önizle, Düzenle, Farklı Kaydet, Pasif Yap, Sil.
- İzinlerde ayrıca: **AI ile taslak içe aktarma** (OpenAI), varsayılan taslak belirleme, Excel indirme.

### 3.21 Analiz (`/admin/analytics`)
- **Dönem:** bu ay / geçen ay / son 3 ay / bu yıl / geçen yıl / son 12 ay / özel aralık. Karşılaştırma dönemi otomatik seçiliyor.
- **Süzgeçler:** sektör, firma, personel, hizmet, şehir. PDF olarak indirilebiliyor.
- **Öne çıkanlar:** dönemin personeli, uygunluk oranı, en yoğun gün, en çok yapılan hizmet.
- **KPI:** teklif, iş emri (tamamlanma %), rapor, tamamlanan muayene (önceki döneme göre).
- **Dönüşüm hunisi:** Teklif → Onaylanan → İş Emri → Rapor → Tamamlanan muayene.
- **Operasyonel hız:** ortalama muayene süresi, iş emri kapanış süresi, onay bekleme süresi.
- **Trend ve performans:**
  - Son 12 ay trendi
  - **Personel performansı:** tamamlanan, rapor, uygunsuzluk %, teklif (onaylı/toplam), tamamlanan tutar, havuzdaki atanmamışlar
- **Muayene sonuçları:**
  - Uygunluk dağılımı
  - Haftalık yoğunluk
  - Uygunsuzlukların yoğunlaştığı hizmetler ve firmalar
- **Kırılımlar:**
  - En çok yapılan hizmetler ve en çok iş yapılan firmalar
  - **Sektör ve il analizi** (rapor, iş emri, firma, pay, ciro, değişim)
- **Vadeler:**
  - Cihaz periyotları (dönemde / gecikmiş)
  - Araç vadeleri
- **Finansal özet** (KDV hariç): teklif tutarı, onaylanan, onay oranı (tutar ve adet), gerçekleşen iş, ortalama teklif.

### 3.22 Sistem Ayarları (`/admin/settings`, 13 sekme, Ctrl+S)
1. **Firma Bilgileri:** ad, tam ad, adres, tel, e-posta, web, vergi dairesi, vergi no/TCKN.
2. **Logo & Marka:** firma logosu, **TÜRKAK logosu**, akreditasyon aktif/pasif.
3. **Lokasyon & Yakıt:** merkez il/ilçe seçilince yakıt birim fiyatı saatlik güncel piyasa fiyatından otomatik geliyor.
4. **Çalışma Saatleri:** 7 gün için açık/kapalı + saat; hazır ayarlar.
5. **Cihaz Bildirimleri:**
   - Kanal: uygulama içi, e-posta.
   - Alıcı: cihaza atanmış kişi ya da (atama yoksa) yetkililer.
   - Vadesi geçenler de bildirilsin mi.
   - Zamanlama: hatırlatma penceresi, kaç gün kala (kalibrasyon / ara doğrulama / bakım), tekrar aralığı, hatırlatma basamakları.
6. **Araç Bildirimleri:** aynı mantık; muayene, emisyon, trafik sigortası, kasko; filo yetkilileri.
7. **Takvim ve Hatırlatmalar:**
   - Kanal: e-posta özeti, bildirim zili, vadesi geçenleri bildir, tekrar aralığı.
   - Takvim: varsayılan katmanlar, renk etiketleri.
   - Her tür için hatırlatma basamakları: teklif yenileme, karar bekleyen teklif, iş emri teslimi, sonraki muayene, yazılacak rapor.
8. **Çevrimdışı Kopyalama:** aç/kapa.
9. **Saha Görev Formu:**
   - Doküman bilgileri: doküman no, yayın tarihi, revizyon no ve tarihi.
   - Form metinleri: başlık ve alt başlık, firma kabul beyanı, düzenleyen taahhüt metni.
   - Boş hizmet satırı sayısı.
10. **E-posta:** "İş emri raporları" e-postası blok editörü.
    - Bloklar: özet kartı, rapor tablosu, düğmeler.
    - Değişkenler: yetkili, iş emri no, firma, şube, tarih, rapor sayısı, özet rapor bağlantısı, portal bağlantısı.
    - Önizleme var. Müşteri raporu **giriş yapmadan** açabiliyor.
11. **İzin ve Tatiller:** resmi tatiller otomatik tanınıyor; Ramazan ve Kurban bayramı tarihleri yıl yıl (2025–2029) girilebiliyor, arife için yarım gün seçeneği var.
12. **Güvenlik:** personel için 2FA zorunlu; firma kullanıcıları için 2FA zorunlu.
13. **Rapor:** **ikinci onay zorunlu** (muayeneciden farklı kişi); revize raporlarda numaraya **RV-1, RV-2** eki.

### 3.23 Üst bar, profil, yardım
- **Üst bar:** Ctrl+K hızlı arama, koyu tema, **bildirim zili** (`/admin/notifications`: tümü/okunmamış/okunmuş, "tümünü okundu işaretle"; ör. "İş Emri Teslimi Hatırlatması", "Yazılacak Rapor Hatırlatması"), kullanıcı menüsü (Profil, Yardım, Çıkış).
- **Profil:**
  - Ad, e-posta (değiştirmek için parola gerekli), telefon, unvan.
  - Atanmış departmanlar (salt okunur).
  - Islak imza.
  - Şifre değiştirme: en az 8 karakter, harf + rakam, yaygın şifre yasak; diğer oturumları kapatma seçeneği.
  - **2FA:** TOTP, kurulum ve kapatma.
- **Yardım merkezi:** 251 makale, 14 kategori, arama, görüntülenme sayısı, etiketler.
  - "Modül & Fatura" kategorisinin konuları: abonelik yenileme, lütuf süresi 30/60/90 gün, askıya alma, faturaya itiraz, geçmiş faturalar, plan yükseltme, çalışan limiti.
- **Modül kataloğu** (yardım makalesinden):
  - Cihaz Yönetimi, İş Emri, Rapor Üretimi, Teklif & Sözleşme
  - Fatura & Tahsilat, Rota Planlayıcı, Hatırlatma
  - Mobil Çevrimdışı, **AI Rapor Taslağı (OpenAI)**, Paraşüt Entegrasyonu
  - "Ayarlar → Modüller" ekranından açılıp kapatılıyor. Bu kiracıda menüde görünmüyor; Ortak Dosyalar sayfası 403 veriyor (modül kapalı).

---

## 4. Tanıtım sitesi (duzlem.io)

**Konumlandırma:** "Muayene kuruluşları için periyodik kontrol yazılımı". Kendisi periyodik kontrol hizmeti vermiyor, bu hizmeti veren kuruluşlara yazılım sağlıyor.

**Hedef kitle:** A tipi muayene kuruluşları, mühendislik büroları, OSGB/İSG firmaları, kalibrasyon laboratuvarları.

**Vaatler:**
- Rapor süresi 45 dk'dan 8 dk'ya iniyor (rapor başına 37 dk kazanç); sitede hesaplayıcı var (aylık rapor sayısı → kazanılan saat ve iş günü).
- 24 saatte kurulum.
- **137 hazır şablon**, 7 kategori: Elektrik 15, Kaldırma 37, Basınçlı Kap 25, İş Makinesi 16, Tezgâh 30, Yangın 6, Diğer 8.
- Word/Excel formları ücretsiz aktarılıyor.
- Rapor başına ücret yok.

**Farklılaştırıcılar:**
- **Geçersizlik Radarı:** 5 çapraz kontrol (personel yetkisi, kalibrasyon, İSG-KATİP sözleşmesi, form, imza).
- Çevrimdışı saha modu.
- **Nitelikli e-imza** ve zaman damgası.
- **Karekodlu rapor doğrulama:** kiracının kendi alt alanında, `kurulusadi.duzlem.io/dogrula`.
  - Görünenler: geçerli/iptal durumu, rapor no ve tipi, kuruluş, tarih, imza durumu.
  - Görünmeyenler: ücret, diğer müşteriler, ham ölçüm verisi, kişisel veriler.
  - İptal ve revizyon durumu doğrulama sonucunda görünüyor.
- Ekipman karekodu.
- Revizyon zinciri.
- Denetim hazırlık skoru.
- Personel aktivite takibi.
- Saha fotoğrafı ve konum kanıtı.
- Excel formülüyle hesap.
- Veri dışa aktarma (Excel/JSON).

**Entegrasyonlar:** İSG-KATİP (EKİPNET), nitelikli e-imza, Google Maps. Ek modüller: Paraşüt e-fatura, Arvento araç takibi, Ortak dosya yöneticisi.

**Fiyatlandırma** (liste fiyatı yayımlanmıyor, demo üzerinden teklif veriliyor):

| Paket | Kullanıcı | Eğitim | Destek | Ek |
|---|---|---|---|---|
| Başlangıç | 1–5 | 1 uzaktan oturum | E-posta | – |
| Kuruluş (önerilen) | 6–10 | 3 uzaktan oturum | Öncelikli | Şablon aktarımında öncelik |
| Kurumsal | 11+ | Yerinde | SLA + müşteri yöneticisi | Kuruma özel geliştirme |

- Yıllık ödemede 2 ay ücretsiz, uzun vadeli taahhüt yok.

**SEO içerikleri:**
- Ekipman rehberi: her ekipman için periyot (EK-III'e göre).
- Kalibrasyon cihazı rehberi: 16 cihaz.
- Mevzuat rehberleri, terimler sözlüğü.
- Şablon A-Z dizini, örnek raporlar.
- SSS: 21 soru, 6 başlık.

**Huni:** her sayfada "Ücretsiz demo (30 dk)" çağrısı ve iletişim için kurumsal e-posta adresi.

---

## 5. Yeni proje için çıkarımlar (öneri)

**Çekirdek veri modeli** (ilişki sırasıyla):
- **Organizasyon katmanı:** Kiracı (tenant) → Kullanıcı (rol, departman, yetkinlik, imza) / Departman.
- **Müşteri katmanı:** Firma → Şube → Firma Yetkilisi (portal kullanıcısı).
- **Katalog:** Hizmet (departman, periyot, süre, fiyat, ek nokta, akreditasyon) ↔ Rapor Taslağı (sürümlü; bölüm → kategori → soru; Excel bağlantısı) ↔ Doküman.
- **Satış:** Teklif (kalemler) → İş Emri (kalemler, personel atama + sözleşme no).
- **Operasyon:** İş Emri → Rapor (taslak sürümü, cevaplar JSON, sonuç, onay zinciri, revizyon, karekod, misafir token).
- **Kaynaklar:** Ölçüm Cihazı (periyotlar, işlem kayıtları, zimmet), Araç (vadeler, yakıt), İSG-KATİP Sözleşmesi.
- **Planlama ve ofis:** Takvim etkinliği, İzin (tür, bakiye), Tatil, Rota planı.
- **Altyapı:** Bildirim, Audit log / olay akışı (IP, aktör), Dosya.

**MVP sırası (önerim):**
1. Kiracı ve kullanıcı/rol/izin.
2. Firma, şube, yetkili.
3. Hizmet kataloğu.
4. **Rapor taslağı tasarımcısı + rapor doldurma + PDF.** En büyük değer ve en büyük karmaşıklık burada.
5. Teklif → İş emri → Rapor akışı.
6. Onay zinciri, revizyon ve karekod doğrulama.
7. Müşteri portalı.
8. Cihaz kalibrasyon takibi ve Geçersizlik Radarı kontrolleri.
9. Çevrimdışı PWA.
10. Takvim, hatırlatmalar, analiz.
11. İSG-KATİP içe aktarma, e-imza, Paraşüt ve benzeri entegrasyonlar.

**Zor parçalar:**
- Dinamik form motoru ve PDF düzen motoru (21 başlık yerleşimi, temalar).
- Excel formül motoru (sunucuda hücre hesaplama).
- Çevrimdışı senkron ve çakışma çözümü.
- Nitelikli e-imza entegrasyonu.
- İSG-KATİP Excel formatına uyum.
- Müşteri etkileşim takibi (tıklama ve piksel).

---

## 6. İncelenemeyenler / açık kalanlar
- **Müşteri portalı (Firma Yetkilisi görünümü):** O rolle oturum açmak ya da "Portala Giriş Yap" kullanmak gerekiyordu; kullanmadım.
- **Misafir rapor sayfası** (`/r/{token}`), **teklif onay sayfası**, **cihaz QR tarama sayfası:** Açmak müşteri istatistiklerine kayıt düşeceği için açılmadı.
- **Ayarlar → Modüller, Abonelik/Faturalama, Ortak Dosyalar, Loglar, AI taslak içe aktarma, araç yakıt ekranları:** Bu kiracıda menüde yok ya da erişim kapalı (403/404).
- **PDF çıktıları** (teklif, rapor, etiket, saha formu, özet rapor): oluşturulmadı/indirilmedi; görsel tasarımları görülmedi.
- **Ctrl+K arama sonuçları** ve dashboard **widget düzenleme modu**: ayrıntısıyla gezilmedi.
- **Cihaz periyot kaydı ekranı:** örnek cihazda periyot tanımlı olmadığı için açılmadı.
