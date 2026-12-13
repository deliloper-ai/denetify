import "server-only";
import QRCode from "qrcode";
import { and, eq, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";
import { hashPassword, validatePassword, verifyPassword } from "@/lib/auth/password";
import { buOturumIkiAdimGecti, destroyOtherSessions } from "@/lib/auth/session";
import { kodDogrula, otpauthAdresi, yeniGizli } from "@/lib/auth/totp";
import { ayar } from "@/lib/system-settings";

/* Orijinal /api/profile/* uçlarının karşılığı. Başarılı yanıtlarda mesaj verilmeyen yerlerde
   istemci, orijinal sayfadaki varsayılan metni gösterir. */
type K = { id: number; tenantId: number };
type Sonuc = { durum: number; govde: Record<string, unknown> };
const ok = (govde: Record<string, unknown> = {}): Sonuc => ({ durum: 200, govde: { success: true, ...govde } });
const hata = (durum: number, message: string, errors?: Record<string, string[]>): Sonuc => ({ durum, govde: { success: false, message, ...(errors ? { errors } : {}) } });

/** Carbon diffForHumans (tr): "37 saniye önce" */
function once(t: Date) {
  const s = Math.max(1, Math.round((new Date().getTime() - t.getTime()) / 1000));
  const b: [number, string][] = [[31536000, "yıl"], [2592000, "ay"], [604800, "hafta"], [86400, "gün"], [3600, "saat"], [60, "dakika"], [1, "saniye"]];
  for (const [n, ad] of b) if (s >= n) return `${Math.floor(s / n)} ${ad} önce`;
  return "1 saniye önce";
}

async function kullanici(k: K) {
  const [u] = await db.select().from(schema.users).where(and(eq(schema.users.id, k.id), eq(schema.users.tenantId, k.tenantId))).limit(1);
  return u;
}

export async function profilVerisi(k: K) {
  const u = await kullanici(k);
  const [[email], [rol], bolumler, zorunlu] = await Promise.all([
    db.select({ e: schema.userEmails.email }).from(schema.userEmails).where(and(eq(schema.userEmails.userId, u.id), eq(schema.userEmails.isPrimary, true))).limit(1),
    u.roleId ? db.select({ ad: schema.roles.name }).from(schema.roles).where(eq(schema.roles.id, u.roleId)) : Promise.resolve([]),
    db.select({ ad: schema.departments.name }).from(schema.userDepartments).innerJoin(schema.departments, eq(schema.departments.id, schema.userDepartments.departmentId)).where(eq(schema.userDepartments.userId, u.id)).orderBy(schema.departments.id),
    ayar(k.tenantId, u.kind === "company" ? "security_2fa_required_company" : "security_2fa_required_staff"),
  ]);
  return {
    ad: u.name, eposta: email?.e ?? "", telefon: u.phone ?? "", unvan: u.title ?? "", rol: rol?.ad ?? null, tur: u.kind,
    bolumler: bolumler.map((b) => b.ad), sonGiris: u.lastLoginAt ? once(u.lastLoginAt) : "Hiç",
    ikiAdim: u.totpEnabled, ikiAdimKapatabilir: !(zorunlu === "1" || zorunlu === "true"), imza: !!u.signaturePath,
  };
}

export async function profilGuncelle(k: K, g: { name?: string; email?: string; phone?: string; job_title?: string; current_password?: string }): Promise<Sonuc> {
  const errors: Record<string, string[]> = {};
  const ad = String(g.name ?? "").trim(), eposta = String(g.email ?? "").trim().toLowerCase();
  const telefon = String(g.phone ?? "").trim(), unvan = String(g.job_title ?? "").trim();
  if (!ad) errors.name = ["Ad Soyad alanı zorunludur."]; else if (ad.length > 255) errors.name = ["Ad Soyad en fazla 255 karakter olabilir."];
  if (!eposta) errors.email = ["E-posta alanı zorunludur."]; else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(eposta)) errors.email = ["Geçerli bir e-posta adresi girin."];
  if (telefon.length > 20) errors.phone = ["Telefon en fazla 20 karakter olabilir."];
  if (unvan.length > 255) errors.job_title = ["Ünvan en fazla 255 karakter olabilir."];
  const u = await kullanici(k);
  const [mevcut] = await db.select().from(schema.userEmails).where(and(eq(schema.userEmails.userId, u.id), eq(schema.userEmails.isPrimary, true))).limit(1);
  const degisti = !!eposta && eposta !== (mevcut?.email ?? "").toLowerCase();
  if (degisti && !errors.email) {
    const [baska] = await db.select({ id: schema.userEmails.id }).from(schema.userEmails).where(and(eq(schema.userEmails.tenantId, k.tenantId), eq(schema.userEmails.email, eposta), ne(schema.userEmails.userId, u.id))).limit(1);
    if (baska) errors.email = ["Bu e-posta adresi zaten kullanılıyor."];
    if (!g.current_password) errors.current_password = ["E-posta adresini değiştirmek için mevcut parolanızı girin."];
    else if (!u.passwordHash || !(await verifyPassword(g.current_password, u.passwordHash))) errors.current_password = ["Mevcut parola hatalı."];
  }
  if (Object.keys(errors).length) return hata(422, Object.values(errors)[0][0], errors);
  await db.update(schema.users).set({ name: ad, phone: telefon || null, title: unvan || null, updatedAt: new Date() }).where(eq(schema.users.id, u.id));
  if (degisti) {
    if (mevcut) await db.update(schema.userEmails).set({ email: eposta, verifiedAt: null }).where(eq(schema.userEmails.id, mevcut.id));
    else await db.insert(schema.userEmails).values({ tenantId: k.tenantId, userId: u.id, email: eposta, isPrimary: true });
  }
  await audit({ tenantId: k.tenantId, entityType: "user", entityId: u.id, action: "profile_updated", actorUserId: u.id });
  return ok({ message: "Profil bilgileriniz güncellendi.", data: { user: { id: u.id, name: ad, email: eposta, phone: telefon || null, job_title: unvan } } });
}

