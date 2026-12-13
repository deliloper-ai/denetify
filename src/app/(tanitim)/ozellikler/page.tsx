import type { Metadata } from "next";
import Link from "next/link";
import t from "../tanitim.module.css";
import s from "./ozellikler.module.css";

export const metadata: Metadata = {
  title: { absolute: "Özellikler | Denetify" },
  description: "Teklif, iş emri, saha raporu, karekodlu doğrulama, firma portalı, cihaz, araç ve personel yönetimi: Denetify'ın bütün modülleri.",
};

type Modul = { ad: string; ozet: string; maddeler: string[] };
const GRUPLAR: { id: string; ad: string; aciklama: string; moduller: Modul[] }[] = [
  {
    id: "satis", ad: "Satış ve müşteri", aciklama: "Müşteri kaydından onaylanmış teklife kadar.",
    moduller: [
      { ad: "Teklifler", ozet: "Ekipman listesinden fiyatlı teklif hazırlayın, PDF'ini müşteriye e-postayla gönderin.", maddeler: ["Otomatik teklif numarası (D.YY.NNNNN)", "Kendi teklif temanız ve taslaklarınız", "Müşteri teklifi portaldan onaylar ya da reddeder", "Onaylanan teklif tek adımda iş emrine döner"] },
      { ad: "Firmalar ve şubeler", ozet: "Müşteri firmalarınızı şubeleri, sektörleri ve yetkilileriyle birlikte tutun.", maddeler: ["Şube bazında adres ve iletişim bilgisi", "Sektör sınıflandırması", "Firma yetkililerine portal erişimi"] },
      { ad: "Firma yetkilisi portalı", ozet: "Müşteriniz kendi tekliflerini, raporlarını ve iş emirlerini kendisi takip eder.", maddeler: ["Teklif onayı ve reddi", "Firmaya ait raporlar ve PDF'leri", "Sonraki kontrol tarihlerini gösteren vade takvimi", "Rapora itiraz gönderme"] },
    ],
  },
  {
    id: "operasyon", ad: "Operasyon", aciklama: "İşin planlanması ve sahaya çıkış.",
    moduller: [
      { ad: "İş emirleri", ozet: "Muayene işlerini muayenecilere atayın; kimin hangi işte olduğunu tek listede görün.", maddeler: ["Otomatik iş emri numarası (IE.YY.NNNNN)", "Bir iş emrinde birden çok ekipman ve rapor", "Tamamlanan raporları müşteriye toplu e-postayla gönderme", "Personelim, tümü ve yeni iş emri görünümleri"] },
      { ad: "İSG Katip", ozet: "İSG Katip'ten indirdiğiniz sözleşme Excel'ini yükleyin; firmalar ve personel kendiliğinden eşleşsin.", maddeler: ["Firma eşleştirme: mevcut kayda bağla ya da yeni firma ekle", "Personel eşleştirme TC kimlik numarasıyla", "Atama sırasında sözleşmesi olmayan personel için uyarı"] },
      { ad: "Yol planlayıcı", ozet: "Bir personelin günlük iş emirlerini haritada görün ve en kısa sırayı alın.", maddeler: ["Durakları haritada gösterme", "Sırayı elle değiştirme"] },
      { ad: "Saha görev formu", ozet: "Sahada keşif ve görev bilgilerini forma girin, PDF olarak alın.", maddeler: ["Hazır form düzeni", "PDF çıktısı"] },
    ],
  },
  {
    id: "rapor", ad: "Raporlama", aciklama: "Sahada doldurulan rapordan doğrulanabilir PDF'e.",
    moduller: [
      { ad: "Rapor doldurma", ozet: "Muayeneci raporu tablette ya da bilgisayarda doldurur; taslak otomatik kaydedilir.", maddeler: ["Otomatik rapor numarası (M.YY.NNNNN)", "Uygun, şartlı uygun ve uygun değil sonuçları", "Ekipman başına ölçüm tabloları", "Islak imza görselini rapora ekleme"] },
      { ad: "Çevrimdışı rapor", ozet: "İnternet olmayan sahada rapor doldurmaya devam edin; bağlantı gelince veriler gönderilir.", maddeler: ["Telefona ve tablete uygulama gibi eklenir", "Önceden açılan raporlar cihazda saklanır"] },
      { ad: "Onay ve revizyon", ozet: "Rapor muayeneci ve onaylayıcı onayından geçmeden müşteriye gitmez.", maddeler: ["Muayeneci onayı, ardından onaylayıcı onayı", "Reddedilen rapor gerekçesiyle geri döner", "Onaylı raporda kontrollü revizyon", "Onay bekleyenler listesi"] },
      { ad: "Karekodlu doğrulama", ozet: "Her onaylı raporun karekodu, herkese açık bir doğrulama sayfası açar.", maddeler: ["Giriş gerektirmeyen doğrulama sayfası", "PDF'i doğrulama sayfasından görüntüleme", "Sahte ya da değiştirilmiş raporu ayırt etme"] },
      { ad: "Rapor taslakları", ozet: "Her ekipman türü için soru, tablo ve sonuç düzenini kendiniz kurun.", maddeler: ["Bölümler, sorular ve ölçüm tabloları", "Rapor metinlerinde otomatik dolan alanlar", "Teklif ve belge temaları"] },
      { ad: "Rapor itirazları", ozet: "Müşteri itirazlarını kayda alın, sonucunu ve revizyonu izleyin.", maddeler: ["Portaldan gelen itirazlar tek listede", "İtiraza bağlı revizyon takibi"] },
    ],
  },
  {
    id: "kaynak", ad: "Kaynaklar", aciklama: "Muayeneyi mümkün kılan personel, cihaz ve araçlar.",
    moduller: [
      { ad: "Karekod etiket stoğu", ozet: "Karekod etiketlerini toplu basın, ekipmana yapıştırın, raporla eşleyin.", maddeler: ["Toplu etiket baskısı ve baskı geçmişi", "Etiketi okutup rapora bağlama", "Hızlı etiket"] },
      { ad: "Cihazlar ve kalibrasyon", ozet: "Ölçüm cihazlarınızın kalibrasyon ve bakım kayıtlarını tutun.", maddeler: ["Kalibrasyon ve bakım geçmişi", "Bakım kaydı sertifikası", "Cihaz karekodu", "Excel'den toplu içe aktarma"] },
      { ad: "Araçlar", ozet: "Şirket araçlarının muayene, sigorta ve yakıt kayıtlarını izleyin.", maddeler: ["Muayene ve sigorta tarihleri için hatırlatma", "Yakıt kayıtları", "Araç karekodu"] },
      { ad: "Personel, izin ve takvim", ozet: "Personel bilgilerini, izinleri ve resmî tatilleri tek takvimde görün.", maddeler: ["İzin talebi ve onayı, izin bakiyesi", "Resmî tatiller", "Takvimi telefonunuzun takvimine bağlama (iCal)", "Departmanlar"] },
      { ad: "Ürün ve hizmetler, dokümanlar", ozet: "Hizmet kataloğunuzu ve şirket içi dokümanlarınızı düzenli tutun.", maddeler: ["Fiyatlı hizmet listesi", "Doküman ve dosya paylaşımı"] },
    ],
  },
  {
    id: "yonetim", ad: "Yönetim ve güvenlik", aciklama: "Kimin neyi gördüğünü ve yaptığını siz belirlersiniz.",
    moduller: [
      { ad: "Yetkiler ve roller", ozet: "Rolleri tanımlayın, gerektiğinde kişiye özel izin verin ya da alın.", maddeler: ["Ayrıntılı izin listesi", "Sistem yöneticisi, personel ve firma yetkilisi rolleri"] },
      { ad: "Analiz", ozet: "Dönemsel iş, rapor ve teklif sayılarını karşılaştırmalı görün.", maddeler: ["Dönem karşılaştırması", "PDF analiz raporu"] },
      { ad: "Güvenlik", ozet: "Hesapları iki adımlı doğrulamayla koruyun, yapılan işlemleri geriye dönük izleyin.", maddeler: ["İki adımlı doğrulama (doğrulama uygulamasıyla)", "Kullanıcı işlem geçmişi", "Her kuruluşun verisi ayrı tutulur"] },
      { ad: "Ayarlar ve yardım", ozet: "E-posta şablonlarını ve şirket bilgilerinizi ayarlayın.", maddeler: ["Müşteriye giden e-postaların önizlemesi", "Şirket logosu ve bilgileri", "250’den fazla makalelik yardım merkezi"] },
    ],
  },
];

