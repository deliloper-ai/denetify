#!/usr/bin/env python3
"""duzlem.io ön yüzünün (tanıtım sitesi) yerel aynası.

Kullanım:  python3 -I scripts/front-ayna.py [--yeniden]

- Site haritası (sitemap.xml) + ana sayfa ile başlar, aynı sitedeki bağlantıları izler.
- Her sayfanın HTML'ini değiştirmeden front-ayna/sayfalar/ altına yazar
  (/ → index.html, /a/b → a/b.html, ?page=N → a/b__page-N.html).
- Sayfaların kullandığı aynı-site varlıklarını (görsel, css, js, font, pdf…) public/ altına aynı yolla indirir.
- robots.txt'deki yasaklı dizinlere (api, arac, partials, data) girmez.
- Siteyi yormamak için istekler sıralı ve aralıklıdır. Var olan dosyalar --yeniden verilmezse tekrar indirilmez.
Sunum: src/app/route.ts ve src/app/[...yol]/route.ts (bkz. src/lib/front/sun.ts).
"""
import json, os, re, sys, time, urllib.parse, urllib.request
from html import unescape

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAYFA_DIZ = os.path.join(KOK, "front-ayna", "sayfalar")
PUBLIC = os.path.join(KOK, "public")
SITE = "https://duzlem.io"
UA = "Mozilla/5.0 (Macintosh) duzlem-yerel-ayna"
BEKLE = 0.25
YENIDEN = "--yeniden" in sys.argv
YASAK = ("/api/", "/arac/", "/partials/", "/data/", "/cdn-cgi/", "/assets/img/icerik/adaylar/", "/assets/img/ornek-rapor/_orijinal/")
VARLIK_UZ = re.compile(r"\.(png|jpe?g|webp|gif|svg|ico|css|js|woff2?|ttf|pdf|xml|txt|json|mp4|webm|avif|xlsx?|docx?|zip)$", re.I)


