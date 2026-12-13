import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { LEAVE_STATUS_LABEL, leaveBalance } from "@/lib/leave-balance";

const kisi = async (id: number, T: number) => {
  const [u] = await db.select({ name: schema.users.name }).from(schema.users)
    .where(and(eq(schema.users.id, id), eq(schema.users.tenantId, T), eq(schema.users.kind, "staff"), isNull(schema.users.deletedAt)));
  return u;
};

export async function generateMetadata({ params }: PageProps<"/admin/users/[id]/leaves">): Promise<Metadata> {
  const { getCurrentUser } = await import("@/lib/auth/session");
  const me = await getCurrentUser();
  const u = me ? await kisi(Number((await params).id), me.tenantId) : null;
  return { title: `${u?.name ?? "Personel"} — İzinleri` };
}

const STATUS_CLASS: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-200", approved: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200",
  rejected: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200", cancelled: "bg-gray-100 text-gray-800 dark:bg-gray-900/40 dark:text-gray-200",
};
const tarih = (d?: string | null) => { if (!d) return null; const [y, m, g] = d.slice(0, 10).split("-"); return `${g}.${m}.${y}`; };
const gun = (v: string) => String(Number(v));

/** Orijinal /admin/users/{id}/leaves — İzin Geçmişi */
export default async function Page({ params }: PageProps<"/admin/users/[id]/leaves">) {
  const user = await requirePerm("users.view");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const T = user.tenantId;
  const u = await kisi(id, T);
  if (!u) notFound();
  const [em] = await db.select({ e: schema.userEmails.email }).from(schema.userEmails).where(and(eq(schema.userEmails.userId, id), eq(schema.userEmails.isPrimary, true)));
  const lr = schema.leaveRequests, lt = schema.leaveTypes;
  const items = await db.select({ r: lr, t: { name: lt.name, color: lt.color, icon: lt.icon } }).from(lr).leftJoin(lt, eq(lt.id, lr.leaveTypeId))
    .where(and(eq(lr.tenantId, T), eq(lr.userId, id))).orderBy(desc(lr.startDate), desc(lr.id)).limit(50);
  const summary = await leaveBalance(T, id);
  const rozet = (t: { name: string; color: string | null; icon: string | null } | null) => (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs" style={{ background: `${t?.color}22`, color: t?.color ?? undefined }}>
      <span className="material-icons text-[14px]">{t?.icon}</span><span>{t?.name}</span>
    </span>
  );
  const durum = (s: string, extra = "") => <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium${extra} ${STATUS_CLASS[s] ?? "bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-100"}`}>{LEAVE_STATUS_LABEL[s] ?? s}</span>;
  return (
    <>
      <Crumbs items={[{ label: "Personeller", href: "/admin/users", muted: true }, { label: u.name, href: `/admin/users/${id}`, muted: true }, { label: "İzin Geçmişi" }]} />
      <div id="alert-container" className="mb-4" />
      <div className="space-y-4">
        <div className="bg-surface-0 border border-surface-200 rounded shadow-sm p-6">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h1 className="text-h2 font-semibold text-text-primary flex items-center"><i className="material-icons mr-2 text-[36px] leading-none text-brand-600 dark:text-brand-400" aria-hidden="true">beach_access</i> {u.name} — İzin Geçmişi</h1>
              <p className="text-text-muted mt-1 text-crm">{em?.e ?? ""}</p>
            </div>
            <Link href={`/admin/users/${id}`} className="text-crm text-text-secondary hover:underline">← Personel</Link>
          </div>
        </div>
        <div className="bg-surface-0 border border-surface-200 rounded shadow-sm p-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-caption mb-3">
            <div className="bg-surface-50 rounded border border-surface-200 p-3"><div className="text-text-muted">İşe Giriş</div><div className="font-semibold">{tarih(summary.hire_date) || "—"}</div></div>
            <div className="bg-surface-50 rounded border border-surface-200 p-3"><div className="text-text-muted">Hizmet Süresi</div><div className="font-semibold"><span>{summary.years_of_service ?? "—"}</span> yıl</div></div>
            <div className="bg-brand-50 dark:bg-brand-900/30 rounded border border-brand-500/30 p-3 md:col-span-2">
              <div className="text-brand-700 dark:text-brand-400 text-caption">Bu Yıl Yıllık İzin Hakkı (yasal)</div>
              <div className="font-bold text-xl text-brand-700 dark:text-brand-400"><span>{summary.current_entitlement ?? 0}</span> gün</div>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {summary.balances.map((b) => (
              <div key={b.leave_type_id} className="border border-surface-200 rounded p-3">
                <div className="flex items-center gap-2"><span className="material-icons text-[20px]" style={{ color: b.color }}>{b.icon}</span><span className="font-medium text-sm">{b.name}</span></div>
                <div className="mt-2 flex items-end justify-between">
                  <div><div className="text-2xl font-bold"><span>{b.remaining_days}</span></div><div className="text-caption text-text-muted">Kalan</div></div>
                  <div className="text-right text-caption text-text-muted"><div>Hak: <strong>{b.entitled_days}</strong></div><div>Kullanılan: <strong>{b.used_days}</strong></div></div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-surface-0 border border-surface-200 rounded shadow-sm overflow-hidden">
          <div className="sm:hidden divide-y divide-surface-200">
            {items.length === 0 && <div className="px-4 py-8 text-center text-text-muted text-sm">Kayıt yok.</div>}
            {items.map(({ r, t }) => (
              <div key={`m-${r.id}`} className="px-4 py-3">
                <div className="flex items-start justify-between gap-2">{rozet(t)}{durum(r.status, " shrink-0")}</div>
                <div className="mt-2 text-xs text-text-secondary"><span>{tarih(r.startDate) + " → " + tarih(r.endDate)}</span><span className="ml-2 font-semibold text-text-primary"><span>{gun(r.days)}</span> gün</span></div>
                <Link href={`/admin/leaves/${r.id}`} className="mt-2 inline-block text-brand-600 dark:text-brand-400 hover:underline text-sm py-1">Detay</Link>
              </div>
            ))}
          </div>
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-crm">
              <thead className="bg-surface-50 text-caption text-text-muted border-b border-surface-200">
                <tr><th className="text-left px-4 py-2">Tür</th><th className="text-left px-4 py-2">Tarih</th><th className="text-right px-4 py-2">Gün</th><th className="text-left px-4 py-2">Durum</th><th /></tr>
              </thead>
              <tbody className="divide-y divide-surface-200">
                {items.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-text-muted">Kayıt yok.</td></tr>}
                {items.map(({ r, t }) => (
                  <tr key={r.id} className="hover:bg-surface-50 transition-colors">
                    <td className="px-4 py-2">{rozet(t)}</td>
                    <td className="px-4 py-2 text-xs">{tarih(r.startDate) + " → " + tarih(r.endDate)}</td>
                    <td className="px-4 py-2 text-right font-semibold">{gun(r.days)}</td>
                    <td className="px-4 py-2">{durum(r.status)}</td>
                    <td className="px-4 py-2 text-right"><Link href={`/admin/leaves/${r.id}`} className="text-brand-600 dark:text-brand-400 hover:underline text-caption">Detay</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
