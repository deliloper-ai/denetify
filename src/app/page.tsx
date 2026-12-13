import type { Metadata } from "next";
import Link from "next/link";
import { Bricolage_Grotesque } from "next/font/google";
import { qrSvg } from "@/lib/qr-svg";
import s from "./page.module.css";

const yazi = Bricolage_Grotesque({ subsets: ["latin", "latin-ext"], display: "swap" });

export const metadata: Metadata = {
  title: { absolute: "Denetify | Muayene kuruluşları için periyodik kontrol yazılımı" },
  description: "Teklif, iş emri, saha raporu, onay ve karekodlu doğrulama tek yerde. Periyodik kontrol yapan muayene kuruluşları için.",
};

const ADIMLAR = [
  ["Teklif", "Firma ve ekipman listesinden teklifi hazırlarsınız; müşteri portaldan onaylar."],
  ["İş emri", "Onaylanan teklif iş emrine döner ve muayeneciye atanır."],
  ["Saha", "Muayeneci raporu tablette doldurur. İnternet yoksa çevrimdışı devam eder."],
  ["Onay", "Rapor önce muayeneciden, ardından onaylayıcıdan geçer."],
  ["Teslim", "PDF rapor müşteriye e-postayla gider. Karekod, herkese açık doğrulama sayfasını açar."],
  ["Hatırlatma", "Sonraki kontrol tarihi yaklaşınca hem firmaya hem size haber verilir."],
] as const;

const MODULLER = [
  ["Karekod etiket stoğu", "Etiketleri toplu basın, ekipmana yapıştırın, raporla eşleyin."],
  ["Cihaz ve kalibrasyon", "Ölçüm cihazlarınızın kalibrasyon ve bakım tarihlerini izleyin."],
  ["Araçlar ve rota", "Günün iş emirlerini haritada görün, en kısa sırayla dolaşın."],
  ["Personel ve takvim", "İzinleri, resmî tatilleri ve saha görevlerini tek takvimde görün."],
  ["İSG Katip", "Sözleşme Excel'ini yükleyin; firma ve personel kendiliğinden eşleşsin."],
  ["Firma yetkilisi portalı", "Müşteriniz tekliflerini, raporlarını ve vade takvimini kendisi takip etsin."],
  ["Rapor ve teklif taslakları", "Her ekipman türü için kendi rapor düzeninizi ve teklif temanızı kurun."],
  ["Rapor itirazları", "Müşteri itirazlarını kayıt altına alın, revizyonu izleyin."],
] as const;

export default function Tanitim() {
  const qr = qrSvg("Denetify M.26.00042").replace('fill="#000000"', 'fill="#241446"');
  return (
    <div className={`${s.sayfa} ${yazi.className}`}>
      <header className={s.ust}>
        <Link href="/" className={s.marka} aria-label="Denetify ana sayfa">
          <span className={s.isaret} aria-hidden="true">
            <svg viewBox="0 0 100 100"><path d="M27 52l14 14 32-33" /></svg>
          </span>
          denetify
        </Link>
        <Link href="/login" className={s.dugmeIkincil}>Panele giriş</Link>
      </header>

      <main>
        <section className={s.giris}>
          <div className={s.girisMetin}>
            <h1>Muayene raporu sahada yazılır, müşteride doğrulanır.</h1>
            <p>
              Denetify, periyodik kontrol yapan muayene kuruluşlarının teklifini, iş emrini, saha raporunu ve onayını tek yerde toplar.
              Onaylanan rapor PDF olarak müşteriye gider; üzerindeki karekodu okutan herkes raporun gerçek olduğunu görür.
            </p>
            <div className={s.eylemler}>
              <Link href="/login" className={s.dugme}>Panele giriş yap</Link>
              <a href="#akis" className={s.baglanti}>Nasıl çalıştığını gör</a>
            </div>
          </div>

          <div className={s.yigin}>
          <figure className={s.rapor} aria-label="Örnek periyodik kontrol raporu">
            <div className={s.raporUst}>
              <span>Periyodik Kontrol Raporu</span>
              <strong>M.26.00042</strong>
            </div>
            <dl className={s.raporAlanlar}>
              <div><dt>Firma</dt><dd>Ege Kaldırma Hizmetleri A.Ş.</dd></div>
              <div><dt>Ekipman</dt><dd>Kule vinç, 8 ton</dd></div>
              <div><dt>Muayene tarihi</dt><dd>12.12.2026</dd></div>
              <div><dt>Sonraki kontrol</dt><dd>12.12.2027</dd></div>
              <div><dt>Sonuç</dt><dd><span className={s.uygun}>Uygun</span></dd></div>
            </dl>
            <div className={s.raporAlt}>
              <ul className={s.imzalar}>
                <li><span aria-hidden="true">✓</span> Muayeneci onayı</li>
                <li><span aria-hidden="true">✓</span> Onaylayıcı onayı</li>
              </ul>
              <div className={s.qr} dangerouslySetInnerHTML={{ __html: qr }} />
            </div>
            <div className={s.muhur} aria-hidden="true">
              <svg viewBox="0 0 120 120">
                <defs><path id="muhur-yay" d="M60 60m-44 0a44 44 0 1 1 88 0a44 44 0 1 1-88 0" /></defs>
                <circle cx="60" cy="60" r="56" />
                <circle cx="60" cy="60" r="33" className={s.muhurIc} />
                <text><textPath href="#muhur-yay" textLength="268" lengthAdjust="spacing">DENETİFY İLE DOĞRULANDI •</textPath></text>
                <path d="M47 61l9 9 18-19" className={s.muhurTik} />
              </svg>
            </div>
          </figure>
          </div>
        </section>

        <section id="akis" className={s.akis}>
          <h2>Bir muayene işinin yolu</h2>
          <ol>
            {ADIMLAR.map(([ad, aciklama]) => (
              <li key={ad}>
                <h3>{ad}</h3>
                <p>{aciklama}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className={s.moduller}>
          <h2>Günlük işin geri kalanı da burada</h2>
          <dl>
            {MODULLER.map(([ad, aciklama]) => (
              <div key={ad}>
                <dt>{ad}</dt>
                <dd>{aciklama}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className={s.cagri}>
          <h2>Kuruluşunuzun paneline girin</h2>
          <p>Hesabınız varsa e-posta adresinizle giriş yapın. Hesabınız yoksa kuruluşunuzun yöneticisinden davet isteyin.</p>
          <Link href="/login" className={s.dugmeBeyaz}>Panele giriş yap</Link>
        </section>
      </main>

      <footer className={s.alt}>
        <span>© 2026 Denetify</span>
        <span>Muayene kuruluşları için periyodik kontrol yazılımı</span>
      </footer>
    </div>
  );
}
