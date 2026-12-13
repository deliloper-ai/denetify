import "server-only";
import { and, count, desc, eq, or, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";

export type AuditScope = "all" | "actor" | "target";
export type UAItem = {
  id: number; created_at: string; action: string; direction: "actor" | "target";
  actor: { name: string } | null; target_type: string; target_id: number; before: unknown; after: unknown; ip: string | null;
};
export type UAPage = { scope: AuditScope; data: UAItem[]; pagination: { total: number; per_page: number; current_page: number; last_page: number } };

const VERB: Record<string, string> = { created: "create", updated: "update", deleted: "delete", restored: "restore", status_changed: "toggle_status" };
const ENTITY: Record<string, string> = { company_user: "user", user: "user", offer: "offer", work_order: "work_order", company: "company", role: "role", offer_template: "offer_template", device: "device", vehicle: "vehicle", permission: "permission" };
const OZEL: Record<string, string> = {
  "user.password_changed": "user.password.reset", "user.2fa_reset": "user.2fa.reset", "user.permissions_updated": "user.permissions.bulk_update",
  "user.impersonated": "impersonation_started", "offer.email_sent": "offer.send", "offer.status_changed": "offer.status.change",
  "offer.work_order_created": "work_order.create_from_offer", "company.contact_created": "company.user.assign", "role.permissions_updated": "role.permissions.sync",
  "user.departments_changed": "user.departments.change",
};

/** Bizim denetim kaydı (entity_type + action) → orijinal eylem kodu (actionMeta anahtarı) */
export function origAuditCode(entityType: string, action: string) {
  if (entityType === "setting") return `setting.${action}`;
  const e = ENTITY[entityType] ?? entityType;
  return OZEL[`${e}.${action}`] ?? `${e}.${VERB[action] ?? action}`;
}

/** Orijinal kullanıcı işlem geçmişine yazılan kodlar (userAuditTable actionMeta anahtarları) */
const KODLAR = new Set(("role.assign role.remove role.create role.update role.delete role.permissions.sync permission.create permission.update permission.delete user.permission.grant user.permission.revoke "
  + "user.permissions.bulk_update user.toggle_status user.role.change user.company.remove user.permission.remove_override user.delete user.create user.update user.password.reset user.company.assign "
  + "user.2fa.disable user.2fa.reset user.2fa.enroll_forced user.bulk.import user.departments.change department.members.removed user.wet_signature.update user.wet_signature.delete "
  + "offer.create offer.update offer.delete offer.send offer.status.change offer.parasut.queued work_order.create work_order.create_from_offer work_order.update work_order.delete "
  + "company.create company.update company.delete company.force_delete company.restore company.toggle_status company.user.assign company.user.remove role.duplicate role.permission.add role.permission.remove "
  + "offer_template.create offer_template.update offer_template.delete offer.regenerate_pdf offer_calendar.renew_started offer_calendar.status_change device.create device.update device.delete "
  + "vehicle.create vehicle.update vehicle.delete impersonation_started impersonation_stopped").split(" "));
const HEDEF_TIP: Record<string, string> = {
  user: "User", company_user: "User", offer: "Offer", work_order: "WorkOrder", company: "Company", role: "Role", setting: "Setting", permission: "Permission",
  offer_template: "OfferTemplate", device: "Device", vehicle: "Vehicle",
};

type AuditLike = { tenantId: number; entityType: string; entityId: number; action: string; actorUserId?: number | null; before?: unknown; after?: unknown; meta?: Record<string, unknown> };

/** audit() çağrısını orijinal kullanıcı işlem geçmişine yansıtır (yalnız orijinalin kaydettiği kodlar) */
export async function mirrorUserAudit(input: AuditLike, ip: string | null, userAgent: string | null) {
  const code = origAuditCode(input.entityType, input.action);
  if (!KODLAR.has(code) && !code.startsWith("setting.")) return;
  const after = (input.after && typeof input.after === "object" ? { ...(input.after as Record<string, unknown>) } : input.after ?? null) as Record<string, unknown> | null;
  // Gönderimle gelen otomatik "sent" durumu orijinalde ayrıca kaydedilmez (offer.send yeterli)
  if (code === "offer.status.change" && after?.status === "sent") return;
  // Tekliften iş emri: orijinalde yalnız work_order.create kaydı düşer (iş emri tarafındaki kayıt yeterli)
  if (code === "work_order.create_from_offer") return;
  let data: Record<string, unknown> | null = after;
  if (code.startsWith("offer.") || code.startsWith("work_order.")) {
    data = { ...(after ?? {}), ...(input.meta ?? {}) };
    if (code.startsWith("offer.") && !data.offer_number) {
      const [o] = await db.select({ no: schema.offers.no }).from(schema.offers).where(eq(schema.offers.id, input.entityId));
      if (o?.no) data.offer_number = o.no;
    }
    if (code.startsWith("work_order.") && !data.work_order_number) {
      const id = code === "work_order.create_from_offer" ? Number(input.meta?.workOrderId) || input.entityId : input.entityId;
      const [w] = await db.select({ no: schema.workOrders.no }).from(schema.workOrders).where(eq(schema.workOrders.id, id));
      if (w?.no) data.work_order_number = w.no;
    }
  }
  await db.insert(schema.userAuditLogs).values({
    tenantId: input.tenantId, action: code, actorUserId: input.actorUserId ?? null, targetType: HEDEF_TIP[input.entityType] ?? input.entityType, targetId: input.entityId,
    before: input.before ?? null, after: data, ip, userAgent,
  });
}

/** Orijinal GET /api/users/{id}/audit?scope=all|actor|target — 25'er */
export async function userAuditPage(T: number, userId: number, scope: AuditScope, page: number): Promise<UAPage> {
  const a = schema.userAuditLogs;
  const actor = eq(a.actorUserId, userId);
  const target = and(eq(a.targetType, "User"), eq(a.targetId, userId))!;
  const kosul: SQL = and(eq(a.tenantId, T), scope === "actor" ? actor : scope === "target" ? target : or(actor, target)!)!;
  const [{ n }] = await db.select({ n: count() }).from(a).where(kosul);
  const per = 25, last = Math.max(1, Math.ceil(n / per)), cur = Math.min(Math.max(1, page), last);
  const rows = await db.select({ l: a, actorName: schema.users.name }).from(a).leftJoin(schema.users, eq(schema.users.id, a.actorUserId))
    .where(kosul).orderBy(desc(a.createdAt), desc(a.id)).limit(per).offset((cur - 1) * per);
  return {
    scope,
    data: rows.map(({ l, actorName }) => ({
      id: l.id, created_at: l.createdAt.toISOString(), action: l.action,
      // orijinal: hedef bu kullanıcıysa ve işlemi başkası yaptıysa "Hakkında"
      direction: l.targetType === "User" && l.targetId === userId && l.actorUserId !== userId ? "target" : "actor",
      actor: l.actorUserId && actorName ? { name: actorName } : null,
      target_type: l.targetType ?? "", target_id: l.targetId ?? 0, before: l.before ?? null, after: l.after ?? null, ip: l.ip,
    })),
    pagination: { total: n, per_page: per, current_page: cur, last_page: last },
  };
}
