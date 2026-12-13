"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { REPORT_RESULT, REPORT_STATUS } from "@/lib/report-status";
import { TextFilter, SelectFilter } from "@/components/ui/col-filter";
import { RowMenu, type MenuItem } from "@/components/ui/row-menu";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { SendModal } from "../work-orders/wo-bulk";
import { bulkStart, claimReport, deleteReports, rejectReports, releaseReports, reviseReport } from "./actions";
import { StartDialog } from "./start-dialog";
import { LabelProgressModal, startLabelDownload } from "@/components/ui/label-progress";

export type ReportRow = {
  id: number; no: string; created: string; product: string; serial: string | null; location: string | null; woId: number; woNo: string; company: string; companyId: number;
  assignee: string | null; assignedUserId: number | null; status: keyof typeof REPORT_STATUS; result: keyof typeof REPORT_RESULT; approverUserId: number | null;
  inspectorApproved: boolean; approved: boolean; esigned: boolean; sentAt: string | null; revised: boolean; defaultTemplateId: number | null; revisionNo: number;
};
type Perms = Record<"create" | "del" | "revise" | "release" | "approve" | "send" | "labels" | "qr" | "pdf" | "externalPdf", boolean>;

const STEPS = ["filling", "inspector_pending", "approver_pending", "completed"] as const;
export function ProcessSteps({ status }: { status: ReportRow["status"] }) {
  const idx = status === "pending" ? -1 : status === "rejected" ? 1 : STEPS.indexOf(status as (typeof STEPS)[number]);
  const st = REPORT_STATUS[status];
  return (
    <div className="flex items-center gap-2">
      <div className="flex gap-0.5">{STEPS.map((s, i) => <span key={s} className={cn("h-1.5 w-4 rounded-full", status === "rejected" && i === 1 ? "bg-danger" : i <= idx ? "bg-brand" : "bg-surface-2")} />)}</div>
      <span className={cn("badge", st.cls)}>{st.label}</span>
    </div>
  );
}

/** Orijinal süreç durumu rozeti */
const PILL: Record<ReportRow["status"], [string, string, string]> = {
  pending: ["Başlamadı", "bg-gray-100 text-gray-600", "radio_button_unchecked"],
  filling: ["Dolduruluyor", "bg-blue-100 text-blue-700", "edit_note"],
  inspector_pending: ["Muayeneci Onayı Bekliyor", "bg-amber-100 text-amber-700", "hourglass_top"],
  approver_pending: ["Onaylayıcı Onayı Bekliyor", "bg-orange-100 text-orange-700", "pending_actions"],
  completed: ["Tamamlandı", "bg-emerald-100 text-emerald-700", "task_alt"],
  rejected: ["Reddedildi", "bg-red-100 text-red-700", "block"],
};
const fmtCreated = (iso: string) => { const d = new Date(iso); const p = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
// Orijinal: 07.12.2026 15:20 (gün/ay iki haneli)
const fmtTr = (iso: string) => new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" }).format(new Date(iso)).replace(",", "");
const ON = { blue: "text-blue-600 bg-blue-50 ring-blue-200", green: "text-emerald-600 bg-emerald-50 ring-emerald-200", amber: "text-amber-500 bg-amber-50 ring-amber-200", red: "text-red-600 bg-red-50 ring-red-200", off: "text-gray-400 bg-gray-100 ring-gray-200" };

function Process({ r }: { r: ReportRow }) {
  const [label, cls, icon] = PILL[r.status];
  const filled = !["pending", "filling", "rejected"].includes(r.status);
  const steps: [string, string, string][] = [
    ["edit_note", filled ? ON.blue : ON.off, `Form: ${filled ? "dolduruldu" : r.status === "pending" ? "doldurulmadı" : "dolduruluyor"}`],
    ["how_to_reg", r.inspectorApproved ? ON.green : ON.off, `Muayeneci onayı: ${r.inspectorApproved ? "verildi" : "bekliyor"}`],
  ];
  if (r.approverUserId) steps.push(["verified_user", r.approved ? ON.green : ON.off, `Onaylayıcı onayı: ${r.approved ? "verildi" : "bekliyor"}`]);
  steps.push(r.result === "suitable" ? ["check_circle", ON.green, "Sonuç: Uygun"] : r.result === "conditional" ? ["warning", ON.amber, "Sonuç: Şartlı (küçük uygunsuzluk)"] : r.result === "unsuitable" ? ["cancel", ON.red, "Sonuç: Uygun değil"] : ["help_outline", ON.off, "Sonuç: belirlenmedi"]);
  steps.push(r.approved ? (r.esigned ? ["verified", ON.blue, "E-imzalı onay verildi"] : ["approval", ON.green, "Standart onay verildi (e-imzasız)"]) : ["draw", ON.off, "İmza/onay: bekliyor"]);
  steps.push(r.sentAt ? ["mark_email_read", ON.green, `Gönderildi · Son gönderim: ${fmtTr(r.sentAt)} · ${r.no}`] : r.revised && r.status === "completed" ? ["mark_email_unread", "text-amber-600 bg-amber-50 ring-amber-200", "Revize edildi, yeni hali gönderilmedi"] : ["mail_outline", ON.off, "Müşteriye gönderilmedi"]);
  return (
    <div className="flex flex-col items-center gap-1 px-2">
      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}><span className="material-icons text-[15px]">{icon}</span> {label}</span>
      <div className="inline-flex flex-wrap items-center justify-center gap-1">
        {steps.map(([ic, c, t]) => <span key={ic} title={t} className={`inline-flex h-[22px] w-[22px] items-center justify-center rounded-md ring-1 ring-inset ${c}`}><span className="material-icons text-[14px]">{ic}</span><span className="sr-only">{t}</span></span>)}
      </div>
    </div>
  );
}

