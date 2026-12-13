import type { Metadata } from "next";
import Link from "next/link";
import { and, count, desc, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Firma İşlem Geçmişi" };

// Orijinal companyAudit(): aksiyon rozeti renkleri; bizdeki geçmiş zamanlı adlar orijinal adlara çevrilir
const NAME: Record<string, string> = { created: "create", updated: "update", deleted: "delete", restored: "restore", status_changed: "toggle_status" };
const BADGE: Record<string, string> = {
  create: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  update: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  delete: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  restore: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  force_delete: "bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-300",
  toggle_status: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300",
  assign_user: "bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-300",
  remove_user: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
};
const diff = (o: unknown) => (!o || typeof o !== "object" ? "-"
  : Object.entries(o as Record<string, unknown>).map(([k, v]) => `${k}: ${typeof v === "object" && v !== null ? JSON.stringify(v) : String(v)}`).join("\n"));
const dt = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Europe/Istanbul" });

/** Orijinal /admin/companies/{id}/audit — "Firma İşlem Geçmişi" */
export default async function Page({ params, searchParams }: PageProps<"/admin/companies/[id]/audit">) {
  const user = await requirePerm("companies.view");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const T = user.tenantId;
  const [c] = await db.select({ id: schema.companies.id, name: schema.companies.name, trade: schema.companies.tradeTitle }).from(schema.companies)
    .where(and(eq(schema.companies.id, id), eq(schema.companies.tenantId, T), isNull(schema.companies.deletedAt)));
  if (!c) notFound();
  const a = schema.auditLogs, per = 25;
  const where = and(eq(a.tenantId, T), eq(a.entityType, "company"), eq(a.entityId, id));
  const [{ n }] = await db.select({ n: count() }).from(a).where(where);
  const last = Math.max(1, Math.ceil(n / per));
  const page = Math.min(last, Math.max(1, Number((await searchParams).page) || 1));
  const primaryEmail = schema.userEmails;
  const items = await db.select({ id: a.id, action: a.action, before: a.before, after: a.after, ip: a.ip, createdAt: a.createdAt, user: schema.users.name, email: primaryEmail.email })
    .from(a).leftJoin(schema.users, eq(schema.users.id, a.actorUserId))
    .leftJoin(primaryEmail, and(eq(primaryEmail.userId, a.actorUserId), eq(primaryEmail.isPrimary, true)))
    .where(where).orderBy(desc(a.id)).limit(per).offset((page - 1) * per);
  const pg = "px-2 py-2 border rounded disabled:opacity-50";

  return (
    <>
      <Crumbs items={[{ label: "Firmalar", href: "/admin/companies", muted: true }, { label: c.name, href: `/admin/companies/${c.id}`, muted: true }, { label: "İşlem Geçmişi" }]} />
      <div className="space-y-4">
        <div className="bg-surface-0 shadow rounded-lg p-6">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h1 className="text-2xl font-bold text-text-primary flex items-center">
                <i className="material-icons mr-2 text-[36px] leading-none" aria-hidden="true">history</i> Firma İşlem Geçmişi
              </h1>
              <p className="text-text-muted mt-1 text-sm">
                <strong>{c.name}</strong> — <span className="text-text-muted">{c.trade || c.name}</span>
              </p>
            </div>
            <Link href={`/admin/companies/${c.id}`} className="inline-flex items-center gap-1 text-sm text-gray-600 dark:text-gray-300 hover:underline">
              <i className="material-icons text-[18px]" aria-hidden="true">arrow_back</i> Firma Detayına Dön
            </Link>
          </div>
        </div>

        <div className="bg-surface-0 shadow rounded-lg">
          <div className="px-4 py-3 border-b border-surface-200 flex items-center justify-between">
            <h2 className="font-semibold text-text-primary text-sm">Değişiklik Kayıtları</h2>
            <span className="text-xs text-text-muted">{items.length} kayıt</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-50 text-xs text-text-muted">
                <tr>{["Tarih", "Aksiyon", "Kullanıcı", "Önce", "Sonra", "IP"].map((h) => <th key={h} className="text-left px-4 py-2">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-surface-100">
                {items.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-center text-text-muted">Henüz kayıt yok.</td></tr>}
                {items.map((i) => {
                  const act = NAME[i.action] ?? i.action;
                  return (
                    <tr key={i.id} className="hover:bg-surface-50 align-top">
                      <td className="px-4 py-2 text-xs whitespace-nowrap">{dt.format(i.createdAt)}</td>
                      <td className="px-4 py-2"><span className={`text-xs font-mono px-2 py-0.5 rounded ${BADGE[act] ?? "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200"}`}>{act}</span></td>
                      <td className="px-4 py-2 text-xs">
                        <span>{i.user || "Sistem"}</span>
                        {i.email && <div className="text-[10px] text-text-muted">{i.email}</div>}
                      </td>
                      <td className="px-4 py-2 text-[11px] text-text-muted max-w-[260px]"><pre className="whitespace-pre-wrap break-words">{diff(i.before)}</pre></td>
                      <td className="px-4 py-2 text-[11px] text-text-secondary max-w-[260px]"><pre className="whitespace-pre-wrap break-words">{diff(i.after)}</pre></td>
                      <td className="px-4 py-2 text-xs text-text-muted whitespace-nowrap">{i.ip || "-"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-surface-200 flex items-center justify-between text-xs text-text-muted">
            <div>Sayfa <span>{page}</span> / <span>{last}</span></div>
            <div className="flex gap-1">
              {page > 1 ? <Link href={`?page=${page - 1}`} className={pg}>← Önceki</Link> : <button type="button" disabled className={pg}>← Önceki</button>}
              {page < last ? <Link href={`?page=${page + 1}`} className={pg}>Sonraki →</Link> : <button type="button" disabled className={pg}>Sonraki →</button>}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
