import "server-only";
import { cookies, headers } from "next/headers";
import { createHash, timingSafeEqual } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { getTenant } from "@/lib/tenant";
import { audit } from "@/lib/audit";
import { sendMail, appUrl } from "@/lib/mail";
import { hashPassword, validatePassword } from "@/lib/auth/password";
import { csrfDegeri } from "@/lib/auth/misafir-yanit";
import { CAPTCHA_CEREZ, captchaDogru, imzala } from "@/lib/misafir/captcha";
import { SIFIRLA_HTML, UNUTTUM_HTML } from "@/lib/misafir/sifre-sablon";

/* Şifremi Unuttum / Şifre Sıfırla (orijinal Blade sayfaları, klasik form gönderimi).
   Sıfırlama bağlantısı imzalı ve süreli; şifre değişince (özet farklılaşır) geçersiz olur — tek kullanımlık. */

type Hatalar = Partial<Record<"email" | "password" | "captcha", string>>;
const EPOSTA = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SURE = 60 * 60_000;
const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const HATA_P = (m: string) => `<p class="mt-1.5 text-xs text-red-600 dark:text-red-400" role="alert">${esc(m)}</p>`;
const NORMAL = "border-gray-300 focus:ring-blue-200 focus:border-blue-500", HATALI = "border-red-500 focus:ring-red-200 focus:border-red-500";

/** Alanı hatalı göster: aria-invalid + kırmızı kenar + alanın altına ileti */
function alanHatasi(html: string, id: string, mesaj: string) {
  const i = html.indexOf(`id="${id}"`);
  if (i < 0) return html;
  const bas = html.lastIndexOf("<input", i), son = html.indexOf(">", i) + 1;
  const etiket = html.slice(bas, son).replace('aria-invalid="false"', 'aria-invalid="true"').replace(NORMAL, HATALI);
  html = html.slice(0, bas) + etiket + html.slice(son);
  const k = html.indexOf("</div>", bas + etiket.length);
  return id === "email" ? html.slice(0, k) + HATA_P(mesaj) + html.slice(k) : html.slice(0, k + 6) + HATA_P(mesaj) + html.slice(k + 6);
}

export function sayfa(tur: "unuttum" | "sifirla", o: { email?: string; token?: string; hatalar?: Hatalar; durum?: string }) {
  let h = (tur === "unuttum" ? UNUTTUM_HTML : SIFIRLA_HTML)
    .replaceAll("{{CSRF}}", csrfDegeri()).replace("{{CAPTCHA_TS}}", String(Math.floor(Date.now() / 1000)))
    .replace("{{EMAIL}}", esc(o.email ?? "")).replace("{{TOKEN}}", esc(o.token ?? ""))
    .replace("{{DURUM}}", o.durum ? `<div class="mb-5 border rounded-lg p-4 text-sm bg-green-50 border-green-200 text-green-800 dark:bg-green-900/30 dark:border-green-800 dark:text-green-200" role="status">${esc(o.durum)}</div>` : "");
  for (const [k, m] of Object.entries(o.hatalar ?? {})) if (m) h = alanHatasi(h, k, m);
  return new Response(h, { headers: { "Content-Type": "text/html; charset=UTF-8", "Cache-Control": "no-cache, private" } });
}

const ozet = (hash: string | null) => createHash("sha256").update(hash ?? "").digest("base64url").slice(0, 16);
function jetonUret(userId: number, tenantId: number, hash: string | null) {
  const govde = `${userId}.${tenantId}.${Date.now() + SURE}`;
  return `${Buffer.from(govde).toString("base64url")}.${imzala(`sifre:${govde}:${ozet(hash)}`)}`;
}
async function jetonCoz(token: string) {
  const [g, imza] = token.split(".");
  if (!g || !imza) return null;
  const [uid, tid, bitis] = Buffer.from(g, "base64url").toString().split(".").map(Number);
  if (!uid || !tid || !bitis || bitis < Date.now()) return null;
  const [u] = await db.select().from(schema.users).where(and(eq(schema.users.id, uid), eq(schema.users.tenantId, tid), isNull(schema.users.deletedAt)));
  if (!u) return null;
  const a = Buffer.from(imza), b = Buffer.from(imzala(`sifre:${uid}.${tid}.${bitis}:${ozet(u.passwordHash)}`));
  return a.length === b.length && timingSafeEqual(a, b) ? u : null;
}

