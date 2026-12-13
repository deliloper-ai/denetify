import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";

/** Orijinal GET /api/leave-requests/balance?user_id= yanıtı */
export type LeaveBalanceRow = {
  leave_type_id: number; name: string; color: string; icon: string; is_cumulative: boolean;
  entitled_days: number; used_days: number; remaining_days: number; manual_adjustment: number;
};
export type LeaveBalance = { user_id: number; hire_date: string | null; years_of_service: number | null; current_entitlement?: number; balances: LeaveBalanceRow[]; hire_date_missing?: boolean; reason?: string };

/** Orijinal izin durum etiketleri */
export const LEAVE_STATUS_LABEL: Record<string, string> = { pending: "Onay Bekliyor", approved: "Onaylandı", rejected: "Reddedildi", cancelled: "İptal Edildi" };

const YIL_MS = 365.25 * 24 * 60 * 60 * 1000;
/** 4857 s. İş Kanunu md. 53: 1–5 yıl 14, 5–15 yıl 20, 15+ yıl 26 gün */
export const yillikHak = (yil: number) => (yil < 1 ? 0 : yil <= 5 ? 14 : yil < 15 ? 20 : 26);
const n = (v: unknown) => Math.round(Number(v ?? 0) * 2) / 2;

export async function leaveBalance(T: number, userId: number): Promise<LeaveBalance> {
  const [u] = await db.select({ hire: schema.users.hireDate }).from(schema.users).where(and(eq(schema.users.id, userId), eq(schema.users.tenantId, T)));
  const hire = u?.hire ?? null;
  if (!hire) return { user_id: userId, hire_date: null, years_of_service: null, balances: [], hire_date_missing: true, reason: "İşe giriş tarihi tanımlı olmadığı için yıllık izin hakkı hesaplanamıyor; yöneticinize başvurun." };
  const years = Math.floor((Date.now() - new Date(hire).getTime()) / YIL_MS);
  const yil = new Date().getFullYear();
  const lt = schema.leaveTypes, lr = schema.leaveRequests, la = schema.leaveBalanceAdjustments;
  const types = await db.select().from(lt).where(and(eq(lt.tenantId, T), eq(lt.isActive, true))).orderBy(asc(lt.sort), asc(lt.id));
  const kullanilan = await db.select({ t: lr.leaveTypeId, all: sql<string>`sum(${lr.days})`, buYil: sql<string>`sum(${lr.days}) filter (where extract(year from ${lr.startDate}) = ${yil})` })
    .from(lr).where(and(eq(lr.tenantId, T), eq(lr.userId, userId), eq(lr.status, "approved"))).groupBy(lr.leaveTypeId);
  const ayar = await db.select({ t: la.leaveTypeId, all: sql<string>`sum(${la.days})`, buYil: sql<string>`sum(${la.days}) filter (where extract(year from ${la.createdAt}) = ${yil})` })
    .from(la).where(and(eq(la.tenantId, T), eq(la.userId, userId))).groupBy(la.leaveTypeId);
  const balances: LeaveBalanceRow[] = [];
  for (const t of types) {
    const cum = t.deductsAnnual;
    if (!cum && t.maxPerYear == null) continue; // hak tanımı olmayan türler bakiye tutmaz
    // Birikimli (yıllık izin): tamamlanan her hizmet yılı için o yılın kıdemine göre hak
    let hak = 0;
    if (cum) for (let y = 1; y <= years; y++) hak += yillikHak(y);
    else hak = t.maxPerYear ?? 0;
    const k = kullanilan.find((x) => x.t === t.id), a = ayar.find((x) => x.t === t.id);
    const used = n(cum ? k?.all : k?.buYil), adj = n(cum ? a?.all : a?.buYil);
    balances.push({ leave_type_id: t.id, name: t.name, color: t.color ?? "#6b7280", icon: t.icon ?? "event", is_cumulative: cum, entitled_days: hak, used_days: used, remaining_days: n(hak + adj - used), manual_adjustment: adj });
  }
  return { user_id: userId, hire_date: hire, years_of_service: years, current_entitlement: yillikHak(years), balances };
}

/** Orijinal POST /api/leave-requests/balance/adjust {user_id, leave_type_id, delta, note} */
export async function adjustLeaveBalance(actor: { id: number; tenantId: number }, userId: number, typeId: number, delta: number, note: string) {
  const T = actor.tenantId;
  const errors: Record<string, string[]> = {};
  const d = Math.round(Number(delta) * 2) / 2;
  if (!d || !Number.isFinite(d)) errors.delta = ["Geçerli bir sayı girin (örn: +5, -3, +2.5)."];
  else if (Math.abs(d) > 365) errors.delta = ["Düzeltme en fazla 365 gün olabilir."];
  const nt = String(note ?? "").trim();
  if (!nt) errors.note = ["Lütfen düzeltme nedenini girin."];
  else if (nt.length > 500) errors.note = ["Not en fazla 500 karakter olabilir."];
  const [t] = await db.select({ id: schema.leaveTypes.id }).from(schema.leaveTypes).where(and(eq(schema.leaveTypes.id, typeId), eq(schema.leaveTypes.tenantId, T)));
  if (!t) errors.leave_type_id = ["Geçersiz izin türü."];
  const [u] = await db.select({ id: schema.users.id }).from(schema.users).where(and(eq(schema.users.id, userId), eq(schema.users.tenantId, T), eq(schema.users.kind, "staff")));
  if (!u) errors.user_id = ["Personel bulunamadı."];
  if (Object.keys(errors).length) return { success: false as const, status: 422, message: Object.values(errors)[0][0], errors };
  await db.insert(schema.leaveBalanceAdjustments).values({ tenantId: T, userId, leaveTypeId: typeId, days: String(d), reason: nt, createdBy: actor.id });
  await audit({ tenantId: T, entityType: "user", entityId: userId, action: "leave_balance_adjusted", actorUserId: actor.id, meta: { leave_type_id: typeId, delta: d, note: nt } });
  return { success: true as const, message: "Bakiye düzeltildi.", data: await leaveBalance(T, userId) };
}