function ProcessHelp() {
  const L: [string, string, string][] = [["edit_note", "text-blue-600", "Form dolduruldu"], ["how_to_reg", "text-emerald-600", "Muayeneci onayı"], ["verified_user", "text-emerald-600", "Onaylayıcı onayı"],
    ["check_circle", "text-emerald-600", "Sonuç: Uygun"], ["warning", "text-amber-500", "Sonuç: Şartlı (küçük uygunsuzluk)"], ["cancel", "text-red-600", "Sonuç: Uygun değil"], ["verified", "text-blue-600", "E-imzalı onay"],
    ["approval", "text-emerald-600", "Standart onay (e-imzasız)"], ["mark_email_read", "text-emerald-600", "Müşteriye gönderildi"], ["mark_email_unread", "text-amber-600", "Revize edildi, yeni hali gönderilmedi"]];
  return (
    <span className="group relative inline-flex items-center gap-1">Süreç Durumu
      <button type="button" className="inline-flex rounded-full text-text-muted"><span className="material-icons text-[15px]">help_outline</span></button>
      <span className="absolute right-0 top-full z-30 mt-1 hidden w-64 space-y-1.5 rounded-lg border border-surface-200 bg-surface-0 p-3 text-left text-xs font-normal normal-case text-text-secondary shadow-lg group-focus-within:block group-hover:block">
        <span className="block text-text-muted">Simgeler her satırda aynı sırada durur. Her kutucuk bir aşamadır. Renkli: tamamlandı · Gri: henüz değil. Raporda olmayan adım (ör. onaylayıcı atanmamışsa) hiç gösterilmez.</span>
        {L.map(([i, c, t]) => <span key={i} className="flex items-center gap-2"><span className={`material-icons text-[16px] ${c}`}>{i}</span>{t}</span>)}
      </span>
    </span>
  );
}

