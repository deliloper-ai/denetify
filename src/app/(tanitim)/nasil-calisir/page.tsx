import type { Metadata } from "next";
import Link from "next/link";
import t from "../tanitim.module.css";
import s from "./nasil.module.css";

export const metadata: Metadata = {
  title: { absolute: "Nasıl çalışır | Denetify" },
  description: "Tekliften sonraki kontrol hatırlatmasına: bir muayene işinin Denetify'daki yolu, rapor onay adımları ve karekodlu doğrulama.",
};

const ADIMLAR = [
  { ad: "Teklif", kim: "Satış veya sistem yöneticisi", ne: "Müşteri firmayı ve muayene edilecek ekipmanları seçip fiyatlı teklif hazırlar. Teklif PDF olarak e-postayla gider.", sonuc: "Müşteri teklifi portaldan onaylar ya da reddeder." },
  { ad: "İş emri", kim: "Planlama", ne: "Onaylanan teklif iş emrine dönüşür. Ekipmanlar, tarih ve muayeneci atanır; İSG Katip sözleşmesi olmayan personel için uyarı çıkar.", sonuc: "Muayeneci, işi kendi iş emirleri listesinde görür." },
  { ad: "Saha", kim: "Muayeneci", ne: "Ekipman türüne uygun rapor taslağıyla raporu doldurur, ölçümleri girer, sonucu seçer. Taslak otomatik kaydedilir; internet yoksa çevrimdışı devam eder.", sonuc: "Rapor onaya gönderilir." },
  { ad: "Onay", kim: "Muayeneci ve onaylayıcı", ne: "Rapor önce muayenecinin, ardından onaylayıcının onayından geçer. Uygun bulunmayan rapor gerekçesiyle geri döner.", sonuc: "Onaylanan raporun karekodlu PDF'i oluşur." },
  { ad: "Teslim", kim: "Denetify", ne: "İş emrinin raporları müşteri yetkilisine tek e-postada gider. Yetkili raporları giriş yapmadan açabilir, portalda da bulur.", sonuc: "Karekodu okutan herkes raporu doğrulayabilir." },
  { ad: "Hatırlatma", kim: "Denetify", ne: "Raporun sonraki kontrol tarihi vade takvimine işlenir. Tarih yaklaşınca panelde hatırlatma bildirimi alırsınız; müşteriniz de yaklaşan kontrollerini portaldaki vade takviminde görür.", sonuc: "Bir sonraki muayene için yeni teklif hazırlanır." },
] as const;

const DURUMLAR = [
  ["Başlatılmadı", "İş emrinde bekliyor"],
  ["Dolduruluyor", "Muayeneci sahada"],
  ["Muayeneci onayında", "Kontrol ediliyor"],
  ["Onaylayıcı onayında", "Son kontrol"],
  ["Tamamlandı", "PDF ve karekod hazır"],
] as const;

export default function NasilCalisir() {
  return (
    <>
      <header className={t.baslik}>
        <h1>Bir muayene işinin baştan sona yolu</h1>
        <p>Denetify&apos;da her iş aynı yolu izler. Kimin sırada olduğu, raporun hangi aşamada beklediği ve müşteriye ne gittiği her an görünür.</p>
      </header>

      <section className={t.bolum} aria-label="Adımlar">
        <ol className={s.adimlar}>
          {ADIMLAR.map((a) => (
            <li key={a.ad} className={s.adim}>
              <div className={s.adimBas}>
                <h2>{a.ad}</h2>
                <p className={s.kim}>{a.kim}</p>
              </div>
              <p>{a.ne}</p>
              <p className={s.sonuc}>{a.sonuc}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={t.bolumLila}>
        <h2 className={t.bolumBaslik}>Rapor hangi aşamada?</h2>
        <p className={s.lilaMetin}>Her raporun durumu listelerde görünür. Reddedilen rapor yeniden doldurulmak üzere muayeneciye döner.</p>
        <ol className={s.durumlar}>
          {DURUMLAR.map(([ad, alt]) => (
            <li key={ad}><strong>{ad}</strong><span>{alt}</span></li>
          ))}
        </ol>
      </section>

      <section className={`${t.bolum} ${s.dogrulama}`}>
        <div>
          <h2 className={t.bolumBaslik}>Karekodu okutan ne görür?</h2>
          <p>Raporun üzerindeki karekod, giriş gerektirmeyen bir doğrulama sayfası açar. Müşteriniz, denetim yapan kurum ya da sahadaki herhangi biri raporun gerçekten sizin tarafınızdan düzenlendiğini ve hangi sonucu taşıdığını buradan görür.</p>
          <p>Sayfadan raporun PDF&apos;i de açılabilir. Böylece elden ele dolaşan bir fotokopinin değiştirilip değiştirilmediği kolayca anlaşılır.</p>
        </div>
        <figure className={s.telefon} aria-label="Örnek doğrulama sayfası">
          <div className={s.ekran}>
            <p className={s.dogrulandi}><span aria-hidden="true">✓</span> Rapor doğrulandı</p>
            <dl>
              <div><dt>Rapor no</dt><dd>M.26.00042</dd></div>
              <div><dt>Düzenleyen</dt><dd>Örnek Muayene Ltd.</dd></div>
              <div><dt>Ekipman</dt><dd>Kule vinç, 8 ton</dd></div>
              <div><dt>Sonuç</dt><dd>Uygun</dd></div>
              <div><dt>Geçerlilik</dt><dd>12.12.2027</dd></div>
            </dl>
            <span className={s.pdf}>PDF görüntüle</span>
          </div>
        </figure>
      </section>

      <section className={t.cagri}>
        <h2>Kendi iş akışınızla deneyin</h2>
        <p>Muayene türlerinizi ve rapor düzeninizi anlatın; Denetify&apos;ı kuruluşunuza göre gösterelim.</p>
        <div className={t.cagriEylem}>
          <Link href="/iletisim" className={t.dugmeBeyaz}>Demo iste</Link>
          <Link href="/ozellikler" className={t.baglanti}>Bütün özellikler</Link>
        </div>
      </section>
    </>
  );
}
