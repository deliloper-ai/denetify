import "server-only";
import { and, count, eq, isNull, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { hashPassword, validatePassword } from "@/lib/auth/password";

/** E-posta kiracı içinde benzersiz mi? */
export async function emailTaken(tenantId: number, email: string, exceptUserId?: number) {
  const [r] = await db.select({ userId: schema.userEmails.userId }).from(schema.userEmails)
    .innerJoin(schema.users, eq(schema.users.id, schema.userEmails.userId))
    .where(and(eq(schema.userEmails.tenantId, tenantId), eq(schema.userEmails.email, email.toLowerCase()), isNull(schema.users.deletedAt),
      exceptUserId ? ne(schema.userEmails.userId, exceptUserId) : undefined));
  return !!r;
}

/** Birincil e-postayı ayarla (varsa günceller) */
export async function setPrimaryEmail(tenantId: number, userId: number, email: string) {
  const e = email.toLowerCase();
  const [cur] = await db.select().from(schema.userEmails).where(and(eq(schema.userEmails.userId, userId), eq(schema.userEmails.isPrimary, true)));
  if (cur) {
    if (cur.email !== e) await db.update(schema.userEmails).set({ email: e, verifiedAt: null }).where(eq(schema.userEmails.id, cur.id));
  } else {
    await db.insert(schema.userEmails).values({ tenantId, userId, email: e, isPrimary: true, type: "main" });
  }
}

/** Şifre doğrula + hashle; boşsa null döner (şifre değişmez) */
export async function preparePassword(pw: string | null | undefined): Promise<{ hash?: string; error?: string } | null> {
  if (!pw) return null;
  const err = validatePassword(pw);
  if (err) return { error: err };
  return { hash: await hashPassword(pw) };
}

/** Aktif personel sayısı paket limitini aşıyor mu? */
export async function staffLimitReached(tenantId: number, limit: number) {
  const [{ n }] = await db.select({ n: count() }).from(schema.users)
    .where(and(eq(schema.users.tenantId, tenantId), eq(schema.users.kind, "staff"), eq(schema.users.isActive, true), isNull(schema.users.deletedAt)));
  return n >= limit;
}