def al(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Encoding": "identity"})
    for deneme in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.status, r.headers.get("Content-Type", ""), r.read(), r.geturl()
        except urllib.error.HTTPError as e:
            return e.code, "", b"", url
        except Exception:
            time.sleep(2 + deneme * 3)
    return 0, "", b"", url


def sayfa_dosyasi(yol, sorgu):
    yol = yol.rstrip("/") or "/index"
    ad = yol.lstrip("/")
    if sorgu:
        q = urllib.parse.parse_qs(sorgu)
        if list(q) == ["page"]:
            ad += f"__page-{q['page'][0]}"
        else:
            return None  # başka sorgulu sayfalar (arama vb.) aynalanmaz
    return os.path.join(SAYFA_DIZ, ad + ".html")


def ic_mi(u):
    p = urllib.parse.urlparse(u)
    return p.netloc in ("duzlem.io", "www.duzlem.io", "") and p.scheme in ("https", "http", "")


def main():
    os.makedirs(SAYFA_DIZ, exist_ok=True)
    kuyruk, gorulen, varliklar = [SITE + "/"], set(), set()
    # Site haritaları
    for sm in ["sitemap-sayfalar", "sitemap-sablonlar", "sitemap-mevzuat", "sitemap-kalibrasyon"]:
        st, _, govde, _ = al(f"{SITE}/{sm}.xml"); time.sleep(BEKLE)
        if st == 200:
            os.makedirs(PUBLIC, exist_ok=True)
            open(os.path.join(PUBLIC, sm + ".xml"), "wb").write(govde)
            kuyruk += [unescape(x) for x in re.findall(r"<loc>([^<]+)</loc>", govde.decode("utf8", "replace"))]
    for ek in ["sitemap.xml", "robots.txt", "mevzuat.xml"]:
        varliklar.add("/" + ek)
    hatalar, sayac = [], 0
    while kuyruk:
        url = kuyruk.pop(0)
        p = urllib.parse.urlparse(urllib.parse.urljoin(SITE + "/", url))
        anahtar = p.path + ("?" + p.query if p.query else "")
        if anahtar in gorulen or not ic_mi(p.geturl()):
            continue
        gorulen.add(anahtar)
        if any(p.path.startswith(y) for y in YASAK):
            continue
        if VARLIK_UZ.search(p.path):
            varliklar.add(p.path); continue
        dosya = sayfa_dosyasi(p.path, p.query)
        if not dosya:
            continue
        if os.path.exists(dosya) and not YENIDEN:
            html = open(dosya, encoding="utf8").read()
        else:
            st, tur, govde, son = al(SITE + anahtar); time.sleep(BEKLE)
            if st != 200 or "html" not in tur:
                hatalar.append(f"{st} {anahtar}"); continue
            if urllib.parse.urlparse(son).path.rstrip("/") != p.path.rstrip("/"):
                hatalar.append(f"yonlendirme {anahtar} -> {son}")
            html = govde.decode("utf8", "replace")
            os.makedirs(os.path.dirname(dosya), exist_ok=True)
            open(dosya, "w", encoding="utf8").write(html)
            sayac += 1
            if sayac % 25 == 0:
                print(f"{sayac} sayfa indirildi, kuyruk {len(kuyruk)}", flush=True)
        # Bağlantılar ve varlıklar
        for m in re.finditer(r'(?:href|src|action|poster|data-src)="([^"]+)"', html):
            u = unescape(m.group(1))
            if u.startswith(("#", "mailto:", "tel:", "javascript:", "data:")):
                continue
            tam = urllib.parse.urljoin(SITE + p.path, u)
            if ic_mi(tam):
                q = urllib.parse.urlparse(tam)
                (varliklar.add(q.path) if VARLIK_UZ.search(q.path) else kuyruk.append(q.path + ("?" + q.query if q.query else "")))
        for m in re.finditer(r'(?:srcset|imagesrcset)="([^"]+)"', html):
            for parca in m.group(1).split(","):
                u = parca.strip().split(" ")[0]
                tam = urllib.parse.urljoin(SITE + p.path, unescape(u))
                if ic_mi(tam):
                    varliklar.add(urllib.parse.urlparse(tam).path)
        for m in re.finditer(r"url\(['\"]?([^'\")]+)['\"]?\)", html):
            tam = urllib.parse.urljoin(SITE + p.path, m.group(1))
            if ic_mi(tam) and not m.group(1).startswith("data:"):
                varliklar.add(urllib.parse.urlparse(tam).path)
    # Varlıklar (CSS içindeki url()'ler de)
    bekleyen, inen = sorted(varliklar), set()
    while bekleyen:
        yol = urllib.parse.unquote(bekleyen.pop(0))
        if yol in inen or any(yol.startswith(y) for y in YASAK):
            continue
        inen.add(yol)
        hedef = os.path.join(PUBLIC, yol.lstrip("/"))
        if not (os.path.exists(hedef) and not YENIDEN):
            st, _, govde, _ = al(SITE + urllib.parse.quote(yol)); time.sleep(BEKLE)
            if st != 200:
                hatalar.append(f"{st} varlik {yol}"); continue
            os.makedirs(os.path.dirname(hedef), exist_ok=True)
            open(hedef, "wb").write(govde)
        if yol.endswith(".css"):
            css = open(hedef, encoding="utf8", errors="replace").read()
            for m in re.finditer(r"url\(['\"]?([^'\")]+)['\"]?\)", css):
                if not m.group(1).startswith("data:"):
                    tam = urllib.parse.urljoin(SITE + yol, m.group(1))
                    if ic_mi(tam):
                        bekleyen.append(urllib.parse.urlparse(tam).path)
    ozet = {"sayfa": len([1 for _ in os.walk(SAYFA_DIZ)]), "gorulen": len(gorulen), "varlik": len(inen), "hatalar": hatalar}
    open(os.path.join(KOK, "front-ayna", "ozet.json"), "w", encoding="utf8").write(json.dumps(ozet, ensure_ascii=False, indent=1))
    print(f"Bitti: {len(gorulen)} adres görüldü, {len(inen)} varlık, {len(hatalar)} hata/uyarı")


if __name__ == "__main__":
    main()
