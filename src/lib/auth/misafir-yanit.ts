import "server-only";
import { randomBytes } from "node:crypto";

/** Başka siteden gelen POST'ları reddet (Origin varsa ana makine aynı olmalı). */
export function ayniKaynak(req: Request) {
  const o = req.headers.get("origin");
  if (!o) return true;
  try { return new URL(o).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host")); } catch { return false; }
}
export const csrfDegeri = () => randomBytes(30).toString("base64url").slice(0, 40);
export const OTURUM_YOK = { success: false, message: "Oturum bulunamadı. Lütfen giriş yapın.", error_code: "NO_TOKEN", reset: true };
export const KAYNAK_HATASI = Response.json({ success: false, message: "Sayfa süresi doldu. Lütfen sayfayı yenileyin." }, { status: 419 });
export async function govde(req: Request) { try { return await req.json(); } catch { return {}; } }