export default function Ozellikler() {
  return (
    <>
      <header className={t.baslik}>
        <h1>Bir muayene kuruluşunun ihtiyaç duyduğu her şey</h1>
        <p>Denetify; teklif, iş emri, saha raporu ve onayın yanında personel, cihaz, araç ve müşteri ilişkilerini de aynı yerde toplar. Modüller birbirine bağlıdır: teklif iş emrine, iş emri rapora, rapor müşteri portalına akar.</p>
      </header>

      <div className={s.duzen}>
        <nav className={s.icindekiler} aria-label="Özellik grupları">
          <ul>
            {GRUPLAR.map((g) => <li key={g.id}><a href={`#${g.id}`}>{g.ad}</a></li>)}
          </ul>
        </nav>

        <div className={s.gruplar}>
          {GRUPLAR.map((g) => (
            <section key={g.id} id={g.id} className={s.grup} aria-labelledby={`${g.id}-baslik`}>
              <h2 id={`${g.id}-baslik`}>{g.ad}</h2>
              <p className={s.grupAciklama}>{g.aciklama}</p>
              {g.moduller.map((m) => (
                <article key={m.ad} className={s.modul}>
                  <h3>{m.ad}</h3>
                  <p>{m.ozet}</p>
                  <ul>{m.maddeler.map((x) => <li key={x}>{x}</li>)}</ul>
                </article>
              ))}
            </section>
          ))}
        </div>
      </div>

      <section className={t.cagri}>
        <h2>Kendi iş akışınızla görün</h2>
        <p>Kuruluşunuzun muayene türlerini ve rapor düzenini anlatın, Denetify&apos;ı size göre gösterelim.</p>
        <div className={t.cagriEylem}>
          <Link href="/iletisim" className={t.dugmeBeyaz}>Demo iste</Link>
          <Link href="/nasil-calisir" className={t.baglanti}>Nasıl çalıştığını gör</Link>
        </div>
      </section>
    </>
  );
}
