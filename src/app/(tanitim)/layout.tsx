import Link from "next/link";
import { Bricolage_Grotesque } from "next/font/google";
import { ILETISIM } from "@/lib/tanitim-bilgi";
import t from "./tanitim.module.css";

const yazi = Bricolage_Grotesque({ subsets: ["latin", "latin-ext"], display: "swap" });

const MENU = [
  ["/ozellikler", "Özellikler"],
  ["/nasil-calisir", "Nasıl çalışır"],
  ["/fiyatlandirma", "Fiyatlandırma"],
  ["/iletisim", "İletişim"],
] as const;

function Isaret() {
  return (
    <span className={t.isaret} aria-hidden="true">
      <svg viewBox="0 0 100 100"><path d="M27 52l14 14 32-33" /></svg>
    </span>
  );
}

export default function TanitimDuzeni({ children }: LayoutProps<"/">) {
  return (
    <div className={`${t.kok} ${yazi.className}`}>
      <a href="#icerik" className={t.atla}>İçeriğe geç</a>
      <header className={t.ust}>
        <Link href="/" className={t.marka} aria-label="Denetify ana sayfa"><Isaret />denetify</Link>
        <nav aria-label="Ana menü" className={t.menu}>
          {MENU.map(([href, ad]) => <Link key={href} href={href}>{ad}</Link>)}
        </nav>
        <div className={t.ustSag}>
          <Link href="/login" className={t.dugmeIkincil}>Panele giriş</Link>
          {/* dar ekranda menü: JS gerektirmeyen açılır liste */}
          <details className={t.mobilMenu}>
            <summary aria-label="Menüyü aç">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
            </summary>
            <nav aria-label="Mobil menü">
              {MENU.map(([href, ad]) => <Link key={href} href={href}>{ad}</Link>)}
              <Link href="/login">Panele giriş</Link>
            </nav>
          </details>
        </div>
      </header>

      <main id="icerik">{children}</main>

      <footer className={t.alt}>
        <div className={t.altIc}>
          <div className={t.altMarka}>
            <Link href="/" className={t.marka}><Isaret />denetify</Link>
            <p>Muayene kuruluşları için periyodik kontrol yazılımı.</p>
          </div>
          <nav aria-label="Alt menü" className={t.altMenu}>
            {MENU.map(([href, ad]) => <Link key={href} href={href}>{ad}</Link>)}
            <Link href="/login">Panele giriş</Link>
          </nav>
          {(ILETISIM.eposta || ILETISIM.telefon || ILETISIM.adres) && (
            <address className={t.altIletisim}>
              {ILETISIM.eposta && <a href={`mailto:${ILETISIM.eposta}`}>{ILETISIM.eposta}</a>}
              {ILETISIM.telefon && <a href={`tel:${ILETISIM.telefon.replace(/[^\d+]/g, "")}`}>{ILETISIM.telefon}</a>}
              {ILETISIM.adres && <span>{ILETISIM.adres}</span>}
            </address>
          )}
        </div>
        <p className={t.telif}>© 2026 Denetify. Denetify bir <a href="https://evoris.com.tr" rel="noopener">Evoris Software</a> kuruluşudur.</p>
      </footer>
    </div>
  );
}
