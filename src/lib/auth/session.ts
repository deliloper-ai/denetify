import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { getTenant } from "@/lib/tenant";

const COOKIE = "sid";
const TTL_DAYS = 30;

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export async function requestMeta() {
  const h = await headers();
  return {
    ip: (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim() || null,
    userAgent: h.get("user-agent"),
  };
}

/** Üretimde çerez yalnız HTTPS ile gider; HTTP yayında (ör. geçici traefik.me adresi) COOKIE_SECURE=0 verilir. */
export const SECURE_COOKIE = process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "0";

export async function createSession(userId: number, tenantId: number, opts: { twoFactorPassed?: boolean; impersonatorId?: number; ttlMs?: number } = {}) {
  const token = randomBytes(32).toString("base64url");
  const { ip, userAgent } = await requestMeta();
  const expiresAt = new Date(Date.now() + (opts.ttlMs ?? TTL_DAYS * 86400_000));
  await db.insert(schema.sessions).values({
    id: hashToken(token), userId, tenantId, ip, userAgent, expiresAt,
    twoFactorPassed: opts.twoFactorPassed ?? false,
    impersonatorId: opts.impersonatorId,
  });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: SECURE_COOKIE,
    path: "/", expires: expiresAt,
  });
}

export async function destroySession() {
  const c = await cookies();
  const token = c.get(COOKIE)?.value;
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.id, hashToken(token)));
  c.delete(COOKIE);
}

export async function destroyOtherSessions(userId: number) {
  const token = (await cookies()).get(COOKIE)?.value;
  const all = await db.select({ id: schema.sessions.id }).from(schema.sessions).where(eq(schema.sessions.userId, userId));
  const keep = token ? hashToken(token) : "";
  for (const s of all) if (s.id !== keep) await db.delete(schema.sessions).where(eq(schema.sessions.id, s.id));
}

/** Rol izinleri + bireysel grant − bireysel revoke (süresi dolmamış) */
export async function loadPermissions(userId: number, roleId: number | null): Promise<Set<string>> {
  const set = new Set<string>();
  if (roleId) {
    const rp = await db.select({ k: schema.rolePermissions.permissionKey }).from(schema.rolePermissions)
      .innerJoin(schema.roles, eq(schema.roles.id, schema.rolePermissions.roleId))
      .where(and(eq(schema.rolePermissions.roleId, roleId), eq(schema.roles.isActive, true)));
    rp.forEach((r) => set.add(r.k));
  }
  const up = await db.select().from(schema.userPermissions).where(and(
    eq(schema.userPermissions.userId, userId),
    or(isNull(schema.userPermissions.expiresAt), gt(schema.userPermissions.expiresAt, new Date())),
  ));
  up.filter((u) => u.type === "grant").forEach((u) => set.add(u.permissionKey));
  up.filter((u) => u.type === "revoke").forEach((u) => set.delete(u.permissionKey));
  return set;
}

export type CurrentUser = Awaited<ReturnType<typeof loadCurrentUser>>;

async function loadCurrentUser() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const tenant = await getTenant();
  if (!tenant) return null;
  const [row] = await db.select({ session: schema.sessions, user: schema.users })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.id, hashToken(token)), eq(schema.sessions.tenantId, tenant.id)))
    .limit(1);
  if (!row || row.session.expiresAt < new Date()) return null;
  const u = row.user;
  if (!u.isActive || u.deletedAt || (u.kind === "company" && !u.panelAccess)) return null;
  if (u.totpEnabled && !row.session.twoFactorPassed) return null;
  const perms = await loadPermissions(u.id, u.roleId);
  const [email] = await db.select().from(schema.userEmails)
    .where(and(eq(schema.userEmails.userId, u.id), eq(schema.userEmails.isPrimary, true))).limit(1);
  return {
    id: u.id,
    tenantId: tenant.id,
    tenant,
    kind: u.kind,
    name: u.name,
    email: email?.email ?? null,
    roleId: u.roleId,
    companyId: u.companyId,
    avatarPath: u.avatarPath,
    preferences: u.preferences,
    impersonatorId: row.session.impersonatorId,
    oturumBitis: row.session.expiresAt,
    perms,
    can: (k: string) => perms.has(k),
  };
}

export const getCurrentUser = cache(loadCurrentUser);

export async function requireUser() {
  const u = await getCurrentUser();
  if (!u) redirect("/auth/login");
  return u;
}

/** İzin yoksa 403 sayfasına yönlendirir. Birden fazla anahtar verilirse herhangi biri yeter. */
export async function requirePerm(...keys: string[]) {
  const u = await requireUser();
  if (keys.length && !keys.some((k) => u.perms.has(k))) redirect("/403");
  return u;
}

/** Şifre doğru, iki adımlı doğrulama bekleyen oturum (/login/2fa) */
export async function bekleyenIkiAdim() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db.select({ session: schema.sessions, user: schema.users }).from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(eq(schema.sessions.id, hashToken(token))).limit(1);
  if (!row || row.session.expiresAt < new Date() || row.session.twoFactorPassed || !row.user.totpEnabled || !row.user.totpSecret) return null;
  return { oturumId: row.session.id, userId: row.user.id, tenantId: row.session.tenantId, gizli: row.user.totpSecret };
}
export async function ikiAdimGecildi(oturumId: string) {
  await db.update(schema.sessions).set({ twoFactorPassed: true }).where(eq(schema.sessions.id, oturumId));
}
/** Kullanıcı 2FA'yı bu oturumda açtığında oturumu düşürmemek için */
export async function buOturumIkiAdimGecti() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (token) await ikiAdimGecildi(hashToken(token));
}

/* ── Orijinal /auth/login akışı: 2FA bekleyen geçici oturum (temp_token) ──
   Çerez verilmez; kod doğrulanınca oturum 30 güne uzatılır ve çerez yazılır. */
export async function geciciOturumAc(userId: number, tenantId: number) {
  const token = randomBytes(32).toString("base64url");
  const { ip, userAgent } = await requestMeta();
  await db.insert(schema.sessions).values({ id: hashToken(token), userId, tenantId, ip, userAgent, expiresAt: new Date(Date.now() + 10 * 60_000), twoFactorPassed: false });
  return token;
}
export async function geciciOturumBul(token: string) {
  if (!token) return null;
  const [row] = await db.select({ session: schema.sessions, user: schema.users }).from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(eq(schema.sessions.id, hashToken(token))).limit(1);
  if (!row || row.session.expiresAt < new Date() || row.session.twoFactorPassed) return null;
  return { user: row.user, tenantId: row.session.tenantId };
}
export async function geciciOturumTamamla(token: string) {
  const expiresAt = new Date(Date.now() + TTL_DAYS * 86400_000);
  await db.update(schema.sessions).set({ twoFactorPassed: true, expiresAt }).where(eq(schema.sessions.id, hashToken(token)));
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: SECURE_COOKIE, path: "/", expires: expiresAt });
}
export async function geciciOturumSil(token: string) {
  await db.delete(schema.sessions).where(eq(schema.sessions.id, hashToken(token)));
}

/** Portal (taklit) oturumunu kaydırır: orijinal /api/portal-sessions/ping; süre dolmuşsa false */
export async function portalOturumuUzat(ms: number) {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return false;
  const r = await db.update(schema.sessions).set({ expiresAt: new Date(Date.now() + ms) })
    .where(and(eq(schema.sessions.id, hashToken(token)), gt(schema.sessions.expiresAt, new Date()))).returning({ i: schema.sessions.impersonatorId });
  return r.length > 0 && r[0].i != null;
}