export async function sifreGuncelle(k: K, g: { current_password?: string; new_password?: string; new_password_confirmation?: string; diger_oturumlari_kapat?: boolean }): Promise<Sonuc> {
  const u = await kullanici(k);
  if (!g.current_password || !u.passwordHash || !(await verifyPassword(g.current_password, u.passwordHash))) return hata(422, "Mevcut şifre yanlış");
  const yeni = String(g.new_password ?? "");
  if (yeni !== String(g.new_password_confirmation ?? "")) return hata(422, "Yeni şifreler eşleşmiyor", { new_password_confirmation: ["Yeni şifreler eşleşmiyor"] });
  const v = validatePassword(yeni);
  if (v) return hata(422, v, { new_password: [v] });
  if (await verifyPassword(yeni, u.passwordHash)) return hata(422, "Yeni şifre mevcut şifrenizle aynı olamaz.", { new_password: ["Yeni şifre mevcut şifrenizle aynı olamaz."] });
  await db.update(schema.users).set({ passwordHash: await hashPassword(yeni), updatedAt: new Date() }).where(eq(schema.users.id, u.id));
  if (g.diger_oturumlari_kapat !== false) await destroyOtherSessions(u.id);
  await audit({ tenantId: k.tenantId, entityType: "user", entityId: u.id, action: "password_changed", actorUserId: u.id });
  return ok();
}

export async function ikiAdimKur(k: K, eposta: string): Promise<Sonuc> {
  const u = await kullanici(k);
  if (u.totpEnabled) return hata(422, "İki adımlı doğrulama zaten açık.");
  const gizli = yeniGizli();
  await db.update(schema.users).set({ totpSecret: gizli }).where(eq(schema.users.id, u.id));
  const url = otpauthAdresi(eposta || u.name, "Denetify", gizli);
  const svg = await QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M" });
  return ok({ data: { otpauth_url: url, qr_svg: svg } });
}

export async function ikiAdimDogrula(k: K, kod: string): Promise<Sonuc> {
  const u = await kullanici(k);
  if (!u.totpSecret) return hata(422, "Önce 2FA kurulumunu başlatın");
  if (!kodDogrula(u.totpSecret, String(kod ?? ""))) return hata(422, "Doğrulama kodu geçersiz.", { code: ["Doğrulama kodu geçersiz."] });
  await buOturumIkiAdimGecti();
  await db.update(schema.users).set({ totpEnabled: true }).where(eq(schema.users.id, u.id));
  await audit({ tenantId: k.tenantId, entityType: "user", entityId: u.id, action: "2fa_enabled", actorUserId: u.id });
  return ok();
}

export async function ikiAdimKapat(k: K, g: { current_password?: string; code?: string }): Promise<Sonuc> {
  const u = await kullanici(k);
  const zorunlu = await ayar(k.tenantId, u.kind === "company" ? "security_2fa_required_company" : "security_2fa_required_staff");
  if (zorunlu === "1" || zorunlu === "true") return hata(403, "Güvenlik ayarları gereği iki adımlı doğrulama zorunlu; kendiniz kaldıramazsınız.");
  if (!u.totpEnabled || !u.totpSecret) return hata(422, "İki adımlı doğrulama zaten kapalı.");
  if (!g.current_password || !u.passwordHash || !(await verifyPassword(g.current_password, u.passwordHash))) return hata(422, "Mevcut şifre hatalı.", { current_password: ["Mevcut şifre hatalı."] });
  if (!kodDogrula(u.totpSecret, String(g.code ?? ""))) return hata(422, "Doğrulama kodu geçersiz.", { code: ["Doğrulama kodu geçersiz."] });
  await db.update(schema.users).set({ totpEnabled: false, totpSecret: null }).where(eq(schema.users.id, u.id));
  await audit({ tenantId: k.tenantId, entityType: "user", entityId: u.id, action: "2fa_disabled", actorUserId: u.id });
  return ok();
}
