import "server-only";
import { createHash } from "node:crypto";
import EKIPMAN from "@/front/veri/hesaplama-ekipman.json";
import CIHAZ from "@/front/veri/kalibrasyon-cihaz.json";

/**
 * duzlem.io ön yüzündeki sunucu taraflı GET araçlarının yerel karşılığı:
 *  - /periyodik-kontrol-hesaplama (?ekipman&tarih) + /takvim.ics
 *  - /periyodik-kontrol-takip-cizelgesi (?e[]&a[]&t[]) + /cizelge.csv + /takvim.ics
 *  - /kalibrasyon-takip-cizelgesi (?c[]&a[]&t[]&p[]) + /cizelge.csv + /takvim.ics
 * Kurallar ve HTML (boşluklar dahil) orijinalin GET çıktılarından çıkarıldı (2026-12-12).
 * Ekipman süreleri/standartları src/front/veri/hesaplama-ekipman.json (orijinalden toplandı).
 */

type Ekipman = { ad: string; periyot: string; standartlar: string | null; notlar: string[]; ay: number | null };
const EK = EKIPMAN as Record<string, Ekipman>;
const CI = CIHAZ as Record<string, string>;
const SITE = "https://duzlem.io";

// ---------- ortak yardımcılar ----------
export function bugun() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date());
}
/** PHP e(): htmlspecialchars(ENT_QUOTES) */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
const unesc = (s: string) => s.replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
/** PHP urlencode */
const penc = (s: string) => encodeURIComponent(s).replace(/[!'()*~]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase()).replace(/%20/g, "+");

function tarihGecerli(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
/** Ay ekleme, ay sonunda taşmadan (31.08 + 6 ay → 28.02) */
function ayEkle(iso: string, ay: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const hedef = new Date(Date.UTC(y, m - 1 + ay, 1));
  const son = new Date(Date.UTC(hedef.getUTCFullYear(), hedef.getUTCMonth() + 1, 0)).getUTCDate();
  hedef.setUTCDate(Math.min(d, son));
  return hedef.toISOString().slice(0, 10);
}
const gunEkle = (iso: string, n: number) => new Date(Date.parse(iso + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const gunFark = (a: string, b: string) => Math.round((Date.parse(a + "T00:00:00Z") - Date.parse(b + "T00:00:00Z")) / 86400000);
const trTarih = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

/** PHP dizi sorgusu: x[]=..., x[3]=... (ekleme sırası, sayısal anahtar) */
function dizi(sp: URLSearchParams, ad: string) {
  const m = new Map<number, string>();
  let sonraki = 0;
  for (const [k, v] of sp) {
    const r = k.match(new RegExp(`^${ad}\\[(\\d*)\\]$`));
    if (!r) continue;
    const i = r[1] === "" ? sonraki : Number(r[1]);
    m.set(i, v);
    sonraki = Math.max(sonraki, i + 1);
  }
  return m;
}
const httpQuery = (gruplar: [string, string[]][]) =>
  gruplar.flatMap(([ad, vs]) => vs.map((v, i) => `${penc(`${ad}[${i}]`)}=${penc(v)}`)).join("&");

// ---------- iCalendar ----------
const icsMetin = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
function katla(satir: string) {
  const b = Buffer.from(satir, "utf8");
  if (b.length <= 75) return satir;
  const parcalar: string[] = [];
  let i = 0, limit = 75;
  while (i < b.length) {
    let j = Math.min(i + limit, b.length);
    while (j < b.length && (b[j] & 0xc0) === 0x80) j--; // çok baytlı karakteri bölme
    parcalar.push(b.subarray(i, j).toString("utf8"));
    i = j; limit = 74;
  }
  return parcalar.join("\r\n ");
}
type Olay = { uid: string; tarih: string; ozet: string; aciklama: string; url: string; alarm: string };
function ics(prodid: string, olaylar: Olay[]) {
  const st = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", `PRODID:${prodid}`, "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const o of olaylar) {
    L.push("BEGIN:VEVENT", `UID:${o.uid}@duzlem.io`, `DTSTAMP:${st}`, `DTSTART;VALUE=DATE:${o.tarih.replace(/-/g, "")}`,
      `DTEND;VALUE=DATE:${gunEkle(o.tarih, 1).replace(/-/g, "")}`, `SUMMARY:${icsMetin(o.ozet)}`, `DESCRIPTION:${icsMetin(o.aciklama)}`,
      `URL:${o.url}`, "TRANSP:TRANSPARENT", "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsMetin(o.alarm)}`, "TRIGGER:-P30D", "END:VALARM", "END:VEVENT");
  }
  L.push("END:VCALENDAR");
  return L.map(katla).join("\r\n") + "\r\n";
}
const sha1 = (s: string) => createHash("sha1").update(s).digest("hex");
const dosyaYaniti = (govde: string, tur: string, ad: string) =>
  new Response(govde, { headers: { "Content-Type": `${tur}; charset=utf-8`, "Content-Disposition": `attachment; filename="${ad}"`, "X-Content-Type-Options": "nosniff" } });

// ---------- CSV (PHP fputcsv, ";" ayraç, \r\n) ----------
const csvAlan = (v: string) => (/[;"\n\r\t ]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const csv = (satirlar: string[][]) => "\ufeff" + satirlar.map((r) => r.map(csvAlan).join(";") + "\r\n").join("");

const PK_ACIKLAMA = "Bu tarih İş Ekipmanları Yönetmeliği EK-III'teki en uzun süredir; imalatçı talimatı, standart ya da risk değerlendirmesi daha kısa süre gerektirebilir. Yalnızca bilgilendirme amaçlıdır; kesin değildir ve resmî belge niteliği taşımaz. Düzlem bir yazılım işletmesidir; periyodik kontrol hizmeti vermez. Kesin tarihi yetkili kişiye doğrulatın.";

// ---------- sorgulu sayfa başlığı ----------
function sorguluBaslik(html: string) {
  return html.replace(/<link rel="alternate" hreflang="[^"]*" href="[^"]*">\n/g, "")
    .replace(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex, follow">');
}
const durumSinif = (g: number) => (g < 0 ? "takip-durum takip-durum--gecmis" : g <= 30 ? "takip-durum takip-durum--yakin" : "takip-durum");
const durumMetin = (g: number) => (g < 0 ? `Süresi geçmiş · ${-g} gün önce ` : g <= 30 ? `30 gün içinde · ${g} gün ` : `Planlı · ${g} gün `);
const durumCsv = (g: number) => (g < 0 ? "Süresi geçmiş" : g <= 30 ? "30 gün içinde" : "Planlı");

// =============== Periyodik kontrol hesaplama ===============
type HesapGirdi = { ekipman: string; tarih: string };
type HesapSonuc = { hata?: string; alanHata?: boolean; ek?: Ekipman; sonraki?: string | null };
function hesapla({ ekipman, tarih }: HesapGirdi): HesapSonuc | null {
  if (ekipman === "") return tarih !== "" ? { hata: "Listeden bir ekipman seçin.", alanHata: true } : null;
  const ek = EK[ekipman];
  if (!ek) return { hata: "Listeden bir ekipman seçin." };
  if (tarih === "") return null;
  if (!tarihGecerli(tarih)) return { hata: "Son kontrol tarihini gün.ay.yıl olarak girin." };
  if (tarih > bugun()) return { hata: "Son kontrol tarihi bugünden sonra olamaz." };
  return { ek, sonraki: ek.ay == null ? null : ayEkle(tarih, ek.ay) };
}
const HATA = (m: string) => `\n              <p class="field__error hesap-hata" role="alert">${m}</p>\n          `;

function hesapHtml(g: HesapGirdi, s: HesapSonuc) {
  if (s.hata) return HATA(s.hata);
  const ek = s.ek!;
  const muted = `                    <p class="muted">\n            Periyot: <strong>${ek.periyot}</strong>\n` +
    (ek.standartlar != null ? `             · Standartlar: ${ek.standartlar}           </p>\n` : `           </p>\n`);
  const notlar = ek.notlar.map((n) => `                      <p class="muted">${n}</p>\n`).join("");
  const NOT = `                    <p class="hesap-sonuc__not">Bu sonuç yalnızca bilgilendirme amaçlıdır; kesin değildir ve resmî belge niteliği taşımaz.\n            Tarih yönetmelikteki en uzun süreye göredir; kesin tarihi kontrolü yapan yetkili kişiye doğrulatın. <a href="#hesap-uyari-baslik">Ayrıntı</a></p>\n        </div>\n          `;
  let h = `\n                      <div class="hesap-sonuc">\n          <span class="label">${ek.ad}</span>\n`;
  if (!s.sonraki) return h + `                      <p class="hesap-sonuc__tarih">Bu ekipman için sabit bir süre yok.</p>\n` + muted + notlar + "          " + NOT;
  const gun = gunFark(s.sonraki, bugun());
  const kalan = gun < 0
    ? `                              <strong>Süre ${-gun} gün önce dolmuş.</strong> Periyodik kontrol gecikmeden yaptırılmalı;\n                yaptırılmamasının sonuçları <a href="https://duzlem.io/mevzuat/periyodik-kontrol-yapilmazsa-ne-olur">bu rehberde</a>.\n`
    : gun <= 30 ? `                              <strong>${gun} gün kaldı.</strong> Kontrolü şimdi planlayın.\n` : `                              ${gun} gün kaldı.\n`;
  const url = `${SITE}/periyodik-kontrol-hesaplama?ekipman=${penc(g.ekipman)}&tarih=${penc(g.tarih)}`;
  const ad = unesc(ek.ad), per = unesc(ek.periyot);
  const detay = `Son kontrol: ${trTarih(g.tarih)}. Periyot: ${per}.\n${PK_ACIKLAMA}\n${url}`;
  const gcal = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${penc(`Periyodik kontrol son tarihi: ${ad}`)}&dates=${s.sonraki.replace(/-/g, "")}${penc("/")}${gunEkle(s.sonraki, 1).replace(/-/g, "")}&details=${penc(detay)}`;
  h += `                      <p class="hesap-sonuc__tarih">\n              Bir sonraki periyodik kontrol en geç\n              <strong><time datetime="${s.sonraki}">${trTarih(s.sonraki)}</time></strong>\n            </p>\n            <p>\n${kalan}                          </p>\n`;
  h += muted + notlar;
  h += `                                <p class="hesap-takvim">\n              <a class="btn btn--ghost btn--sm" href="${SITE}/periyodik-kontrol-hesaplama/takvim.ics?ekipman=${esc(penc(g.ekipman))}&amp;tarih=${esc(penc(g.tarih))}" rel="nofollow" download>Takvime ekle (.ics)</a>\n              <a class="btn btn--ghost btn--sm" href="${esc(gcal)}" rel="nofollow noopener" target="_blank">Google Takvim'e ekle</a>\n            </p>\n`;
  return h + NOT;
}

function hesaplamaSayfa(html: string, sp: URLSearchParams) {
  let h = sorguluBaslik(html);
  const g = { ekipman: sp.get("ekipman") ?? "", tarih: sp.get("tarih") ?? "" };
  if (g.ekipman && EK[g.ekipman]) h = h.replace(`<option value="${g.ekipman}" >`, `<option value="${g.ekipman}" selected>`);
  h = h.replace(/(<input id="h-tarih" name="tarih" type="date" value=")("[^>]*>)/, `$1${esc(g.tarih)}$2`);
  const s = hesapla(g);
  if (s?.alanHata) h = h.replace(/<div class="field">(\s*<label for="h-ekipman">)/, '<div class="field is-error">$1');
  if (s) h = h.replace(/(<div id="sonuc" aria-live="polite">)\n {10}<\/div>/, `$1${hesapHtml(g, s)}</div>`);
  return h;
}

function hesaplamaIcs(sp: URLSearchParams) {
  const g = { ekipman: sp.get("ekipman") ?? "", tarih: sp.get("tarih") ?? "" };
  const s = hesapla(g);
  if (!s || s.hata || !s.sonraki) return null;
  const ad = unesc(s.ek!.ad), per = unesc(s.ek!.periyot);
  const url = `${SITE}/periyodik-kontrol-hesaplama?ekipman=${penc(g.ekipman)}&tarih=${penc(g.tarih)}`;
  const govde = ics("-//Duzlem//Periyodik Kontrol Hesaplayici//TR", [{
    uid: sha1(`${g.ekipman}|${g.tarih}`), tarih: s.sonraki, ozet: `Periyodik kontrol son tarihi: ${ad}`,
    aciklama: `Son kontrol: ${trTarih(g.tarih)}. Periyot: ${per}.\n${PK_ACIKLAMA}\n${url}`, url, alarm: `30 gün sonra periyodik kontrol süresi doluyor: ${ad}`,
  }]);
  return dosyaYaniti(govde, "text/calendar", `periyodik-kontrol-${s.sonraki}.ics`);
}

// =============== Takip çizelgeleri (periyodik + kalibrasyon) ===============
type Tur = "pk" | "kal";
type Satir = { e: string; a: string; t: string; p: string; hata?: string };
type Gecerli = Satir & { ad: string; tanim: string; sonraki: string | null; periyotHtml: string; periyotDuz: string; ay?: number };

const ALANLAR: Record<Tur, string[]> = { pk: ["e", "a", "t"], kal: ["c", "a", "t", "p"] };
function satirlar(tur: Tur, sp: URLSearchParams): Satir[] {
  const al = ALANLAR[tur].map((k) => dizi(sp, k));
  const ust = Math.max(-1, ...al.flatMap((m) => [...m.keys()])) + 1;
  const out: Satir[] = [];
  for (let i = 0; i < ust; i++) {
    const v = al.map((m) => (m.get(i) ?? "").trim());
    if (v.every((x) => x === "")) continue;
    out.push(tur === "pk" ? { e: v[0], a: v[1], t: v[2], p: "" } : { e: v[0], a: v[1], t: v[2], p: v[3] });
    if (out.length === 30) break;
  }
  return out;
}
function dogrula(tur: Tur, r: Satir, sira: number): Gecerli | null {
  const bugunIso = bugun();
  const tarihHata = !tarihGecerli(r.t) ? "Son kontrol tarihini gün.ay.yıl olarak girin." : r.t > bugunIso ? "Son kontrol tarihi bugünden sonra olamaz." : null;
  if (tur === "pk") {
    const ek = EK[r.e];
    if (!ek) { r.hata = `${sira}. satır: Listeden bir ekipman seçin.`; return null; }
    if (tarihHata) { r.hata = `${sira}. satır: ${tarihHata}`; return null; }
    return { ...r, ad: ek.ad, tanim: r.a, sonraki: ek.ay == null ? null : ayEkle(r.t, ek.ay), periyotHtml: ek.periyot, periyotDuz: unesc(ek.periyot) };
  }
  if (!(r.e in CI)) { r.hata = `${sira}. satır: Listeden bir cihaz seçin (listede yoksa &quot;Diğer&quot;).`; return null; }
  if (r.e === "diger" && !r.a) { r.hata = `${sira}. satır: &quot;Diğer&quot; seçtiyseniz tanım alanına cihazın adını yazın.`; return null; }
  if (tarihHata) { r.hata = `${sira}. satır: ${tarihHata.replace("Son kontrol", "Son kalibrasyon")}`; return null; }
  const ay = /^\d+$/.test(r.p) ? Number(r.p) : NaN;
  if (!(ay >= 1 && ay <= 60)) { r.hata = `${sira}. satır: Kalibrasyon aralığını 1 ile 60 arasında ay olarak girin.`; return null; }
  const diger = r.e === "diger";
  return { ...r, ad: diger ? esc(r.a) : esc(CI[r.e]), tanim: diger ? "" : r.a, sonraki: ayEkle(r.t, ay), periyotHtml: `${ay} ay`, periyotDuz: `${ay} ay`, ay };
}
function hesaplaCizelge(tur: Tur, sp: URLSearchParams) {
  const rs = satirlar(tur, sp);
  const gecerli = rs.map((r, i) => dogrula(tur, r, i + 1)).filter((x): x is Gecerli => !!x);
  // Sonraki tarihe göre (sabit süresi olmayanlar sonda), eşitlikte giriş sırası
  const sirali = gecerli.map((g, i) => ({ g, i })).sort((x, y) => {
    const a = x.g.sonraki, b = y.g.sonraki;
    if (a === b) return x.i - y.i;
    if (!a) return 1; if (!b) return -1;
    return a < b ? -1 : 1;
  }).map((x) => x.g);
  return { rs, sirali };
}
const SAYFA: Record<Tur, string> = { pk: "periyodik-kontrol-takip-cizelgesi", kal: "kalibrasyon-takip-cizelgesi" };
const sorgu = (tur: Tur, rs: Satir[]) => httpQuery(ALANLAR[tur].map((k) => [k, rs.map((r) => (k === "e" || k === "c" ? r.e : k === "a" ? r.a : k === "t" ? r.t : r.p))]));

function cizelgeHtml(tur: Tur, rs: Satir[], sirali: Gecerli[]) {
  if (!sirali.length) return rs.some((r) => r.hata) ? HATA("Çizelge oluşturulamadı: işaretli satırları düzeltin.") : null;
  const q = esc(sorgu(tur, rs));
  const pk = tur === "pk";
  const [c1, c2, c3, c4] = pk ? ["Ekipman", "Son kontrol", "Periyot", "Sonraki (en geç)"] : ["Cihaz", "Son kalibrasyon", "Aralık", "Sonraki kalibrasyon"];
  let h = `\n              <div class="takip-sonuc">\n          <div class="takip-sonuc__ust">\n            <h2 class="detail-h2" style="margin:0">Çizelgeniz (${sirali.length} ${pk ? "ekipman" : "cihaz"})</h2>\n            <p class="hesap-takvim">\n              ` +
    `<a class="btn btn--ink btn--sm" href="${SITE}/${SAYFA[tur]}/cizelge.csv?${q}" rel="nofollow" download>Excel için indir (.csv)</a>              ` +
    `<a class="btn btn--ghost btn--sm" href="${SITE}/${SAYFA[tur]}/takvim.ics?${q}" rel="nofollow" download>Takvime ekle (.ics)</a>              <button type="button" class="btn btn--ghost btn--sm" data-yazdir hidden>Yazdır</button>\n            </p>\n          </div>\n          <div class="tablo-kap">\n            <table class="takip-tablo">\n` +
    `              <thead><tr><th>${c1}</th><th>${c2}</th><th>${c3}</th><th>${c4}</th><th>Durum</th></tr></thead>\n              <tbody>\n`;
  const bugunIso = bugun();
  h += sirali.map((g) => {
    const ad = `<strong>${g.ad}</strong>${g.tanim ? `<br><span class="muted">${esc(g.tanim)}</span>` : ""}`;
    const sonraki = g.sonraki ? `<time datetime="${g.sonraki}">${trTarih(g.sonraki)}</time>` : " — ";
    const gun = g.sonraki ? gunFark(g.sonraki, bugunIso) : null;
    const durum = gun == null ? `<span class="takip-durum">Sabit süre yok</span>` : `<span class="${durumSinif(gun)}">${durumMetin(gun)}</span>`;
    return `                                                    <tr>\n                    <td data-etiket="${c1}">${ad}</td>\n                    <td data-etiket="${c2}">${trTarih(g.t)}</td>\n                    <td data-etiket="${c3}">${g.periyotHtml}</td>\n                    <td data-etiket="${c4}">${sonraki}</td>\n                    <td data-etiket="Durum">${durum}</td>\n                  </tr>\n`;
  }).join("");
  const not = pk
    ? `Yalnızca bilgilendirme amaçlıdır; kesin değildir ve resmî belge niteliği taşımaz. Tarihler yönetmelikteki en uzun sürelere göredir;\n            kesin tarihleri kontrolü yapan yetkili kişiye doğrulatın. Girdiğiniz bilgiler kaydedilmez; çizelgeyi yeniden açmak için bu sayfanın adresini yer imlerine ekleyin.`
    : `Yalnızca bilgilendirme amaçlıdır; resmî belge niteliği taşımaz. Tarihler girdiğiniz aralığa göre hesaplanır;\n            aralığı mevzuat değil kuruluşunuz belirler. Girdiğiniz bilgiler kaydedilmez; çizelgeyi yeniden açmak için bu sayfanın adresini yer imlerine ekleyin.`;
  return h + `                              </tbody>\n            </table>\n          </div>\n          <p class="hesap-sonuc__not">${not}</p>\n        </div>\n          `;
}

function cizelgeSayfa(tur: Tur, html: string, sp: URLSearchParams) {
  let h = sorguluBaslik(html);
  const { rs, sirali } = hesaplaCizelge(tur, sp);
  // Form satırları: dolu satırlar + 2 boş, en az 8, en çok 30
  const ol = h.match(/<ol class="takip-form__satirlar" data-takip-satirlar>\n([\s\S]*?)\n {14}<\/ol>/);
  if (ol) {
    const lis = ol[1].split(/(?= {28}<li class="takip-satir")/);
    const sablon = lis[0].replace(/\n$/, "");
    const adet = Math.min(30, Math.max(8, rs.length + 2));
    const yeni = Array.from({ length: adet }, (_, i) => {
      const n = i + 1, r = rs[i];
      let li = sablon.replace(/aria-hidden="true">1</, `aria-hidden="true">${n}<`).replace(/(t-[eatcp]-)1"/g, `$1${n}"`).replace(/>1\. /g, `>${n}. `);
      if (!r) return li;
      if (r.e) li = li.replace(`<option value="${esc(r.e)}" >`, `<option value="${esc(r.e)}" selected>`);
      li = li.replace(/(name="a\[\]" type="text" maxlength="60" value=")"/, `$1${esc(r.a)}"`).replace(/(name="t\[\]" type="date" value=")"/, `$1${esc(r.t)}"`);
      if (tur === "kal") li = li.replace(/(name="p\[\]" type="number" inputmode="numeric" min="1" max="60" step="1" value=")"/, `$1${esc(r.p)}"`);
      if (r.hata) {
        li = li.replace('<li class="takip-satir" data-takip-satir>', '<li class="takip-satir is-error" data-takip-satir>')
          .replace(/\n {22}<\/li>$/, `\n                          <p class="field__error takip-satir__hata" role="alert">${r.hata}</p>\n                      </li>`);
      }
      return li;
    });
    h = h.replace(ol[0], `<ol class="takip-form__satirlar" data-takip-satirlar>\n${yeni.join("\n")}\n              </ol>`);
  }
  const ic = cizelgeHtml(tur, rs, sirali);
  if (ic) h = h.replace(/(<div id="cizelge" aria-live="polite">)\n {10}<\/div>/, `$1${ic}</div>`);
  return h;
}

function cizelgeCsv(tur: Tur, sp: URLSearchParams) {
  const { sirali } = hesaplaCizelge(tur, sp);
  if (!sirali.length) return null;
  const pk = tur === "pk";
  const bugunIso = bugun();
  const bas = pk ? ["Ekipman", "Tanım / seri no", "Son kontrol", "Periyot (EK-III)", "Sonraki kontrol (en geç)", "Kalan gün", "Durum"]
    : ["Cihaz", "Tanım / seri no", "Son kalibrasyon", "Kalibrasyon aralığı (ay)", "Sonraki kalibrasyon", "Kalan gün", "Durum"];
  const rows = sirali.map((g) => {
    const gun = g.sonraki ? gunFark(g.sonraki, bugunIso) : null;
    return [unesc(g.ad), g.tanim, trTarih(g.t), pk ? g.periyotDuz : String(g.ay), g.sonraki ? trTarih(g.sonraki) : "—", gun == null ? "—" : String(gun), gun == null ? "Sabit süre yok" : durumCsv(gun)];
  });
  const notlar = pk
    ? ["Yalnızca bilgilendirme amaçlıdır; kesin değildir ve resmî belge niteliği taşımaz. Tarihler İş Ekipmanları Yönetmeliği EK-III'teki en uzun sürelere göredir; imalatçı talimatı, standart ya da risk değerlendirmesi daha kısa süre gerektirebilir. Kesin tarihi yetkili kişiye doğrulatın."]
    : ["Yalnızca bilgilendirme amaçlıdır; resmî belge niteliği taşımaz. Kalibrasyon aralığını mevzuat değil kuruluşunuz belirler; tarihler girdiğiniz aralığa göre hesaplanmıştır."];
  const govde = csv([bas, ...rows, [], ...notlar.map((n) => [n]), [`Kaynak: ${SITE}/${SAYFA[tur]}`]]);
  return dosyaYaniti(govde, "text/csv", `${SAYFA[tur]}.csv`);
}

function cizelgeIcs(tur: Tur, sp: URLSearchParams) {
  const { rs, sirali } = hesaplaCizelge(tur, sp);
  if (!sirali.length) return null;
  const url = `${SITE}/${SAYFA[tur]}?${sorgu(tur, rs)}`;
  const pk = tur === "pk";
  const olaylar: Olay[] = [];
  sirali.forEach((g, i) => {
    if (!g.sonraki) return;
    const ad = unesc(g.ad), etiket = g.tanim ? `${ad} (${g.tanim})` : ad;
    olaylar.push(pk ? {
      uid: sha1(`${g.e}|${g.t}|${g.a}|${i}`), tarih: g.sonraki, ozet: `Periyodik kontrol son tarihi: ${etiket}`,
      aciklama: `Son kontrol: ${trTarih(g.t)}. Periyot: ${g.periyotDuz}.\n${PK_ACIKLAMA}\n${url}`, url, alarm: `30 gün sonra periyodik kontrol süresi doluyor: ${etiket}`,
    } : {
      uid: sha1(`kal|${ad}|${g.t}|${g.tanim}|${i}`), tarih: g.sonraki, ozet: `Kalibrasyon son tarihi: ${etiket}`,
      aciklama: `Son kalibrasyon: ${trTarih(g.t)}. Aralık: ${g.ay} ay (kuruluşunuzun belirlediği).\nYalnızca bilgilendirme amaçlıdır; resmî belge niteliği taşımaz. Düzlem bir yazılım işletmesidir; kalibrasyon hizmeti vermez.\n${url}`,
      url, alarm: `30 gün sonra kalibrasyon süresi doluyor: ${etiket}`,
    });
  });
  const govde = ics(pk ? "-//Duzlem//Periyodik Kontrol Takip Cizelgesi//TR" : "-//Duzlem//Kalibrasyon Takip Cizelgesi//TR", olaylar);
  return dosyaYaniti(govde, "text/calendar", pk ? "periyodik-kontrol-takvimi.ics" : "kalibrasyon-takvimi.ics");
}

/** Sorgulu araç sayfası: aynalanan HTML'e sonucu işler. Araç değilse null. */
export function aracSayfasi(yol: string, html: string, sp: URLSearchParams): string | null {
  if (![...sp.keys()].length) return null;
  if (yol === "/periyodik-kontrol-hesaplama") return hesaplamaSayfa(html, sp);
  if (yol === "/periyodik-kontrol-takip-cizelgesi") return cizelgeSayfa("pk", html, sp);
  if (yol === "/kalibrasyon-takip-cizelgesi") return cizelgeSayfa("kal", html, sp);
  return null;
}

/** Dışa aktarım uçları (.ics / .csv). Yol tanınmazsa undefined; girdi geçersizse null (→ 404). */
export function aracDosyasi(yol: string, sp: URLSearchParams): Response | null | undefined {
  switch (yol) {
    case "/periyodik-kontrol-hesaplama/takvim.ics": return hesaplamaIcs(sp);
    case "/periyodik-kontrol-takip-cizelgesi/cizelge.csv": return cizelgeCsv("pk", sp);
    case "/periyodik-kontrol-takip-cizelgesi/takvim.ics": return cizelgeIcs("pk", sp);
    case "/kalibrasyon-takip-cizelgesi/cizelge.csv": return cizelgeCsv("kal", sp);
    case "/kalibrasyon-takip-cizelgesi/takvim.ics": return cizelgeIcs("kal", sp);
  }
  return undefined;
}
export const ARAC_DOSYA_YOLLARI = ["/periyodik-kontrol-hesaplama/takvim.ics", "/periyodik-kontrol-takip-cizelgesi/cizelge.csv", "/periyodik-kontrol-takip-cizelgesi/takvim.ics", "/kalibrasyon-takip-cizelgesi/cizelge.csv", "/kalibrasyon-takip-cizelgesi/takvim.ics"];
