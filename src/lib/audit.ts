import "server-only";
import { db, schema } from "@/db";
import { requestMeta } from "@/lib/auth/session";

type AuditInput = {
  tenantId: number;
  entityType: string;
  entityId: number;
  action: string;
  actorUserId?: number | null;
  actorType?: "user" | "customer" | "system";
  actorLabel?: string | null;
  before?: unknown;
  after?: unknown;
  meta?: Record<string, unknown>;
};

/** Her önemli olay için denetim izi (IP + tarayıcı ile) */
export async function audit(input: AuditInput) {
  const { ip, userAgent } = await requestMeta().catch(() => ({ ip: null, userAgent: null }));
  await db.insert(schema.auditLogs).values({
    tenantId: input.tenantId,
    entityType: input.entityType,
    entityId: input.entityId,
    action: input.action,
    actorUserId: input.actorUserId ?? null,
    actorType: input.actorType ?? "user",
    actorLabel: input.actorLabel ?? null,
    before: input.before ?? null,
    after: input.after ?? null,
    meta: input.meta ?? null,
    ip,
    userAgent,
  });
  // Orijinal kullanıcı işlem geçmişi ayrı tabloda tutulur
  const { mirrorUserAudit } = await import("@/lib/user-audit");
  await mirrorUserAudit(input, ip, userAgent).catch(() => {});
}

/** Önce/sonra farkı: yalnız değişen alanlar */
export function diff<T extends Record<string, unknown>>(before: T, after: Partial<T>) {
  const b: Record<string, unknown> = {};
  const a: Record<string, unknown> = {};
  for (const k of Object.keys(after)) {
    const x = before[k], y = after[k];
    if (JSON.stringify(x) !== JSON.stringify(y)) { b[k] = x; a[k] = y; }
  }
  return { before: b, after: a, changed: Object.keys(a) };
}

/** Müşteri etkileşimi: aynı IP'den aynı olay son `minutes` dakikada kaydedildiyse tekrar yazmaz */
export async function auditOnce(input: AuditInput, minutes = 10) {
  const { ip } = await requestMeta().catch(() => ({ ip: null }));
  const { and, eq, gt } = await import("drizzle-orm");
  const since = new Date(Date.now() - minutes * 60000);
  const [dupe] = await db.select({ id: schema.auditLogs.id }).from(schema.auditLogs).where(and(
    eq(schema.auditLogs.tenantId, input.tenantId), eq(schema.auditLogs.entityType, input.entityType), eq(schema.auditLogs.entityId, input.entityId),
    eq(schema.auditLogs.action, input.action), gt(schema.auditLogs.createdAt, since), ip ? eq(schema.auditLogs.ip, ip) : undefined,
  )).limit(1);
  if (!dupe) await audit(input);
}
