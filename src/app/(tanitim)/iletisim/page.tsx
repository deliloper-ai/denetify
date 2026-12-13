import type { Metadata } from "next";
import { ILETISIM } from "@/lib/tanitim-bilgi";
import t from "../tanitim.module.css";
import s from "./iletisim.module.css";
import { DemoFormu } from "./form";

export const metadata: Metadata = {
  title: { absolute: "İletişim ve demo talebi | Denetify" },
  description: "Denetify'ı kuruluşunuzun iş akışıyla görmek için demo isteyin ya da bize ulaşın.",
};

export default function Iletisim() {
  const bilgiVar = ILETISIM.eposta || ILETISIM.telefon || ILETISIM.whatsapp || ILETISIM.adres;
  return (
    <>
      <header className={t.baslik}>
        <h1>Demo isteyin</h1>
        <p>Formu doldurun; kuruluşunuzun muayene türlerine göre Denetify&apos;ı göstermek ve fiyat teklifi hazırlamak için size dönelim.</p>
      </header>
      <section className={`${t.bolum} ${s.duzen}`}>
        <DemoFormu />
        {bilgiVar && (
          <aside className={s.bilgi} aria-labelledby="iletisim-baslik">
            <h2 id="iletisim-baslik">Doğrudan ulaşın</h2>
            <dl>
              {ILETISIM.eposta && <div><dt>E-posta</dt><dd><a href={`mailto:${ILETISIM.eposta}`}>{ILETISIM.eposta}</a></dd></div>}
              {ILETISIM.telefon && <div><dt>Telefon</dt><dd><a href={`tel:${ILETISIM.telefon.replace(/[^\d+]/g, "")}`}>{ILETISIM.telefon}</a></dd></div>}
              {ILETISIM.whatsapp && <div><dt>WhatsApp</dt><dd><a href={`https://wa.me/${ILETISIM.whatsapp}`} rel="noopener">Mesaj gönder</a></dd></div>}
              {ILETISIM.adres && <div><dt>Adres</dt><dd>{ILETISIM.adres}</dd></div>}
            </dl>
          </aside>
        )}
      </section>
    </>
  );
}
