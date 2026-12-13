import "server-only";
import { nit } from "@/lib/nitelik";
import { and, count, desc, eq, ilike, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { randomInt } from "node:crypto";
import QRCode from "qrcode";
import { db, schema } from "@/db";
import { getCurrentUser, type CurrentUser } from "@/lib/auth/session";
type SessionUser = NonNullable<CurrentUser>;
import { audit } from "@/lib/audit";
import { BRAND } from "@/lib/brand";
import { appUrl } from "@/lib/mail";
import { esc, htmlToPdf } from "@/lib/pdf";
import { formatDateTime } from "@/lib/utils";

/** Orijinal karekod stoğu JSON uçları (label-stock/data, batches/data, void, generate-progress, print-progress) */
export const ST_OUT = { empty: "blank", assigned: "assigned", cancelled: "void" } as const;
const ST_IN: Record<string, "empty" | "assigned" | "cancelled"> = { blank: "empty", assigned: "assigned", void: "cancelled" };

export async function stockUser() {
  const u = await getCurrentUser();
  return u && u.can("reports.label_stock") ? u : null;
}
export const deny = () => Response.json({ message: "Bu işlem için yetkiniz yok." }, { status: 403 });

function meta(page: number, per: number, total: number) {
  const last = Math.max(1, Math.ceil(total / per)), cur = Math.min(Math.max(1, page), last);
  return { current_page: cur, last_page: last, per_page: per, total, from: total ? (cur - 1) * per + 1 : 0, to: Math.min(cur * per, total) };
}
const perPage = (v: string | null, allowed: number[], def: number) => (allowed.includes(Number(v)) ? Number(v) : def);
const reportHidden = (u: SessionUser, assignedUserId: number | null) => !u.can("reports.view") && assignedUserId !== u.id;

export async function labelData(u: SessionUser, sp: URLSearchParams) {
  const l = schema.labels, r = schema.reports, by = alias(schema.users, "by");
  const per = perPage(sp.get("per_page"), [10, 25, 50, 100], 25);
  const st = ST_IN[sp.get("status") ?? ""];
  const f = (k: string) => (sp.get(`f_${k}`) ?? "").trim();
  const conds: (SQL | undefined)[] = [eq(l.tenantId, u.tenantId)];
  if (f("code")) conds.push(ilike(l.code, `%${f("code")}%`));
  if (f("report")) conds.push(ilike(r.no, `%${f("report")}%`));
  if (f("user")) conds.push(ilike(by.name, `%${f("user")}%`));
  if (f("batch")) conds.push(eq(l.batchId, Number(f("batch").replace(/\D/g, "")) || -1));
  const base = and(...conds);
  const from = () => db.select({ total: count() }).from(l).leftJoin(r, eq(r.id, l.reportId)).leftJoin(by, eq(by.id, l.assignedBy));
  const [[{ total }], [c]] = await Promise.all([
    from().where(and(base, st ? eq(l.status, st) : undefined)),
    db.select({
      blank: sql<number>`count(*) filter (where ${l.status} = 'empty')::int`, assigned: sql<number>`count(*) filter (where ${l.status} = 'assigned')::int`,
      void: sql<number>`count(*) filter (where ${l.status} = 'cancelled')::int`,
    }).from(l).leftJoin(r, eq(r.id, l.reportId)).leftJoin(by, eq(by.id, l.assignedBy)).where(base),
  ]);
  const m = meta(Number(sp.get("page")) || 1, per, total);
  const rows = await db.select({ l, no: r.no, name: schema.products.serviceName, assignee: r.assignedUserId, by: by.name, batchAt: schema.labelBatches.createdAt })
    .from(l).leftJoin(r, eq(r.id, l.reportId)).leftJoin(schema.products, eq(schema.products.id, r.productId)).leftJoin(by, eq(by.id, l.assignedBy))
    .leftJoin(schema.labelBatches, eq(schema.labelBatches.id, l.batchId))
    .where(and(base, st ? eq(l.status, st) : undefined)).orderBy(desc(l.id)).limit(per).offset((m.current_page - 1) * per);
  return {
    data: rows.map((x) => ({
      id: x.l.id, code: x.l.code, status: ST_OUT[x.l.status], offline: false,
      report_id: x.l.reportId, report_number: x.no, report_name: x.name, report_hidden: x.l.reportId ? reportHidden(u, x.assignee) : false,
      assigned_by: x.by, assigned_at: x.l.assignedAt ? formatDateTime(x.l.assignedAt) : null,
      batch_id: x.l.batchId, batch_date: x.batchAt ? formatDateTime(x.batchAt) : null,
    })),
    meta: m, counts: c,
  };
}

export async function batchData(u: SessionUser, sp: URLSearchParams) {
  const b = schema.labelBatches, us = schema.users;
  const per = perPage(sp.get("per_page"), [10, 15, 25, 50], 15);
  const f = (k: string) => (sp.get(`f_${k}`) ?? "").trim();
  const q = f("q"), date = f("date"), creator = f("creator"), durum = f("durum");
  // Orijinal f_durum: bos = içinde boş (kullanılmamış) karekod kalan partiler, dolu = boşu kalmamış partiler
  const bosVar = sql`exists (select 1 from labels x where x.batch_id = ${nit(b.id)} and x.status = 'empty')`;
  const where = and(eq(b.tenantId, u.tenantId),
    durum === "bos" ? bosVar : durum === "dolu" ? sql`not ${bosVar}` : undefined,
    q ? or(ilike(b.name, `%${q}%`), /^\d+$/.test(q.replace(/^#/, "")) ? eq(b.id, Number(q.replace(/^#/, ""))) : undefined) : undefined,
    /^\d{4}-\d{2}-\d{2}$/.test(date) ? sql`(${b.createdAt} at time zone 'Europe/Istanbul')::date = ${date}::date` : undefined,
    creator ? ilike(us.name, `%${creator}%`) : undefined);
  const [{ total }] = await db.select({ total: count() }).from(b).leftJoin(us, eq(us.id, b.createdBy)).where(where);
  const m = meta(Number(sp.get("page")) || 1, per, total);
  const n = (s: string) => sql<number>`(select count(*)::int from labels x where x.batch_id = ${nit(b.id)} and x.status = ${s})`;
  const rows = await db.select({ b, creator: us.name, blank: n("empty"), assigned: n("assigned"), void: n("cancelled") })
    .from(b).leftJoin(us, eq(us.id, b.createdBy)).where(where).orderBy(desc(b.id)).limit(per).offset((m.current_page - 1) * per);
  return {
    data: rows.map((x) => ({ id: x.b.id, name: x.b.name, date: formatDateTime(x.b.createdAt), creator: x.creator, quantity: x.b.count, blank: x.blank, assigned: x.assigned, void: x.void })),
    meta: m,
  };
}

export async function voidLabels(u: SessionUser, ids: number[]) {
  const done = await db.update(schema.labels).set({ status: "cancelled" })
    .where(and(eq(schema.labels.tenantId, u.tenantId), inArray(schema.labels.id, ids.length ? ids : [-1]), eq(schema.labels.status, "empty"))).returning({ id: schema.labels.id });
  return { message: `${done.length} karekod iptal edildi.` };
}

/* ───────── Boş karekod PDF'i: A4'te 4×5 ───────── */
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => `${BRAND.labelPrefix}-${Array.from({ length: 6 }, () => ALPHA[randomInt(ALPHA.length)]).join("")}`;

function blankHtml(codes: string[], qrs: string[]) {
  const cells = codes.map((c, i) => `<div class="c"><img src="${qrs[i]}" alt=""><div class="k">${esc(c)}</div></div>`).join("");
  return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>Karekodlar</title><style>
@page { size: A4; margin: 10mm 8mm; } * { box-sizing: border-box; } body { margin: 0; font-family: "DejaVu Sans", Verdana, Arial, sans-serif; color: #111827; }
.g { display: grid; grid-template-columns: repeat(4, 1fr); grid-auto-rows: 55.4mm; }
.c { border: 1px dashed #cbd5e1; text-align: center; padding-top: 7mm; break-inside: avoid; } .c img { width: 34mm; height: 34mm; }
.k { font-family: "DejaVu Sans Mono", Menlo, monospace; font-size: 10pt; font-weight: 700; letter-spacing: .6px; margin-top: 2.4mm; }
</style></head><body><div class="g">${cells}</div></body></html>`;
}

const sse = (run: (send: (o: object) => void) => Promise<void>) => {
  const enc = new TextEncoder();
  return new Response(new ReadableStream({
    async start(ctrl) {
      const send = (o: object) => ctrl.enqueue(enc.encode(`data: ${JSON.stringify(o)}\n\n`));
      try { await run(send); } catch (e) { console.error("Karekod PDF hatası", e); send({ type: "error", message: "PDF oluşturulamadı." }); }
      ctrl.close();
    },
  }), { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache", "X-Accel-Buffering": "no" } });
};

async function streamCodes(send: (o: object) => void, base: string, codes: string[], filename: string) {
  send({ type: "start", total: codes.length, message: "Karekodlar hazırlanıyor..." });
  const qrs: string[] = [];
  for (let i = 0; i < codes.length; i++) {
    qrs.push(await QRCode.toDataURL(`${base}/scan/${codes[i]}`, { margin: 0, width: 300 }));
    send({ type: "progress", done: i + 1, total: codes.length, pct: Math.round(((i + 1) / codes.length) * 75), message: `Karekodlar oluşturuluyor... (${i + 1}/${codes.length})` });
  }
  send({ type: "progress", pct: 80, message: "PDF oluşturuluyor..." });
  const pdf = await htmlToPdf(blankHtml(codes, qrs));
  send({ type: "progress", pct: 95, message: "PDF tamamlandı, indiriliyor..." });
  send({ type: "done", pct: 100, message: "Karekodlar hazır!", pdf: pdf.toString("base64"), filename });
}

export async function generateStream(req: Request, u: SessionUser) {
  const body = (await req.json().catch(() => ({}))) as { quantity?: number; name?: string | null };
  const qty = Number(body.quantity);
  const name = String(body.name ?? "").trim().slice(0, 100) || null;
  const base = appUrl(req.headers.get("host"));
  return sse(async (send) => {
    if (!Number.isInteger(qty) || qty < 1 || qty > 500) { send({ type: "error", message: "Adet 1 ile 500 arasında olmalı." }); return; }
    const [b] = await db.insert(schema.labelBatches).values({ tenantId: u.tenantId, name, count: qty, createdBy: u.id }).returning();
    const codes: string[] = [];
    while (codes.length < qty) {
      const [x] = await db.insert(schema.labels).values({ tenantId: u.tenantId, batchId: b.id, code: newCode() }).onConflictDoNothing().returning({ code: schema.labels.code });
      if (x) codes.push(x.code);
    }
    await audit({ tenantId: u.tenantId, entityType: "label_batch", entityId: b.id, action: "created", actorUserId: u.id, meta: { count: qty } });
    await streamCodes(send, base, codes, `bos-karekodlar-${b.id}.pdf`);
  });
}

export async function printStream(req: Request, u: SessionUser) {
  const id = Number(new URL(req.url).searchParams.get("batch_id"));
  const base = appUrl(req.headers.get("host"));
  return sse(async (send) => {
    const rows = await db.select({ code: schema.labels.code }).from(schema.labels)
      .where(and(eq(schema.labels.tenantId, u.tenantId), eq(schema.labels.batchId, id || -1))).orderBy(schema.labels.id);
    if (!rows.length) { send({ type: "error", message: "Parti bulunamadı." }); return; }
    await streamCodes(send, base, rows.map((r) => r.code), `karekod-parti-${id}.pdf`);
  });
}

/* ───────── Rapor eşleştirme (/api/reports/label-lookup, label-assignable) ───────── */
export async function lookupLabel(u: SessionUser, code: string) {
  const l = schema.labels, r = schema.reports, by = alias(schema.users, "by");
  const [x] = await db.select({ l, no: r.no, assignee: r.assignedUserId, by: by.name }).from(l).leftJoin(r, eq(r.id, l.reportId)).leftJoin(by, eq(by.id, l.assignedBy))
    .where(and(eq(l.tenantId, u.tenantId), eq(l.code, code)));
  if (!x) return null;
  return {
    id: x.l.id, code: x.l.code, status: ST_OUT[x.l.status], report_id: x.l.reportId, report_number: x.no,
    report_hidden: x.l.reportId ? reportHidden(u, x.assignee) : false, assigned_by: x.by, assigned_at: x.l.assignedAt ? formatDateTime(x.l.assignedAt) : null,
  };
}

export async function assignableReports(u: SessionUser, q: string) {
  const r = schema.reports, a = alias(schema.users, "a");
  const LIMIT = 20;
  const rows = await db.select({ id: r.id, no: r.no, name: schema.products.serviceName, company: schema.companies.name, serial: r.equipmentSerial, location: r.equipmentLocation, user: a.name })
    .from(r).innerJoin(schema.companies, eq(schema.companies.id, r.companyId)).innerJoin(schema.products, eq(schema.products.id, r.productId)).leftJoin(a, eq(a.id, r.assignedUserId))
    .where(and(eq(r.tenantId, u.tenantId), isNull(r.deletedAt), u.can("reports.view") ? undefined : eq(r.assignedUserId, u.id),
      q ? or(ilike(r.no, `%${q}%`), ilike(r.equipmentSerial, `%${q}%`), ilike(r.equipmentLocation, `%${q}%`)) : undefined))
    .orderBy(desc(r.id)).limit(LIMIT + 1);
  return {
    data: rows.slice(0, LIMIT).map((x) => ({ id: x.id, report_number: x.no, name: x.name, company: x.company, serial_no: x.serial, location: x.location, assigned_user: x.user })),
    meta: { searched: !!q, capped: rows.length > LIMIT },
  };
}
