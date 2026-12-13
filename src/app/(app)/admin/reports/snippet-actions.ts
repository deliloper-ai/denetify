"use server";

import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth/session";

/** Editördeki "Hazır" menüsü: kullanıcının kayıtlı hazır metinleri (orijinal /api/rapor-hazir-metinler) */
export async function listSnippets() {
  const user = await requireUser();
  const rows = await db.select({ id: schema.reportSnippets.id, metin: schema.reportSnippets.text }).from(schema.reportSnippets)
    .where(and(eq(schema.reportSnippets.tenantId, user.tenantId), eq(schema.reportSnippets.userId, user.id))).orderBy(desc(schema.reportSnippets.id));
  return rows;
}

export async function saveSnippet(metin: string) {
  const user = await requireUser();
  const t = metin.trim().slice(0, 5000);
  if (!t) return { error: "Önce kaydedilecek metni seçin." };
  const [dup] = await db.select({ id: schema.reportSnippets.id }).from(schema.reportSnippets)
    .where(and(eq(schema.reportSnippets.tenantId, user.tenantId), eq(schema.reportSnippets.userId, user.id), eq(schema.reportSnippets.text, t)));
  if (dup) return { ok: true, message: "Bu metin zaten kayıtlı." };
  await db.insert(schema.reportSnippets).values({ tenantId: user.tenantId, userId: user.id, text: t });
  return { ok: true, message: "Kaydedildi." };
}

export async function deleteSnippet(id: number) {
  const user = await requireUser();
  const r = await db.delete(schema.reportSnippets)
    .where(and(eq(schema.reportSnippets.id, id), eq(schema.reportSnippets.tenantId, user.tenantId), eq(schema.reportSnippets.userId, user.id))).returning({ id: schema.reportSnippets.id });
  return r.length ? { ok: true } : { error: "Silinemedi." };
}
