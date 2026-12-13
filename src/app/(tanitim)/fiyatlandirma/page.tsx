import type { Metadata } from "next";
import Link from "next/link";
import t from "../tanitim.module.css";
import s from "./fiyat.module.css";

export const metadata: Metadata = {
  title: { absolute: "Fiyatlandırma | Denetify" },
  description: "Denetify fiyatı kuruluşunuzun büyüklüğüne ve ihtiyacına göre hazırlanır. Teklif için birkaç bilgi yeterli.",
};

// shortcut: paket ve fiyatlar henüz belli değil; netleşince bu sayfaya paket tablosu eklenecek
const SORULAR = [
  ["Kaç kişi kullanacak?", "Muayeneci, onaylayıcı ve ofis personeli dahil panel kullanıcısı sayısı."],
  ["Hangi muayeneleri yapıyorsunuz?", "Kaldırma ekipmanı, basınçlı kap, elektrik tesisatı, topraklama gibi muayene türleriniz ve rapor düzenleriniz."],
  ["Yılda kaç rapor düzenliyorsunuz?", "Yaklaşık iş emri ve rapor sayısı."],
  ["Mevcut verileriniz nerede?", "Firma, ekipman ve geçmiş rapor kayıtlarınızın şu an tutulduğu yer (Excel, başka bir program, kâğıt)."],
] as const;

const DAHIL = ["Teklif ve iş emri", "Saha raporu ve çevrimdışı rapor", "Muayeneci ve onaylayıcı onayı", "Karekodlu PDF ve doğrulama sayfası", "Firma yetkilisi portalı", "Karekod etiket stoğu", "Cihaz, araç, personel ve izin takibi", "Yetkiler, analiz ve işlem geçmişi"];

export default function Fiyatlandirma() {
  return (
    <>
      <header className={t.baslik}>
        <h1>Fiyatı kuruluşunuza göre hazırlıyoruz</h1>
        <p>Beş kişilik bir muayene ofisiyle onlarca muayenecisi olan bir kuruluşun ihtiyacı aynı değil. Aşağıdaki soruların cevabını iletmeniz, size uygun teklifi hazırlamamız için yeterli.</p>
      </header>

      <section className={`${t.bolum} ${s.duzen}`}>
        <div>
          <h2 className={t.bolumBaslik}>Teklif için bilmemiz gerekenler</h2>
          <dl className={s.sorular}>
            {SORULAR.map(([soru, aciklama]) => (
              <div key={soru}><dt>{soru}</dt><dd>{aciklama}</dd></div>
            ))}
          </dl>
          <Link href="/iletisim" className={t.dugme}>Teklif iste</Link>
        </div>
        <aside className={s.dahil} aria-labelledby="dahil-baslik">
          <h2 id="dahil-baslik">Panelde neler var</h2>
          <ul>{DAHIL.map((x) => <li key={x}>{x}</li>)}</ul>
          <Link href="/ozellikler" className={t.baglanti}>Bütün özellikler</Link>
        </aside>
      </section>
    </>
  );
}
