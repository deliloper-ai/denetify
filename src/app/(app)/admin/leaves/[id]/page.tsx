import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { leaveRequest } from "@/lib/leaves";

export const metadata = { title: "İzin Talebi" };

const STATUS: Record<string, string> = { pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-200", approved: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200", rejected: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200", cancelled: "bg-gray-100 text-gray-800 dark:bg-gray-900/40 dark:text-gray-200" };
const tr = (d: string | null | undefined) => (d ? `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}` : "-");
const trZ = (d: Date | string | null | undefined) => { if (!d) return "-"; const s = new Date(new Date(d).getTime() + 3 * 36e5).toISOString(); return `${tr(s.slice(0, 10))} ${s.slice(11, 16)}`; };
const gun = (n: number) => (n % 1 === 0 ? String(n) : String(n).replace(".", ","));

/** /admin/leaves/{id} — izin talebi ayrıntısı (listedeki "Detay" bağlantısı) */
export default async function Page({ params }: PageProps<"/admin/leaves/[id]">) {
  const user = await requirePerm("leaves.view_own", "leaves.manage");
  const r = await leaveRequest(user, Number((await params).id));
  if (!r) notFound();
  const satir = (k: string, v: React.ReactNode) => <div className="bg-surface-50 rounded-lg p-3 border border-surface-200"><div className="text-xs text-text-muted">{k}</div><div className="font-semibold text-text-primary">{v}</div></div>;
  return (
    <div className="space-y-4">
      <div className="bg-surface-0 border border-surface-200 shadow-sm rounded p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-h2 font-semibold text-text-primary flex items-center"><i className="material-icons mr-2 text-[36px] leading-none" style={{ color: r.leave_type.color ?? undefined }}>{r.leave_type.icon ?? "event"}</i> {r.leave_type.name}</h1>
            <p className="text-text-muted mt-1 text-sm">{r.user.name}{r.user.email ? ` — ${r.user.email}` : ""}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${STATUS[r.status] ?? ""}`}>{r.status_label}</span>
            <Link href="/admin/leaves" className="inline-flex items-center gap-1.5 border border-surface-200 rounded-lg px-4 py-2 text-sm text-text-secondary hover:bg-surface-100">← İzinler</Link>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          {satir("Tarih", `${tr(r.start_date)} → ${tr(r.end_date)}`)}
          {satir("Gün", <>{gun(r.days_count)}{r.half_day && <span className="text-[10px] text-amber-600 dark:text-amber-400 ml-1">½ {r.half_day_part === "am" ? "öğleden önce" : "öğleden sonra"}</span>}</>)}
          {satir("Departman", r.departman || "—")}
          {satir("Talep Tarihi", trZ(r.created_at))}
          {satir("Onaylayan", r.decided_by || "—")}
          {satir("Karar Tarihi", trZ(r.decided_at))}
        </div>
      </div>
      <div className="bg-surface-0 border border-surface-200 shadow-sm rounded p-6 space-y-3 text-sm">
        <div><div className="text-xs text-text-muted mb-1">Gerekçe</div><div className="text-text-primary whitespace-pre-line">{r.reason || "—"}</div></div>
        {r.status === "rejected" && <div><div className="text-xs text-text-muted mb-1">Red gerekçesi</div><div className="text-red-700 dark:text-red-300 whitespace-pre-line">{r.reject_reason || "—"}</div></div>}
        {r.file_id && <div><div className="text-xs text-text-muted mb-1">Belge</div><a href={`/files/${r.file_id}?inline=1`} target="_blank" className="text-blue-600 hover:underline dark:text-blue-400 inline-flex items-center gap-1"><span className="material-icons text-[16px]">attach_file</span> Belgeyi aç</a></div>}
      </div>
    </div>
  );
}