async function ortakDenetim(f: FormData, h: Hatalar) {
  const email = String(f.get("email") ?? "").trim().toLowerCase(), kod = String(f.get("captcha") ?? "");
  if (!email) h.email = "E-posta alanı zorunludur.";
  else if (!EPOSTA.test(email)) h.email = "E-posta geçerli bir e-posta adresi olmalıdır.";
  if (!kod.trim()) h.captcha = "Güvenlik kodu alanı zorunludur.";
  else if (!captchaDogru((await cookies()).get(CAPTCHA_CEREZ)?.value, kod)) h.captcha = "Güvenlik kodu hatalı.";
  (await cookies()).delete(CAPTCHA_CEREZ); // her deneme yeni kod ister
  return email;
}

/** POST /auth/forgot-password */
export async function unuttumGonder(f: FormData) {
  const h: Hatalar = {}, email = await ortakDenetim(f, h);
  if (Object.keys(h).length) return sayfa("unuttum", { email, hatalar: h });
  const tenant = await getTenant();
  if (tenant) {
    const [row] = await db.select({ user: schema.users }).from(schema.userEmails)
      .innerJoin(schema.users, eq(schema.users.id, schema.userEmails.userId))
      .where(and(eq(schema.userEmails.tenantId, tenant.id), eq(schema.userEmails.email, email), isNull(schema.users.deletedAt))).limit(1);
    if (row && row.user.isActive) {
      const url = `${appUrl((await headers()).get("host"))}/auth/reset-password/${jetonUret(row.user.id, tenant.id, row.user.passwordHash)}?email=${encodeURIComponent(email)}`;
      await sendMail({ to: [email], subject: "Şifre Sıfırlama | Denetify", html:
        `<p>Merhaba ${esc(row.user.name)},</p><p>Hesabınız için şifre sıfırlama isteği aldık. Yeni şifrenizi belirlemek için aşağıdaki bağlantıyı kullanın:</p><p><a href="${esc(url)}">Şifremi Sıfırla</a></p><p>Bu bağlantı 60 dakika geçerlidir. Bu isteği siz yapmadıysanız bu e-postayı dikkate almayın.</p>` });
      await audit({ tenantId: tenant.id, entityType: "user", entityId: row.user.id, action: "password_reset_requested", actorType: "system" });
    }
  }
  return sayfa("unuttum", { durum: "Hesabınız kayıtlıysa şifre sıfırlama bağlantısı e-posta adresinize gönderildi." });
}

/** POST /auth/reset-password */
export async function sifirlaGonder(f: FormData) {
  const h: Hatalar = {}, email = await ortakDenetim(f, h), token = String(f.get("token") ?? "");
  const pw = String(f.get("password") ?? ""), pw2 = String(f.get("password_confirmation") ?? "");
  if (!pw) h.password = "Şifre alanı zorunludur.";
  else h.password = validatePassword(pw) ?? (pw !== pw2 ? "Şifre tekrarı eşleşmiyor." : undefined);
  if (!h.password) delete h.password;
  const u = await jetonCoz(token);
  let eslesti = false;
  if (u && !h.email) {
    const [e] = await db.select({ id: schema.userEmails.id }).from(schema.userEmails).where(and(eq(schema.userEmails.userId, u.id), eq(schema.userEmails.email, email)));
    eslesti = !!e;
  }
  if (!h.email && (!u || !eslesti)) h.email = "Bu şifre sıfırlama bağlantısı geçersiz ya da süresi dolmuş.";
  if (Object.keys(h).length || !u) return sayfa("sifirla", { email, token, hatalar: h });
  await db.update(schema.users).set({ passwordHash: await hashPassword(pw) }).where(eq(schema.users.id, u.id));
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, u.id));
  await audit({ tenantId: u.tenantId, entityType: "user", entityId: u.id, action: "password_reset", actorUserId: u.id });
  return new Response(null, { status: 303, headers: { Location: "/auth/login" } });
}
