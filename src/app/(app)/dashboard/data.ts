import { myOpenReports } from "@/lib/report-scope";
import "server-only";
import { and, between, count, desc, eq, gte, inArray, isNotNull, isNull, lt, lte, notInArray, or, sql, sum } from "drizzle-orm";
import { db, schema } from "@/db";
import { localDate } from "@/lib/utils";

const S = schema;
const monthRange = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  const from = `${ym}-01`, next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  return { from, next, fromTs: new Date(`${from}T00:00:00+03:00`), nextTs: new Date(`${next}T00:00:00+03:00`) };
};
export const TR_MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
export const TR_MON3 = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
export const shiftMonth = (ym: string, d: number) => { const [y, m] = ym.split("-").map(Number); const t = y * 12 + (m - 1) + d; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`; };

export async function dashboardData(T: number, userId: number, ym: string) {
  const today = localDate(), now = new Date();
  const cur = monthRange(ym), thisM = monthRange(today.slice(0, 7)), lastM = monthRange(shiftMonth(today.slice(0, 7), -1));
  const d30 = new Date(Date.now() - 30 * 864e5);
  const O = S.offers, W = S.workOrders, R = S.reports, U = S.users, D = S.devices, V = S.vehicles;
  const notDel = <C extends { deletedAt: typeof O.deletedAt }>(t: C) => isNull(t.deletedAt);
  const months6 = Array.from({ length: 6 }, (_, i) => shiftMonth(today.slice(0, 7), i - 5));

  const [
    [mo], [mw], [mr], [mwDone], [mrDone], trendO, trendW, trendR, [myOpen],
    [cCompanies], [cStaff], [cContacts], [cDeps], [cUsers],
    devs, vehs, offs, [wOpen], [wPartial], [wDoneMonth], [wLate], reps,
    [revThis], [revLast], [revPending], todayWos, pendingApproval, upcoming, topCompanies, topStaff, actO, actW, actR, devAlerts, vehAlerts,
  ] = await Promise.all([
    db.select({ n: count() }).from(O).where(and(eq(O.tenantId, T), notDel(O), gte(O.offerDate, cur.from), lt(O.offerDate, cur.next))),
    db.select({ n: count() }).from(W).where(and(eq(W.tenantId, T), isNull(W.deletedAt), gte(W.openedOn, cur.from), lt(W.openedOn, cur.next))),
    db.select({ n: count() }).from(R).where(and(eq(R.tenantId, T), isNull(R.deletedAt), gte(R.createdAt, cur.fromTs), lt(R.createdAt, cur.nextTs))),
    db.select({ n: count() }).from(W).where(and(eq(W.tenantId, T), isNull(W.deletedAt), gte(W.openedOn, cur.from), lt(W.openedOn, cur.next), inArray(W.status, ["completed", "sent"]))),
    db.select({ n: count() }).from(R).where(and(eq(R.tenantId, T), isNull(R.deletedAt), gte(R.createdAt, cur.fromTs), lt(R.createdAt, cur.nextTs), eq(R.status, "completed"))),
    db.select({ m: sql<string>`to_char(${O.offerDate}, 'YYYY-MM')`, n: count() }).from(O).where(and(eq(O.tenantId, T), notDel(O), gte(O.offerDate, `${months6[0]}-01`))).groupBy(sql`1`),
    db.select({ m: sql<string>`to_char(${W.openedOn}, 'YYYY-MM')`, n: count() }).from(W).where(and(eq(W.tenantId, T), isNull(W.deletedAt), gte(W.openedOn, `${months6[0]}-01`))).groupBy(sql`1`),
    db.select({ m: sql<string>`to_char(${R.createdAt} at time zone 'Europe/Istanbul', 'YYYY-MM')`, n: count() }).from(R).where(and(eq(R.tenantId, T), isNull(R.deletedAt), gte(R.createdAt, monthRange(months6[0]).fromTs))).groupBy(sql`1`),
    db.select({ n: count() }).from(R).where(and(eq(R.tenantId, T), isNull(R.deletedAt), isNull(R.cancelledAt), myOpenReports(userId))),
    db.select({ n: count() }).from(S.companies).where(and(eq(S.companies.tenantId, T), isNull(S.companies.deletedAt))),
    db.select({ n: count() }).from(U).where(and(eq(U.tenantId, T), eq(U.kind, "staff"), isNull(U.deletedAt))),
    db.select({ n: count() }).from(U).where(and(eq(U.tenantId, T), eq(U.kind, "company"), isNull(U.deletedAt))),
    db.select({ n: count() }).from(S.departments).where(eq(S.departments.tenantId, T)),
    db.select({ n: count() }).from(U).where(and(eq(U.tenantId, T), isNull(U.deletedAt))),
    db.select({ s: D.status, n: count() }).from(D).where(and(eq(D.tenantId, T), isNull(D.deletedAt))).groupBy(D.status),
    db.select({ s: V.status, n: count() }).from(V).where(and(eq(V.tenantId, T), isNull(V.deletedAt))).groupBy(V.status),
    db.select({ s: O.status, n: count() }).from(O).where(and(eq(O.tenantId, T), notDel(O))).groupBy(O.status),
    db.select({ n: count() }).from(W).where(and(eq(W.tenantId, T), isNull(W.deletedAt), eq(W.status, "not_started"))),
    db.select({ n: count() }).from(W).where(and(eq(W.tenantId, T), isNull(W.deletedAt), eq(W.status, "partial"))),
    db.select({ n: count() }).from(W).where(and(eq(W.tenantId, T), isNull(W.deletedAt), inArray(W.status, ["completed", "sent"]), gte(W.completedAt, thisM.fromTs), lt(W.completedAt, thisM.nextTs))),
    db.select({ n: count() }).from(W).where(and(eq(W.tenantId, T), isNull(W.deletedAt), lt(W.endAt, now), notInArray(W.status, ["completed", "sent", "cancelled"]))),
    db.select({ s: R.status, n: count() }).from(R).where(and(eq(R.tenantId, T), isNull(R.deletedAt))).groupBy(R.status),
    db.select({ t: sum(O.subtotal) }).from(O).where(and(eq(O.tenantId, T), notDel(O), eq(O.status, "approved"), gte(O.decidedAt, thisM.fromTs), lt(O.decidedAt, thisM.nextTs))),
    db.select({ t: sum(O.subtotal) }).from(O).where(and(eq(O.tenantId, T), notDel(O), eq(O.status, "approved"), gte(O.decidedAt, lastM.fromTs), lt(O.decidedAt, lastM.nextTs))),
    db.select({ t: sum(O.subtotal) }).from(O).where(and(eq(O.tenantId, T), notDel(O), eq(O.status, "sent"))),
    db.select({ id: W.id, no: W.no, company: S.companies.name, startAt: W.startAt }).from(W).innerJoin(S.companies, eq(S.companies.id, W.companyId))
      .where(and(eq(W.tenantId, T), isNull(W.deletedAt), lte(sql`(${W.startAt} at time zone 'Europe/Istanbul')::date`, today), gte(sql`(${W.endAt} at time zone 'Europe/Istanbul')::date`, today), notInArray(W.status, ["cancelled"]))).orderBy(W.startAt).limit(8),
    db.select({ id: R.id, no: R.no, company: S.companies.name }).from(R).innerJoin(S.companies, eq(S.companies.id, R.companyId))
      .where(and(eq(R.tenantId, T), isNull(R.deletedAt), eq(R.status, "approver_pending"), or(eq(R.approverUserId, userId), isNull(R.approverUserId)))).orderBy(desc(R.id)).limit(8),
    db.select({ id: R.id, no: R.no, company: S.companies.name, d: R.nextInspectionDate }).from(R).innerJoin(S.companies, eq(S.companies.id, R.companyId))
      .where(and(eq(R.tenantId, T), isNull(R.deletedAt), eq(R.status, "completed"), between(R.nextInspectionDate, today, localDate(undefined, 7)))).orderBy(R.nextInspectionDate).limit(8),
    db.select({ id: S.companies.id, name: S.companies.name, n: count() }).from(R).innerJoin(S.companies, eq(S.companies.id, R.companyId))
      .where(and(eq(R.tenantId, T), isNull(R.deletedAt), gte(R.createdAt, d30))).groupBy(S.companies.id, S.companies.name).orderBy(desc(count())).limit(5),
    db.select({ id: U.id, name: U.name, n: count() }).from(R).innerJoin(U, eq(U.id, R.assignedUserId))
      .where(and(eq(R.tenantId, T), isNull(R.deletedAt), eq(R.status, "completed"), gte(R.approvedAt, d30))).groupBy(U.id, U.name).orderBy(desc(count())).limit(5),
    db.select({ id: O.id, no: O.no, company: S.companies.name, at: O.createdAt }).from(O).innerJoin(S.companies, eq(S.companies.id, O.companyId)).where(and(eq(O.tenantId, T), notDel(O))).orderBy(desc(O.createdAt)).limit(10),
    db.select({ id: W.id, no: W.no, company: S.companies.name, at: W.createdAt }).from(W).innerJoin(S.companies, eq(S.companies.id, W.companyId)).where(and(eq(W.tenantId, T), isNull(W.deletedAt))).orderBy(desc(W.createdAt)).limit(10),
    db.select({ id: R.id, no: R.no, by: U.name, at: R.approvedAt }).from(R).leftJoin(U, eq(U.id, R.approvedBy)).where(and(eq(R.tenantId, T), isNull(R.deletedAt), eq(R.status, "completed"), isNotNull(R.approvedAt))).orderBy(desc(R.approvedAt)).limit(10),
    db.select().from(D).where(and(eq(D.tenantId, T), isNull(D.deletedAt))),
    db.select().from(V).where(and(eq(V.tenantId, T), isNull(V.deletedAt))),
  ]);

  const by = <K extends string>(rows: { s: K; n: number }[]) => Object.fromEntries(rows.map((r) => [r.s, r.n])) as Partial<Record<K, number>>;
  const mapT = (rows: { m: string; n: number }[]) => months6.map((m) => rows.find((r) => r.m === m)?.n ?? 0);
  const rs = by(reps);
  const activities = [
    ...actR.map((r) => ({ icon: "check_circle", color: "text-green-500", text: `Rapor onaylandı: ${r.no}${r.by ? ` — ${r.by}` : ""}`, href: `/admin/reports/${r.id}`, at: r.at! })),
    ...actW.map((w) => ({ icon: "add_task", color: "text-emerald-500", text: `Yeni iş emri: ${w.no} — ${w.company}`, href: `/admin/work-orders/${w.id}`, at: w.at })),
    ...actO.map((o) => ({ icon: "note_add", color: "text-blue-500", text: `Yeni teklif: ${o.no} — ${o.company}`, href: `/admin/offers/${o.id}`, at: o.at })),
  ].sort((a, b) => +b.at - +a.at).slice(0, 10);

  const inDays = (d: string | null) => (d ? Math.round((Date.parse(d) - Date.parse(today)) / 864e5) : null);
  const deviceAlerts = devAlerts.flatMap((d) => ([["Bakım", d.hasMaintenance, d.nextMaintenanceDate, 15], ["Ara doğrulama", d.hasVerification, d.nextVerificationDate, 30], ["Kalibrasyon", d.hasCalibration, d.nextCalibrationDate, 60]] as const)
    .flatMap(([l, on, next, lim]) => { const n = inDays(next); return on && n != null && n <= lim ? [{ id: d.id, name: d.name, label: l, date: next!, days: n }] : []; })).sort((a, b) => a.days - b.days);
  const vehicleAlerts = vehAlerts.flatMap((v) => ([["Muayene", v.inspectionDue, 45], ["Emisyon", v.emissionDue, 45], ["Sigorta", v.insuranceDue, 30], ["Kasko", v.cascoDue, 15]] as const)
    .flatMap(([l, next, lim]) => { const n = inDays(next); return n != null && n <= lim ? [{ id: v.id, name: v.plateNumber, label: l, date: next!, days: n }] : []; })).sort((a, b) => a.days - b.days);

  return {
    month: { offers: mo.n, wos: mw.n, reports: mr.n, woDone: mwDone.n, repDone: mrDone.n },
    trend: { labels: months6.map((m) => `${TR_MON3[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`), offers: mapT(trendO), wos: mapT(trendW), reports: mapT(trendR) },
    myOpen: myOpen.n,
    kpi: { companies: cCompanies.n, staff: cStaff.n, contacts: cContacts.n, departments: cDeps.n, users: cUsers.n },
    devices: by(devs), vehicles: by(vehs), offers: by(offs),
    wo: { open: wOpen.n, partial: wPartial.n, doneMonth: wDoneMonth.n, late: wLate.n },
    reports: { draft: (rs.pending ?? 0) + (rs.filling ?? 0), waiting: (rs.inspector_pending ?? 0) + (rs.approver_pending ?? 0), done: rs.completed ?? 0, rejected: rs.rejected ?? 0 },
    revenue: { thisMonth: Number(revThis.t ?? 0), lastMonth: Number(revLast.t ?? 0), pending: Number(revPending.t ?? 0) },
    todayWos, pendingApproval, upcoming, topCompanies, topStaff, activities, deviceAlerts, vehicleAlerts,
  };
}
