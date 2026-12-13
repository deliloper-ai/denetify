import "server-only";
import { nit } from "@/lib/nitelik";
import { and, count, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";

/* Orijinal /api/report-appeals karşılığı (appealsPage biçimi). Orijinal durum anahtarları: open/accepted/resolved/dismissed/withdrawn. */

type U = { id: number; tenantId: number; can: (k: string) => boolean };
const ra = schema.reportAppeals, rp = schema.reports, co = schema.companies, us = schema.users;
type DbDurum = "open" | "revision_pending" | "resolved" | "rejected" | "withdrawn";
const DB: Record<string, DbDurum> = { open: "open", accepted: "revision_pending", resolved: "resolved", dismissed: "rejected", withdrawn: "withdrawn" };
const API: Record<DbDurum, string> = { open: "open", revision_pending: "accepted", resolved: "resolved", rejected: "dismissed", withdrawn: "withdrawn" };
export const ITIRAZ_ETIKET: Record<string, string> = { open: "Açık", accepted: "Revize Bekliyor", resolved: "Çözüldü", dismissed: "Reddedildi", withdrawn: "Müşteri geri çekti" };

const satir = (r: { a: typeof ra.$inferSelect; no: string | null; woId: number | null; firma: string | null; firmaId: number | null; kisi: string | null; kisiEmail: string | null; isleyen: string | null }) => ({
  id: r.a.id, report_id: r.a.reportId, status: API[r.a.status], reason: r.a.reason, response: r.a.response,
  created_at: r.a.createdAt, handled_at: r.a.handledAt,
  report: { id: r.a.reportId, report_number: r.no, work_order: { id: r.woId, company: { id: r.firmaId, name: r.firma } } },
  appellant: { id: r.a.appellantUserId, name: r.kisi, email: r.kisiEmail },
  handler: r.isleyen ? { id: r.a.handledBy, name: r.isleyen } : null,
});

const sorgu = () => db.select({
  a: ra, no: rp.no, woId: rp.workOrderId, firma: co.name, firmaId: co.id, kisi: us.name, kisiEmail: sql<string | null>`(select e.email from user_emails e where e.user_id = ${nit(ra.appellantUserId)} order by e.is_primary desc, e.id limit 1)`,
  isleyen: sql<string | null>`(select name from users h where h.id = ${nit(ra.handledBy)})`,
}).from(ra).leftJoin(rp, eq(rp.id, ra.reportId)).leftJoin(co, eq(co.id, ra.companyId)).leftJoin(us, eq(us.id, ra.appellantUserId));

export async function appealList(u: U, q: Record<string, string>) {
  const durum = DB[q.status] ?? "open";
  const per = [10, 25, 50, 100].includes(Number(q.per_page)) ? Number(q.per_page) : 25;
  const kosul = [eq(ra.tenantId, u.tenantId)];
  const like = (s: string) => `%${s.replace(/[%_\\]/g, (m) => "\\" + m)}%`;
  if (q.search) kosul.push(or(ilike(rp.no, like(q.search)), ilike(ra.reason, like(q.search)))!);
  if (q.company) kosul.push(ilike(co.name, like(q.company)));
  if (q.appellant) kosul.push(ilike(us.name, like(q.appellant)));
  if (q.reason) kosul.push(ilike(ra.reason, like(q.reason)));
  const filtre = and(...kosul);
  const sayim = await db.select({ s: ra.status, n: count() }).from(ra).leftJoin(rp, eq(rp.id, ra.reportId)).leftJoin(co, eq(co.id, ra.companyId)).leftJoin(us, eq(us.id, ra.appellantUserId)).where(filtre).groupBy(ra.status);
  const counts: Record<string, number> = { open: 0, accepted: 0, resolved: 0, dismissed: 0, withdrawn: 0 };
  for (const s of sayim) counts[API[s.s]] = Number(s.n);
  const total = counts[API[durum]];
  const last = Math.max(1, Math.ceil(total / per)), page = Math.min(last, Math.max(1, Number(q.page) || 1));
  const rows = await sorgu().where(and(filtre, eq(ra.status, durum))).orderBy(desc(ra.createdAt), desc(ra.id)).limit(per).offset((page - 1) * per);
  return { success: true, data: rows.map(satir), pagination: { current_page: page, last_page: last, per_page: per, total }, counts };
}

export async function appealGet(u: U, id: number) {
  const [r] = await sorgu().where(and(eq(ra.tenantId, u.tenantId), eq(ra.id, id)));
  return r ? satir(r) : null;
}

/** accept → revize bekliyor, dismiss → reddedildi, resolve → çözüldü (yalnız açık/revize bekleyen itirazlarda) */
export async function appealAction(u: U, id: number, verb: string, body: Record<string, unknown>) {
  const hedef = ({ accept: "revision_pending", dismiss: "rejected", resolve: "resolved" } as const)[verb as "accept"];
  if (!hedef) return { status: 404, json: { success: false, message: "Geçersiz işlem." } };
  const [a] = await db.select().from(ra).where(and(eq(ra.tenantId, u.tenantId), eq(ra.id, id)));
  if (!a) return { status: 404, json: { success: false, message: "İtiraz bulunamadı veya erişim yok." } };
  const izinli = verb === "resolve" ? a.status === "revision_pending" || a.status === "open" : a.status === "open";
  if (!izinli) return { status: 422, json: { success: false, message: "Bu itiraz için bu işlem yapılamaz." } };
  const yanit = typeof body.response === "string" ? body.response.trim().slice(0, 2000) : "";
  if (verb === "dismiss" && !yanit) return { status: 422, json: { success: false, message: "Red gerekçesi zorunludur.", errors: { response: ["Red gerekçesi zorunludur."] } } };
  await db.update(ra).set({ status: hedef, response: yanit || a.response, handledBy: u.id, handledAt: new Date(), updatedAt: new Date() }).where(eq(ra.id, id));
  await audit({ tenantId: u.tenantId, entityType: "report_appeal", entityId: id, action: verb === "accept" ? "accepted" : verb === "dismiss" ? "dismissed" : "resolved", actorUserId: u.id, meta: yanit ? { response: yanit } : undefined });
  const mesaj = { accept: "İtiraz kabul edildi; rapor revize bekliyor.", dismiss: "İtiraz reddedildi.", resolve: "İtiraz çözüldü olarak işaretlendi." }[verb as "accept"];
  return { status: 200, json: { success: true, message: mesaj, data: await appealGet(u, id) } };
}
