import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { aracDosyasi, aracSayfasi, bugun } from "./araclar";

/**
 * duzlem.io tanıtım sitesinin (ön yüz) yerel aynasını sunar.
 * Sayfalar scripts/front-ayna.py ile front-ayna/sayfalar/ altına HTML'i değiştirilmeden indirilir;
 * burada yalnız yerelde çalışması için gereken dönüşümler yapılır:
 *  - aynı-site mutlak bağlantılar (https://duzlem.io/…) göreli yapılır (canonical / og / JSON-LD dokunulmaz),
 *  - Cloudflare e-posta koruması çözülür (yerelde /cdn-cgi betiği yok),
 *  - Google Ads / Tag Manager ve Cloudflare Web Analytics etiketleri FRONT_ANALYTICS=1 değilse çıkarılır
 *    (gerçek ölçümlere sahte ziyaret yazmasın),
 *  - araç formlarındaki tarih alanlarının max="…" değeri sunum günüdür (orijinalde sunucu her istekte bugünü yazar),
 *  - hesaplama / takip çizelgesi sorguları yerelde hesaplanır (src/lib/front/araclar.ts).
 */
const KOK = path.join(process.cwd(), "front-ayna", "sayfalar");

/** /a/b?page=2 → a/b__page-2.html ; / → index.html */
export function frontDosya(yol: string, page?: string | null) {
  const temiz = yol.replace(/\/+$/, "") || "/index";
  if (temiz.includes("..")) return null;
  const ad = temiz.replace(/^\//, "") + (page ? `__page-${page}` : "");
  return path.join(KOK, ad + ".html");
}

const cfCoz = (hex: string) => {
  const k = parseInt(hex.slice(0, 2), 16);
  let s = "";
  for (let i = 2; i < hex.length; i += 2) s += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ k);
  return s;
};

export function frontDonustur(html: string) {
  let h = html;
  // Cloudflare e-posta koruması
  h = h.replace(/<script data-cfasync="false" src="\/cdn-cgi\/[^"]+"><\/script>\s*/g, "");
  h = h.replace(/<span class="__cf_email__" data-cfemail="([0-9a-f]+)">\[email&#160;protected\]<\/span>/g, (_, x: string) => cfCoz(x));
  h = h.replace(/href="\/cdn-cgi\/l\/email-protection#([0-9a-f]+)"/g, (_, x: string) => `href="mailto:${cfCoz(x)}"`);
  // Ölçüm etiketleri
  if (process.env.FRONT_ANALYTICS !== "1") {
    h = h.replace(/<script async src="https:\/\/www\.googletagmanager\.com\/[^"]*"><\/script>\s*/g, "");
    h = h.replace(/<script>(?:(?!<\/script>)[\s\S])*?(?:gtag\(|gtm\.start)(?:(?!<\/script>)[\s\S])*<\/script>\s*/g, "");
    h = h.replace(/<noscript><iframe src="(?:https:)?\/\/www\.googletagmanager\.com[\s\S]*?<\/noscript>\s*/g, "");
    h = h.replace(/<script[^>]*src="https:\/\/static\.cloudflareinsights\.com\/[^"]*"[^>]*><\/script>\s*/g, "");
  }
  // Tarih alanlarının üst sınırı: bugün
  h = h.replace(/(<input [^>]*type="date" [^>]*max=")\d{4}-\d{2}-\d{2}(")/g, `$1${bugun()}$2`);
  // Aynı-site bağlantılar → göreli (canonical/alternate korunur)
  const korunan: string[] = [];
  h = h.replace(/<link\s+rel="(?:canonical|alternate)"[^>]*>/g, (m) => `\u0000K${korunan.push(m) - 1}\u0000`);
  h = h.replace(/(\s(?:href|src|action|poster|data-src))="https?:\/\/(?:www\.)?duzlem\.io(\/[^"]*)?"/g, (_, a: string, y?: string) => `${a}="${y || "/"}"`);
  h = h.replace(/(\s(?:srcset|imagesrcset))="([^"]*)"/g, (_, a: string, v: string) => `${a}="${v.replace(/https?:\/\/(?:www\.)?duzlem\.io\//g, "/")}"`);
  h = h.replace(/\u0000K(\d+)\u0000/g, (_, i: string) => korunan[Number(i)]);
  return h;
}

const HTML_BASLIK = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" };

/** Orijinalin "Sayfa bulunamadı" sayfası (ayna: front-ayna/sayfalar/__404.html) */
export async function front404() {
  try {
    const html = await readFile(path.join(KOK, "__404.html"), "utf8");
    return new Response(frontDonustur(html), { status: 404, headers: HTML_BASLIK });
  } catch {
    return new Response("Sayfa bulunamadı", { status: 404 });
  }
}

/** yol: "/a/b"; sp: sorgu (araç sayfaları ve ?page=N için) */
export async function frontSun(yol: string, sp: URLSearchParams = new URLSearchParams()) {
  const dosyaYanit = aracDosyasi(yol, sp);
  if (dosyaYanit !== undefined) return dosyaYanit ?? front404();
  const dosya = frontDosya(yol, sp.get("page"));
  if (!dosya) return null;
  let html: string;
  try {
    html = await readFile(dosya, "utf8");
  } catch {
    return null;
  }
  // Araç sorgusu: orijinal sunucu sonucu ham HTML'e yazar; aynı sırayla önce hesap, sonra yerel dönüşüm
  const arac = aracSayfasi(yol.replace(/\/+$/, ""), html, sp);
  return new Response(frontDonustur(arac ?? html), { status: 200, headers: HTML_BASLIK });
}
