import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { getTenant } from "@/lib/tenant";
import { audit } from "@/lib/audit";
import { verifyPassword } from "@/lib/auth/password";
import { createSession, geciciOturumAc, geciciOturumBul, geciciOturumSil, geciciOturumTamamla } from "@/lib/auth/session";
import { kodDogrula, otpauthAdresi, yeniGizli } from "@/lib/auth/totp";
import { ayar } from "@/lib/system-settings";
import { qrSvg } from "@/lib/qr-svg";

/* Orijinal POST /auth/login ve /api/auth/2fa/* uçlarının yanıt biçimleri (giriş sayfasının Alpine betiği bunları okur). */
type Yanit = { status: number; json: Record<string, unknown> };
const Y = (status: number, json: Record<string, unknown>): Yanit => ({ status, json });
const EPOSTA = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HATALI_DENEME_SINIRI = 5;
const hataliDeneme = new Map<string, number>();

export async function girisYap(b: { email?: unknown; password?: unknown }): Promise<Yanit> {
  const email = String(b?.email ?? "").trim().toLowerCase(), password = String(b?.password ?? "");
  const errors: Record<string, string[]> = {};
  if (!email) errors.email = ["E-posta alanı zorunludur."];
  else if (!EPOSTA.test(email)) errors.email = ["E-posta geçerli bir e-posta adresi olmalıdır."];
  if (!password) errors.password = ["Şifre alanı zorunludur."];
  if (Object.keys(errors).length) return Y(422, { success: false, message: Object.values(errors)[0][0], errors });

  const tenant = await getTenant();
  if (!tenant) return Y(404, { success: false, message: "Kuruluş bulunamadı." });
  if (tenant.status === "suspended" || tenant.status === "cancelled") return Y(403, { success: false, message: "Bu kuruluşun aboneliği askıda." });

  const [row] = await db.select({ user: schema.users }).from(schema.userEmails)
    .innerJoin(schema.users, eq(schema.users.id, schema.userEmails.userId))
    .where(and(eq(schema.userEmails.tenantId, tenant.id), eq(schema.userEmails.email, email), isNull(schema.users.deletedAt))).limit(1);
  const fail = Y(401, { success: false, message: "E-posta veya şifre hatalı." });
  if (!row?.user.passwordHash) return fail;
  if (!(await verifyPassword(password, row.user.passwordHash))) {
    await audit({ tenantId: tenant.id, entityType: "user", entityId: row.user.id, action: "login_failed", actorType: "system" });
    return fail;
  }
  const u = row.user;
  if (!u.isActive || (u.kind === "company" && !u.panelAccess)) return Y(403, { success: false, message: "Hesabınız pasif. Yöneticinizle görüşün." });

  if (u.totpEnabled && u.totpSecret) return Y(200, { success: true, status: "2fa_required", temp_token: await geciciOturumAc(u.id, tenant.id), message: "İki adımlı doğrulama gerekli." });
  const zorunlu = (await ayar(tenant.id, u.kind === "company" ? "security_2fa_required_company" : "security_2fa_required_staff")) === "1";
  if (zorunlu) return Y(200, { success: true, status: "2fa_setup_required", temp_token: await geciciOturumAc(u.id, tenant.id), message: "İki adımlı doğrulama kurulumu gerekli." });

  await createSession(u.id, tenant.id, { twoFactorPassed: true });
  await db.update(schema.users).set({ lastLoginAt: new Date() }).where(eq(schema.users.id, u.id));
  await audit({ tenantId: tenant.id, entityType: "user", entityId: u.id, action: "login", actorUserId: u.id });
  return Y(200, { success: true, status: "success", message: "Giriş başarılı" });
}

const GECERSIZ = Y(401, { success: false, status: "expired", message: "Oturum süresi doldu. Lütfen tekrar giriş yapın." });

async function kodSonucu(token: string, tenantId: number, userId: number, dogru: boolean): Promise<Yanit | null> {
  if (dogru) { hataliDeneme.delete(token); return null; }
  const n = (hataliDeneme.get(token) ?? 0) + 1;
  hataliDeneme.set(token, n);
  await audit({ tenantId, entityType: "user", entityId: userId, action: "2fa_failed", actorType: "system" });
  if (n >= HATALI_DENEME_SINIRI) {
    hataliDeneme.delete(token); await geciciOturumSil(token);
    return Y(429, { success: false, status: "rate_limited", message: "Çok fazla hatalı deneme. Tekrar giriş yapın." });
  }
  return Y(422, { success: false, message: "Geçersiz doğrulama kodu. Lütfen tekrar deneyin." });
}

async function tamamla(token: string, tenantId: number, userId: number) {
  await geciciOturumTamamla(token);
  await db.update(schema.users).set({ lastLoginAt: new Date() }).where(eq(schema.users.id, userId));
  await audit({ tenantId, entityType: "user", entityId: userId, action: "login", actorUserId: userId });
}

/** POST /api/auth/2fa/challenge */
export async function ikiAdimDogrula(b: { temp_token?: unknown; code?: unknown }): Promise<Yanit> {
  const token = String(b?.temp_token ?? ""), o = await geciciOturumBul(token);
  if (!o || !o.user.totpEnabled || !o.user.totpSecret) return GECERSIZ;
  const kod = String(b?.code ?? "").replace(/\D/g, "");
  const hata = await kodSonucu(token, o.tenantId, o.user.id, kod.length === 6 && kodDogrula(o.user.totpSecret, kod));
  if (hata) return hata;
  await tamamla(token, o.tenantId, o.user.id);
  return Y(200, { success: true, message: "Giriş başarılı" });
}

/** POST /api/auth/2fa/setup — zorunlu kurulum: yeni gizli anahtar + QR */
export async function ikiAdimKurulum(b: { temp_token?: unknown }): Promise<Yanit> {
  const o = await geciciOturumBul(String(b?.temp_token ?? ""));
  if (!o || o.user.totpEnabled) return GECERSIZ;
  const gizli = yeniGizli();
  await db.update(schema.users).set({ totpSecret: gizli }).where(eq(schema.users.id, o.user.id));
  const [e] = await db.select({ email: schema.userEmails.email }).from(schema.userEmails)
    .where(and(eq(schema.userEmails.userId, o.user.id), eq(schema.userEmails.isPrimary, true))).limit(1);
  return Y(200, { success: true, data: { qr_svg: qrSvg(otpauthAdresi(e?.email || o.user.name, "Denetify", gizli)), manual_key: gizli.replace(/(.{4})/g, "$1 ").trim() } });
}

/** POST /api/auth/2fa/setup/verify — kurulumu onayla ve giriş yap */
export async function ikiAdimKurulumDogrula(b: { temp_token?: unknown; code?: unknown }): Promise<Yanit> {
  const token = String(b?.temp_token ?? ""), o = await geciciOturumBul(token);
  if (!o || o.user.totpEnabled || !o.user.totpSecret) return GECERSIZ;
  const kod = String(b?.code ?? "").replace(/\D/g, "");
  const hata = await kodSonucu(token, o.tenantId, o.user.id, kod.length === 6 && kodDogrula(o.user.totpSecret, kod));
  if (hata) return hata;
  await db.update(schema.users).set({ totpEnabled: true }).where(eq(schema.users.id, o.user.id));
  await audit({ tenantId: o.tenantId, entityType: "user", entityId: o.user.id, action: "2fa_enabled", actorUserId: o.user.id });
  await tamamla(token, o.tenantId, o.user.id);
  return Y(200, { success: true, message: "İki adımlı doğrulama etkinleştirildi." });
}
