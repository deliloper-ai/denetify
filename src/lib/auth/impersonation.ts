import "server-only";
import { cookies } from "next/headers";
import { createSession, destroySession } from "./session";

const ADMIN_COOKIE = "sid_admin";
/** Orijinal portal oturumu: 60 dk, her etkileşimde (ping) yeniden 60 dk */
export const PORTAL_SURE_MS = 60 * 60_000;

/** Yöneticinin oturumunu saklayıp hedef kullanıcı adına yeni oturum açar */
export async function startImpersonation(adminId: number, targetId: number, tenantId: number) {
  const c = await cookies();
  const adminToken = c.get("sid")?.value;
  if (!adminToken) return;
  c.set(ADMIN_COOKIE, adminToken, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 8 });
  await createSession(targetId, tenantId, { twoFactorPassed: true, impersonatorId: adminId, ttlMs: PORTAL_SURE_MS });
}

/** Taklit oturumunu kapatıp yöneticinin oturumuna döner */
export async function stopImpersonation() {
  const c = await cookies();
  const adminToken = c.get(ADMIN_COOKIE)?.value;
  await destroySession();
  if (adminToken) {
    c.set("sid", adminToken, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 });
    c.delete(ADMIN_COOKIE);
  }
}
