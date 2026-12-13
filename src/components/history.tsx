import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { OFFER_STATUS } from "@/lib/offer-status";
import { formatDateTime } from "@/lib/utils";

export const ENTITY: Record<string, string> = {
  offer: "Teklif", work_order: "İş emri", company: "Firma", report: "Rapor", user: "Kullanıcı", device: "Cihaz", vehicle: "Araç",
  product: "Hizmet", department: "Departman", isg_contract: "Sözleşme", documentation: "Doküman", offer_template: "Teklif taslağı", role: "Rol", company_user: "Yetkili",
};
export type Ev = { icon: string; bg: string; fg: string; title: (e: string) => string; note?: string };
export const EV: Record<string, Ev> = {
  created: { icon: "add_circle", bg: "bg-slate-100", fg: "text-slate-600", title: (e) => `${e} oluşturuldu` },
  updated: { icon: "edit", bg: "bg-amber-100", fg: "text-amber-600", title: (e) => `${e} düzenlendi` },
  deleted: { icon: "delete", bg: "bg-red-100", fg: "text-red-600", title: (e) => `${e} silindi` },
  status_changed: { icon: "swap_horiz", bg: "bg-slate-100", fg: "text-slate-600", title: () => "Durum değişti" },
  email_sent: { icon: "send", bg: "bg-blue-100", fg: "text-blue-600", title: () => "E-posta gönderildi", note: "Gönderim yapıldı. Alıcının e-postayı açtığı anlamına gelmez." },
  email_opened: { icon: "drafts", bg: "bg-amber-100", fg: "text-amber-600", title: () => "E-posta açıldı (yaklaşık)", note: "YAKLAŞIK: e-posta istemcileri görselleri önceden yükleyebilir." },
  link_clicked: { icon: "ads_click", bg: "bg-emerald-100", fg: "text-emerald-600", title: () => "E-postadaki bağlantıya tıklandı", note: "KESİN: müşteri e-postadaki bağlantıya tıklayıp teklifi açtı." },
  viewed: { icon: "visibility", bg: "bg-emerald-100", fg: "text-emerald-600", title: (e) => `${e} görüntülendi`, note: "Teklif sayfası açıldı (yer imi, iletilen bağlantı veya yenileme)." },
  downloaded: { icon: "download", bg: "bg-indigo-100", fg: "text-indigo-600", title: (e) => `${e} indirildi` },
  pdf_opened: { icon: "picture_as_pdf", bg: "bg-indigo-100", fg: "text-indigo-600", title: () => "PDF açıldı" },
  approved: { icon: "verified", bg: "bg-green-100", fg: "text-green-700", title: (e) => `${e} ONAYLANDI` },
  rejected: { icon: "block", bg: "bg-red-100", fg: "text-red-700", title: (e) => `${e} REDDEDİLDİ` },
  work_order_created: { icon: "assignment_turned_in", bg: "bg-teal-100", fg: "text-teal-600", title: () => "İş emri açıldı", note: "Teklif işe dönüştü — satış hunisinin son adımı." },
  cancelled: { icon: "block", bg: "bg-red-100", fg: "text-red-600", title: (e) => `${e} iptal edildi` },
  login: { icon: "login", bg: "bg-blue-100", fg: "text-blue-600", title: () => "Giriş yapıldı" },
  login_failed: { icon: "gpp_bad", bg: "bg-red-100", fg: "text-red-600", title: () => "Hatalı giriş denemesi" },
  password_changed: { icon: "key", bg: "bg-amber-100", fg: "text-amber-600", title: () => "Şifre değiştirildi" },
  permissions_updated: { icon: "admin_panel_settings", bg: "bg-purple-100", fg: "text-purple-600", title: () => "İzinler güncellendi" },
  role_changed: { icon: "manage_accounts", bg: "bg-purple-100", fg: "text-purple-600", title: () => "Rol değiştirildi" },
  branch_created: { icon: "add_business", bg: "bg-blue-100", fg: "text-blue-600", title: () => "Şube eklendi" },
  branch_updated: { icon: "store", bg: "bg-amber-100", fg: "text-amber-600", title: () => "Şube güncellendi" },
  branch_deleted: { icon: "store", bg: "bg-red-100", fg: "text-red-600", title: () => "Şube silindi" },
  contact_created: { icon: "person_add", bg: "bg-blue-100", fg: "text-blue-600", title: () => "Yetkili eklendi" },
  impersonated: { icon: "switch_account", bg: "bg-purple-100", fg: "text-purple-600", title: () => "Portalına giriş yapıldı" },
  file_uploaded: { icon: "upload_file", bg: "bg-blue-100", fg: "text-blue-600", title: () => "Dosya yüklendi" },
  file_deleted: { icon: "folder_delete", bg: "bg-red-100", fg: "text-red-600", title: () => "Dosya silindi" },
  deactivated: { icon: "toggle_off", bg: "bg-slate-100", fg: "text-slate-600", title: (e) => `${e} pasife alındı` },
};
/** Rapor kayıtlarına özgü olaylar (orijinal rapor işlem geçmişi) */
const REPORT_EV: Record<string, Ev> = {
  created: { icon: "add_circle", bg: "bg-slate-100", fg: "text-slate-600", title: () => "Rapor oluşturuldu" },
  started: { icon: "play_circle", bg: "bg-blue-100", fg: "text-blue-600", title: () => "Doldurulmaya başlandı" },
  draft_saved: { icon: "save", bg: "bg-slate-100", fg: "text-slate-600", title: () => "Taslak kaydedildi" },
  completed: { icon: "task_alt", bg: "bg-indigo-100", fg: "text-indigo-600", title: () => "Muayene tamamlandı" },
  approved: { icon: "verified", bg: "bg-green-100", fg: "text-green-700", title: () => "Onaylandı" },
  rejected: { icon: "block", bg: "bg-red-100", fg: "text-red-700", title: () => "Reddedildi" },
  email_sent: { icon: "send", bg: "bg-green-100", fg: "text-green-700", title: () => "Müşteriye gönderildi" },
  claimed: { icon: "pan_tool", bg: "bg-blue-100", fg: "text-blue-600", title: () => "Rapor üstlenildi" },
  released: { icon: "logout", bg: "bg-yellow-100", fg: "text-yellow-700", title: () => "Rapordan ayrıldı" },
  revised: { icon: "replay", bg: "bg-orange-100", fg: "text-orange-600", title: () => "Revize edildi" },
  label_assigned: { icon: "label", bg: "bg-indigo-100", fg: "text-indigo-600", title: () => "Karekod etiketi atandı" },
  external_pdf_uploaded: { icon: "upload_file", bg: "bg-blue-100", fg: "text-blue-600", title: () => "Harici PDF yüklendi" },
  updated: { icon: "edit", bg: "bg-amber-100", fg: "text-amber-600", title: () => "Rapor düzenlendi" },
  deleted: { icon: "delete", bg: "bg-red-100", fg: "text-red-600", title: () => "Rapor silindi" },
};
const RESULT_LBL: Record<string, string> = { suitable: "Uygun", conditional: "Şartlı uygun", unsuitable: "Uygun değil" };
export const AFTER = ["link_clicked", "viewed", "approved", "rejected"];
export const AFTER_LBL: Record<string, string> = { link_clicked: "Tıklandı", viewed: "Görüntülendi", approved: "Onaylandı", rejected: "Reddedildi" };
export const statusLabel = (entity: string, v: unknown) => (entity === "offer" ? OFFER_STATUS[v as keyof typeof OFFER_STATUS]?.label : undefined) ?? String(v ?? "—");
const short = (d: Date) => `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

export async function historyRows(tenantId: number, entityType: string, entityId: number) {
  const rows = await db.select({ log: schema.auditLogs, actor: schema.users.name }).from(schema.auditLogs)
    .leftJoin(schema.users, eq(schema.users.id, schema.auditLogs.actorUserId))
    .where(and(eq(schema.auditLogs.tenantId, tenantId), eq(schema.auditLogs.entityType, entityType), eq(schema.auditLogs.entityId, entityId)))
    .orderBy(desc(schema.auditLogs.createdAt)).limit(300);
  // art arda aynı kişinin düzenlemeleri tek satırda birleşir ("3 kez")
  const out: { log: (typeof rows)[number]["log"]; actor: string | null; times: number; changed: Set<string> }[] = [];
  for (const r of rows) {
    const prev = out[out.length - 1];
    const ch = (r.log.meta as { changed?: string[] } | null)?.changed ?? (r.log.action === "updated" ? Object.keys((r.log.after ?? {}) as object) : []);
    if (prev && r.log.action === "updated" && prev.log.action === "updated" && prev.log.actorUserId === r.log.actorUserId) { prev.times++; ch.forEach((c) => prev.changed.add(c)); continue; }
    out.push({ ...r, times: 1, changed: new Set(ch) });
  }
  return out;
}

/** Bir kaydın işlem geçmişi — orijinal zaman çizelgesi görünümü */
export async function History({ tenantId, entityType, entityId, fullHref, rows: given, bare }: {
  tenantId: number; entityType: string; entityId: number; fullHref?: string; rows?: Awaited<ReturnType<typeof historyRows>>; bare?: boolean;
}) {
  const rows = given ?? await historyRows(tenantId, entityType, entityId);
  const ent = ENTITY[entityType] ?? "Kayıt";
  return (
    <div className={bare ? undefined : "rounded-lg bg-surface-0 p-6 shadow"}>
      {fullHref !== undefined && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-base font-semibold text-text-primary"><span className="material-icons text-[20px] text-brand-600">history</span> İşlem Geçmişi <span className="text-xs font-normal text-text-muted">{rows.length} kayıt</span></h3>
          {fullHref && <Link href={fullHref} className="inline-flex items-center gap-1.5 rounded border border-surface-200 px-3 py-1.5 text-xs font-medium text-text-secondary hover:bg-surface-50"><span className="material-icons text-[15px]">open_in_full</span> Tam sayfa aç</Link>}
        </div>
      )}
      {rows.length === 0 ? <p className="py-8 text-center text-sm text-text-muted">Henüz kayıt yok.</p> : (
        <ol className="relative ms-4 border-s-2 border-surface-200">
          {rows.map(({ log, actor, times, changed }, idx) => {
            const ev = (entityType === "report" ? REPORT_EV[log.action] : undefined) ?? EV[log.action] ?? { icon: "radio_button_checked", bg: "bg-slate-100", fg: "text-slate-600", title: () => log.action };
            const meta = (log.meta ?? {}) as { recipients?: string[]; workOrderId?: number; no?: string; note?: string; email?: string; names?: string[]; reason?: string; version?: number; template?: number | string; result?: string; appVersion?: string };
            const rep = entityType === "report";
            const extra: string[] = rep ? [
              ...(log.action === "started" && meta.version ? [`Şablon sürümü ${meta.version}`] : []),
              ...(log.action === "completed" && meta.result ? [`Sonuç: ${RESULT_LBL[meta.result] ?? meta.result}`] : []),
              ...(meta.appVersion ? [`Sürüm ${meta.appVersion}`] : []),
              ...(log.action === "email_sent" && meta.recipients ? meta.recipients : []),
            ] : [];
            const before = (log.before ?? {}) as Record<string, unknown>, after = (log.after ?? {}) as Record<string, unknown>;
            const customer = log.actorType === "customer";
            const who = customer ? "Müşteri" : actor ?? log.actorLabel ?? "Sistem";
            const later = log.action === "email_sent" ? AFTER.map((a) => rows.slice(0, idx).reverse().find((x) => x.log.action === a)).filter((x) => !!x) : [];
            return (
              <li key={log.id} className="mb-7 ms-8 last:mb-0">
                <span className={`absolute -start-[19px] flex h-9 w-9 items-center justify-center rounded-full ring-4 ring-surface-0 ${ev.bg}`}><span className={`material-icons text-[18px] ${ev.fg}`}>{ev.icon}</span></span>
                <div className="rounded border border-surface-200 bg-surface-50 px-4 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-text-primary">{ev.title(ent)}
                      {times > 1 && <span className="rounded-full bg-surface-200 px-1.5 py-0.5 text-[11px] font-normal text-text-secondary">{times} kez</span>}</h3>
                    <time className="flex flex-shrink-0 items-center gap-1 text-xs text-text-muted"><span className="material-icons text-[13px]">schedule</span> {formatDateTime(log.createdAt)}</time>
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
                    <span className="inline-flex items-center gap-1"><span className="material-icons text-[13px]">{customer ? "business" : "person"}</span><span className="font-medium text-text-secondary">{who}</span></span>
                    {customer && (log.actorLabel || meta.email) && <><span className="text-gray-300">·</span><span>{meta.email ?? log.actorLabel}</span></>}
                    {log.ip && !rep && <><span className="text-gray-300">·</span><span className="font-mono text-[11px]">{log.ip}</span></>}
                    {extra.map((x) => <span key={x} className="contents"><span className="text-gray-300">·</span><span className="font-mono text-[11px]">{x}</span></span>)}
                    {log.action === "status_changed" && <><span className="text-gray-300">·</span><span>{statusLabel(entityType, before.status)} → {statusLabel(entityType, after.status)}</span></>}
                  </p>
                  {meta.recipients && !rep && <p className="mt-1.5 text-xs text-text-secondary"><span className="text-text-muted">Alıcı:</span> {meta.recipients.join(", ")}</p>}
                  {later.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded border border-surface-200 bg-surface-0 px-2.5 py-1.5 text-xs">
                      <span className="text-text-muted">Sonrasında:</span>
                      {later.map((x) => { const e = EV[x.log.action]; return (
                        <span key={x.log.id} className={`inline-flex items-center gap-1 ${e.fg}`}><span className="material-icons text-[13px]">{e.icon}</span><span className="font-medium">{AFTER_LBL[x.log.action]}</span><span className="text-text-muted">{short(x.log.createdAt)}</span></span>); })}
                    </div>
                  )}
                  {meta.workOrderId && <Link href={`/admin/work-orders/${meta.workOrderId}`} className="mt-1.5 inline-flex items-center gap-1 text-xs text-brand-600 hover:underline"><span className="material-icons text-[13px]">open_in_new</span> {meta.no}</Link>}
                  {changed.size > 0 && <p className="mt-1.5 text-xs text-text-secondary">Değişen: {[...changed].join(", ")}</p>}
                  {meta.names && <p className="mt-1.5 text-xs text-text-secondary">{meta.names.join(", ")}</p>}
                  {meta.reason && <p className="mt-1.5 text-xs text-text-secondary">Neden: {meta.reason}</p>}
                  {meta.note && <p className="mt-1.5 text-xs text-text-secondary">Not: {meta.note}</p>}
                  {ev.note && entityType === "offer" && <p className="mt-1.5 text-[11px] italic text-text-muted/80">{ev.note}</p>}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
