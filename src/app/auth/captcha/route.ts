import { CAPTCHA_CEREZ, captchaCerezi, captchaKodu, captchaPng } from "@/lib/misafir/captcha";

/** Orijinal GET /auth/captcha?_=zaman → 168×42 PNG; cevap imzalı çerezde */
export async function GET() {
  const kod = captchaKodu();
  return new Response(new Uint8Array(captchaPng(kod)), { headers: {
    "Content-Type": "image/png", "Cache-Control": "max-age=0, must-revalidate, no-cache, no-store, private",
    "Set-Cookie": `${CAPTCHA_CEREZ}=${captchaCerezi(kod)}; Path=/auth; HttpOnly; SameSite=Lax; Max-Age=600${process.env.NODE_ENV === "production" ? "; Secure" : ""}`,
  } });
}
