import { NextResponse, type NextRequest } from "next/server";
import { HATA_400_HTML } from "@/lib/hata/sayfa-400";
import FRONT_LISTE from "@/front/yollar.json";

/** duzlem.io tanıtım sitesinin aynadaki adresleri (scripts/front-ayna.py üretir). Ana adres "/" route.ts ile sunulur. */
const FRONT_YOLLAR = new Set<string>(FRONT_LISTE as string[]);

/** İyimser kontrol: oturum çerezi yoksa girişe yönlendir. Asıl yetki kontrolü sunucu tarafında. */
const PUBLIC = [/^\/auth\//, /^\/api\/auth\//, /^\/login/, /^\/forgot-password/, /^\/reset-password/, /^\/r\//, /^\/o\//, /^\/verify/, /^\/scan\//, /^\/ical\//, /^\/api\/takvim\/ical\//, /^\/api\/public\//, /^\/t\//, /^\/manifest\.json$/, /^\/offline-report$/];

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  // Orijinal: Hızlı Etiket'te tur yalnız reports | qr_code; başka değer → çıplak 400 sayfası (oturumdan bağımsız)
  if (pathname === "/admin/reports/quick-label" && !["reports", "qr_code"].includes(req.nextUrl.searchParams.get("tur") ?? "")) {
    return new NextResponse(HATA_400_HTML, { status: 400, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache, private" } });
  }
  // Ön yüz (tanıtım sitesi): oturum gerekmez
  if (pathname === "/") return NextResponse.next();
  const fy = pathname.replace(/\/+$/, "");
  // Doğrulama canlandırmasının sonuç sayfası: /dogrula/{kod} (src/lib/front/dogrula.ts)
  if (FRONT_YOLLAR.has(fy) || /^\/dogrula\/[^/]+$/.test(fy)) {
    const url = req.nextUrl.clone();
    url.pathname = "/front-sayfa" + fy;
    return NextResponse.rewrite(url);
  }
  if (PUBLIC.some((r) => r.test(pathname))) return NextResponse.next();
  if (!req.cookies.get("sid")) {
    // Orijinal: /auth/login?reset=1&error=NO_TOKEN&redirect_url=<tam adres>
    const url = new URL("/auth/login", req.url);
    url.searchParams.set("reset", "1");
    url.searchParams.set("error", "NO_TOKEN");
    if (pathname !== "/") url.searchParams.set("redirect_url", req.nextUrl.href);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|css|js|woff2?)$).*)"],
};