export function ReportTable({ rows, view, userId, perms }: { rows: ReportRow[]; view: string; userId: number; perms: Perms }) {
  const router = useRouter();
  const [sel, setSel] = useState<number[]>([]);
  const [pending, start] = useTransition();
  const [startFor, setStartFor] = useState<ReportRow | null>(null);
  const [sendIds, setSendIds] = useState<number[] | null>(null);
  const [delIds, setDelIds] = useState<number[] | null>(null);
  const [bulkMenu, setBulkMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: Event) => { const d = (e as CustomEvent).detail as { kind: string; id: number }; const r = rows.find((x) => x.id === d.id); if (!r) return;
      if (d.kind === "labels" || d.kind === "qr") startLabelDownload(d.kind, [r.id]); else if (d.kind === "send") setSendIds([r.id]); else if (d.kind === "start") start(async () => { if (r.assignedUserId == null) await claimReport(r.id); setStartFor(r); }); };
    window.addEventListener("report-row", h); return () => window.removeEventListener("report-row", h);
  }, [rows]);
  useEffect(() => {
    if (!bulkMenu) return;
    const h = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setBulkMenu(false); };
    document.addEventListener("mousedown", h); return () => document.removeEventListener("mousedown", h);
  }, [bulkMenu]);
  const all = rows.length > 0 && rows.every((r) => sel.includes(r.id));
  const run = (f: () => Promise<{ ok?: boolean; message?: string; error?: string } | void>) => start(async () => {
    const r = await f(); setBulkMenu(false);
    if (r) { if (r.ok) toast.success(r.message ?? "Tamamlandı."); else toast.error(r.error ?? r.message ?? "İşlem başarısız."); }
    setSel([]); router.refresh();
  });
  const menu = (r: ReportRow): MenuItem[] => {
    const assigned = r.assignedUserId != null, mine = r.assignedUserId === userId;
    const it: MenuItem[] = [
      { href: `/admin/reports/${r.id}`, icon: "visibility", label: "Detay", color: "text-blue-700" },
      { href: `/admin/reports/${r.id}/history`, icon: "timeline", label: "İşlem Geçmişi", color: "text-slate-700", hover: "hover:bg-slate-50" },
    ];
    if (r.status === "completed" && perms.pdf) it.push({ href: `/admin/reports/${r.id}/download-pdf`, target: "_blank", icon: "picture_as_pdf", label: "PDF İndir", color: "text-purple-700", hover: "hover:bg-purple-50" });
    if (r.status === "completed" && perms.send) it.push({ kind: "event", event: "report-row", detail: { kind: "send", id: r.id }, icon: "send", label: "Müşteriye Gönder", color: "text-emerald-700", hover: "hover:bg-emerald-50" });
    if (perms.labels) it.push({ kind: "event", event: "report-row", detail: { kind: "labels", id: r.id }, icon: "label", label: "Etiket Yazdır", color: "text-indigo-700", hover: "hover:bg-indigo-50" });
    if (perms.qr) it.push({ kind: "event", event: "report-row", detail: { kind: "qr", id: r.id }, icon: "qr_code_2", label: "Karekod İndir", color: "text-slate-700", hover: "hover:bg-slate-50" });
    if (r.status === "completed" && perms.revise) it.push({ kind: "action", run: () => reviseReport(r.id), icon: "replay", label: "Revize Et", trail: "open_in_new", color: "text-orange-700", hover: "hover:bg-orange-50",
      confirm: { title: "Rapor revize edilsin mi?", text: "Raporun yeni bir revizyonu oluşturulur ve doldurma ekranı açılır. Mevcut rapor iptal edilmiş sayılır.", ok: "Revize Et" } });
    if (["filling", "rejected"].includes(r.status) && (mine || perms.del)) it.push({ href: `/admin/reports/${r.id}/form`, target: "_blank", icon: "edit_note", label: "Raporu Doldur", trail: "open_in_new", color: "text-blue-700" });
    if (r.status === "pending" && perms.create && (!assigned || mine || perms.del)) it.push({ kind: "event", event: "report-row", detail: { kind: "start", id: r.id }, icon: "play_circle", label: assigned ? "Başla" : "Üstlen ve Başla", color: "text-green-700", hover: "hover:bg-green-50" });
    if (assigned && perms.release && r.status !== "pending") it.push({ kind: "action", run: () => releaseReports([r.id]).then((x) => { router.refresh(); return x; }), icon: "logout", label: "Ayrıl", color: "text-yellow-700", hover: "hover:bg-yellow-50",
      confirm: { title: "Rapordan ayrılmak istiyor musunuz?", text: "Rapor havuza bırakılır; başka bir personel üstlenebilir.", ok: "Ayrıl" }, success: "Rapordan ayrıldınız." });
    if (perms.del) it.push({ kind: "action", danger: true, run: () => deleteReports([r.id]).then((x) => { router.refresh(); return x; }), icon: "delete", label: "Sil", confirm: { title: "Rapor silinsin mi?", text: `${r.no} silinecek. Atanmış karekod etiketi stoğa geri döner.`, ok: "Sil" }, success: "Rapor silindi." });
    return it;
  };
  const th = "px-2 py-3 text-left text-caption font-medium text-text-muted break-words";
  return (
    <>
      <LabelProgressModal />
      <div className="overflow-x-auto">
        <table className="rapor-liste-tablo w-full table-fixed xl:min-w-[980px]">
          <thead className="border-b border-surface-200 bg-surface-50">
            <tr>
              <th className="w-10 px-2 py-3 text-center lg:w-[4%]"><span className="sr-only">Seç</span><input type="checkbox" checked={all} onChange={() => setSel(all ? [] : rows.map((r) => r.id))} className="w-4 h-4 rounded border-surface-200 bg-surface-0 text-brand-600 focus:ring-2 focus:ring-brand-600 focus:ring-offset-0 cursor-pointer accent-brand-600" /></th>
              <th className={cn(th, "uppercase tracking-wider sm:px-4 lg:w-[11%] lg:px-2 lg:normal-case lg:tracking-normal")}>Rapor No</th>
              <th className={cn(th, "hidden w-[12%] lg:table-cell")}>Ürün/Hizmet</th>
              <th className={cn(th, "hidden w-[11%] lg:table-cell")}>Seri No / Yer</th>
              <th className={cn(th, "hidden w-[11%] lg:table-cell")}>İş Emri No</th>
              <th className={cn(th, "hidden w-[12%] lg:table-cell")}>Firma</th>
              <th className={cn(th, "hidden w-[12%] lg:table-cell")}>Atanan Kullanıcı</th>
              <th className={cn(th, "hidden text-center md:table-cell lg:w-[12%]")}><ProcessHelp /></th>
              <th className={cn(th, "w-32 text-center lg:w-[14%]")}>İşlemler</th>
            </tr>
            <tr className="hidden border-t border-surface-200 bg-surface-50/40 lg:table-row">
              <th className="px-2 py-2" />
              {(["no:Rapor no", "product:Ürün/hizmet", "serial:Seri no", "wo:İş emri no", "company:Firma", "assignee:Atanan"] as const).map((x) => { const [n, p] = x.split(":"); return <th key={n} className="px-1 py-2 align-top"><TextFilter v2 name={n} placeholder={p} /></th>; })}
              <th className="px-1 py-2 align-top text-center"><SelectFilter v2 name="status" all="Tüm Süreçler" options={[{ value: "draft", label: "Taslak / Dolduruluyor" }, { value: "pending_inspector", label: "Muayeneci Onayı Bekliyor" }, { value: "pending_approver", label: "Onaylayıcı Onayı Bekliyor" }, { value: "approved", label: "Tamamlandı" }, { value: "rejected", label: "Reddedildi" }]} /></th>
              <th className="px-2 py-2" />
            </tr>
          </thead>
          <tbody id="reports-container" className={cn("bg-surface-0 divide-y divide-surface-200", !rows.length && "hidden")}>

            {rows.map((r) => {
              const assigned = r.assignedUserId != null, mine = r.assignedUserId === userId;
              const btn = "inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-semibold";
              let action: React.ReactNode = <Link href={`/admin/reports/${r.id}`} title="Detay" className={cn(btn, "border border-gray-300 text-text-secondary hover:bg-surface-50")}><span className="material-icons text-[15px]">visibility</span>Detay</Link>;
              if (r.status === "pending" && perms.create && (!assigned || mine || perms.del)) action = <button type="button" disabled={pending} onClick={() => start(async () => { if (!assigned) await claimReport(r.id); setStartFor(r); })} className={cn(btn, "bg-green-600 text-white hover:bg-green-700")}><span className="material-icons text-[15px]">play_circle</span>Başla</button>;
              else if (["filling", "rejected"].includes(r.status) && (mine || perms.del)) action = <Link href={`/admin/reports/${r.id}/form`} className={cn(btn, "bg-blue-600 text-white hover:bg-blue-700")}><span className="material-icons text-[15px]">edit_note</span>Doldur</Link>;
              return (
                <tr key={r.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-2 sm:px-4 py-3 text-center align-middle"><input type="checkbox" checked={sel.includes(r.id)} onChange={(e) => setSel((s) => (e.target.checked ? [...s, r.id] : s.filter((x) => x !== r.id)))} className="row-checkbox w-4 h-4 rounded border-surface-200 bg-surface-0 text-brand-600 focus:ring-2 focus:ring-brand-600 focus:ring-offset-0 cursor-pointer accent-brand-600" /></td>
                  <td className="px-2 py-3 sm:px-4 lg:px-2"><div className="flex min-w-0 items-center">
                    <span className="material-icons mr-2 hidden flex-shrink-0 text-[20px] text-blue-600 sm:block">description</span>
                    <div className="min-w-0"><span className="text-crm font-medium text-text-primary block break-all lg:truncate">{r.no}</span>
                      <div className="text-[10px] font-bold uppercase text-text-muted">{fmtCreated(r.created)}</div>
                      <div className="mt-1 space-y-0.5 text-[11px] text-text-secondary lg:hidden"><div className="line-clamp-2 break-words font-medium text-text-primary">{r.product}</div><div className="line-clamp-2 break-words">{r.company}</div><div>İş emri: {r.woNo}</div><div className="truncate">Atanan: {r.assignee ?? "-"}</div><div className="pt-1 md:hidden"><Process r={r} /></div></div>
                    </div></div></td>
                  <td className="hidden px-2 py-3 lg:table-cell"><span className="line-clamp-2 break-words text-sm text-gray-900 dark:text-text-primary" title={r.product}>{r.product}</span></td>
                  <td className="hidden px-2 py-3 lg:table-cell">{r.serial || r.location ? <><span className="text-sm font-medium text-text-primary line-clamp-2 break-words" title={r.serial ?? "-"}>{r.serial ?? "-"}</span>{r.location && <span className="text-[11px] text-text-muted line-clamp-2 break-words" title={r.location}>{r.location}</span>}</> : <span className="text-sm text-gray-500">-</span>}</td>
                  <td className="hidden px-2 py-3 lg:table-cell"><Link href={`/admin/work-orders/${r.woId}`} className="line-clamp-2 break-words text-sm text-brand-600 hover:underline">{r.woNo}</Link></td>
                  <td className="hidden px-2 py-3 lg:table-cell"><Link href={`/admin/companies/${r.companyId}`} className="line-clamp-2 break-words text-sm text-brand-600 hover:underline" title={r.company}>{r.company}</Link></td>
                  <td className="hidden px-2 py-3 lg:table-cell"><span className="line-clamp-2 break-words text-sm text-gray-900 dark:text-text-primary">{r.assignee ?? "-"}</span></td>
                  <td className="hidden px-2 py-3 md:table-cell"><Process r={r} /></td>
                  <td className="px-1 py-3 sm:px-4 lg:px-2"><div className="flex items-center justify-center gap-1">{action}<RowMenu variant="wo" items={menu(r)} /></div></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {/* Orijinal #empty-state: tablonun altında, tbody gizli */}
      {rows.length === 0 && <div id="empty-state" className="px-6 py-12 text-center">
                <span className="material-icons text-5xl text-gray-400" aria-hidden="true">fact_check</span>
                <h3 className="mt-2 text-crm font-medium text-text-primary">Rapor bulunamadı</h3>
                <p className="mt-1 text-crm text-text-muted">Arama kriterlerinize uygun rapor bulunamadı.</p>
              </div>}

      {sel.length > 0 && (
        <div className="fixed bottom-6 left-1/2 z-[9998] -translate-x-1/2">
          <div ref={menuRef} className="relative flex items-center gap-2 rounded-2xl border border-gray-200 bg-white px-4 py-2.5 shadow-2xl dark:bg-surface-0">
            <div className="flex items-center gap-2 border-r border-gray-200 pr-3">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100"><span className="material-icons text-[14px] text-blue-600">check_box</span></div>
              <span className="whitespace-nowrap text-sm font-semibold text-blue-700">{sel.length} seçildi</span>
            </div>
            <button type="button" onClick={() => setBulkMenu(!bulkMenu)} className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-1.5 text-sm font-semibold text-rose-600 hover:bg-rose-100"><span className="material-icons text-base">add</span> Toplu İşlemler</button>
            <button type="button" onClick={() => setSel([])} className="inline-flex items-center gap-1 rounded-xl bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-500 hover:bg-gray-200"><span className="material-icons text-base">close</span> İptal</button>
            {bulkMenu && (
              <div className="absolute bottom-full left-1/2 mb-2 w-48 -translate-x-1/2 rounded-md border border-gray-200 bg-white py-1 shadow-xl dark:bg-surface-0">
                {perms.labels && <button type="button" onClick={() => { setBulkMenu(false); startLabelDownload("labels", sel); }} className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-indigo-700 hover:bg-indigo-50"><span className="material-icons text-base">label</span>Etiket İndir</button>}
                {perms.labels && <a href={`/admin/reports/quick-label?tur=reports&ids=${sel.join(",")}`} className="flex items-center gap-2 px-3 py-1.5 text-sm text-indigo-700 hover:bg-indigo-50"><span className="material-icons text-base">bolt</span>Hızlı Etiket</a>}
                {perms.qr && <button type="button" onClick={() => { setBulkMenu(false); startLabelDownload("qr", sel); }} className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-slate-700 hover:bg-slate-50"><span className="material-icons text-base">qr_code_2</span>Karekod İndir</button>}
                {perms.send && <button type="button" onClick={() => { setBulkMenu(false); setSendIds(sel); }} className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-emerald-700 hover:bg-emerald-50"><span className="material-icons text-base">send</span>Müşteriye Gönder</button>}
                <div className="my-1 border-t border-gray-100" />
                {perms.create && <button type="button" disabled={pending} onClick={() => run(() => bulkStart(sel))} className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-blue-700 hover:bg-blue-50"><span className="material-icons text-base">play_arrow</span>Toplu Başlat</button>}
                {perms.release && <button type="button" disabled={pending} onClick={() => run(() => releaseReports(sel))} className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-yellow-700 hover:bg-yellow-50"><span className="material-icons text-base">logout</span>Toplu Ayrıl</button>}
                {perms.del && <button type="button" onClick={() => { setBulkMenu(false); setDelIds(sel); }} className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-red-600 hover:bg-red-50"><span className="material-icons text-base">delete</span>Toplu Sil</button>}
              </div>
            )}
          </div>
        </div>
      )}
      {startFor && <StartDialog report={startFor} canPdf={perms.externalPdf} onClose={() => setStartFor(null)} />}
      {sendIds && <SendModal reports ids={sendIds} title="Müşteriye Gönder" onClose={(ok) => { setSendIds(null); if (ok) { setSel([]); router.refresh(); } }} />}
      <AlertDialog open={!!delIds} tone="danger" title={`${delIds?.length ?? 0} rapor silinsin mi?`} text="Silinen raporlar listeden kalkar; atanmış karekod etiketleri stoğa geri döner." ok="Sil" cancel="Vazgeç" busy={pending}
        onOk={() => { const ids = delIds!; setDelIds(null); run(() => deleteReports(ids)); }} onCancel={() => setDelIds(null)} />
    </>
  );
}

export function RejectDialog({ ids, onDone }: { ids: number[]; onDone: (msg?: string, ok?: boolean) => void }) {
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => onDone()}>
      <div className="card w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
        <h2 className="mb-3 font-semibold">{ids.length > 1 ? `${ids.length} raporu reddet` : "Raporu reddet"}</h2>
        <label className="label" htmlFor="reason">Ret gerekçesi <span className="text-danger">*</span></label>
        <textarea id="reason" rows={3} className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
        {err && <p className="mt-1 text-xs text-danger">{err}</p>}
        <p className="mt-2 text-xs text-muted">Gerekçe rapor sahibine bildirilir ve geçmişe yazılır.</p>
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn-secondary" onClick={() => onDone()}>Vazgeç</button>
          <button className="btn-danger" disabled={pending} onClick={() => start(async () => { const r = await rejectReports(ids, reason); if (r.error) setErr(r.error); else onDone(r.message, true); })}>Reddet</button>
        </div>
      </div>
    </div>
  );
}
