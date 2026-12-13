"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { AuditScope, UAItem, UAPage } from "@/lib/user-audit";

type M = { label: string; icon: string; iconCls: string };
const B = "text-brand-600 dark:text-brand-400";
const m = (label: string, icon: string, iconCls: string): M => ({ label, icon, iconCls });
/** Orijinal userAuditTable().actionMeta */
const MAP: Record<string, M> = {
  "role.assign": m("Rol Atadı", "shield", B), "role.remove": m("Rol Kaldırdı", "shield_off", "text-text-muted"), "role.create": m("Rol Oluşturdu", "add_moderator", B),
  "role.update": m("Rol Güncelledi", "edit", B), "role.delete": m("Rol Sildi", "delete", "text-danger-500"), "role.permissions.sync": m("Rol İzinlerini Düzenledi", "sync", "text-info-500"),
  "permission.create": m("İzin Oluşturdu", "verified_user", B), "permission.update": m("İzin Güncelledi", "edit", B), "permission.delete": m("İzin Sildi", "delete", "text-danger-500"),
  "user.permission.grant": m("Yetki Verdi", "add_moderator", "text-success-500"), "user.permission.revoke": m("Yetki Kaldırdı", "remove_moderator", "text-warning-500"),
  "user.permissions.bulk_update": m("Yetkileri Toplu Güncelledi", "tune", "text-info-500"),
  "user.toggle_status": m("Durumu Değiştirdi", "sync", "text-warning-500"), "user.role.change": m("Rol Değiştirdi", "swap_horiz", B),
  "user.company.remove": m("Firma Bağını Kaldırdı", "business", "text-warning-500"), "user.permission.remove_override": m("Yetki İstisnasını Kaldırdı", "rule", "text-warning-500"),
  "user.delete": m("Personel Sildi", "person_remove", "text-danger-500"), "user.create": m("Personel Oluşturdu", "person_add", "text-success-500"),
  "user.update": m("Personel Güncelledi", "edit", B), "user.password.reset": m("Şifre Sıfırladı", "key", "text-danger-500"),
  "user.company.assign": m("Firma Atadı", "business", B), "user.2fa.disable": m("2FA Kapattı", "lock_open", "text-warning-500"),
  "user.2fa.reset": m("2FA Sıfırladı", "phonelink_lock", "text-warning-500"), "user.2fa.enroll_forced": m("Zorunlu 2FA Kurulumunu Tamamladı", "phonelink_lock", "text-success-500"),
  "user.bulk.import": m("Toplu İçe Aktarım Yaptı", "upload", "text-info-500"),
  "user.departments.change": m("Departman Üyeliğini Değiştirdi", "groups", B), "department.members.removed": m("Departman Silindi (üyeler çıkarıldı)", "group_remove", "text-warning-500"),
  "user.wet_signature.update": m("Islak İmzayı Güncelledi", "draw", B), "user.wet_signature.delete": m("Islak İmzayı Sildi", "delete", "text-warning-500"),
  "setting.rapor_ikinci_onay_zorunlu": m("İkinci Onay Kuralını Değiştirdi", "rule", "text-danger-500"), "setting.rapor_revizyon_etiketi": m("Revizyon Etiketi Ayarını Değiştirdi", "rule", "text-danger-500"),
  "offer.create": m("Teklif Oluşturdu", "description", B), "offer.update": m("Teklif Güncelledi", "edit_note", B), "offer.delete": m("Teklif Sildi", "delete", "text-danger-500"),
  "offer.send": m("Teklifi E-posta Gönderdi", "send", "text-success-500"), "offer.status.change": m("Teklif Durumu Değiştirdi", "swap_horiz", "text-warning-500"),
  "offer.parasut.queued": m("Paraşüt'e Aktardı", "receipt_long", "text-info-500"),
  "work_order.create": m("İş Emri Oluşturdu", "assignment", "text-success-500"), "work_order.create_from_offer": m("Tekliften İş Emri Açtı", "assignment_turned_in", "text-success-500"),
  "work_order.update": m("İş Emri Güncelledi", "edit", B), "work_order.delete": m("İş Emri Sildi", "delete", "text-danger-500"),
  "company.create": m("Firma Oluşturdu", "business", "text-success-500"), "company.update": m("Firma Güncelledi", "business_center", B), "company.delete": m("Firma Sildi", "delete", "text-danger-500"),
  "company.force_delete": m("Firmayı Kalıcı Sildi", "delete_forever", "text-danger-500"), "company.restore": m("Firmayı Geri Aldı", "restore_from_trash", "text-success-500"),
  "company.toggle_status": m("Firma Durumunu Değiştirdi", "sync", "text-warning-500"), "company.user.assign": m("Firmaya Yetkili Ekledi", "person_add", "text-success-500"),
  "company.user.remove": m("Firmadan Yetkili Çıkardı", "person_remove", "text-warning-500"),
  "role.duplicate": m("Rolü Kopyaladı", "content_copy", "text-info-500"), "role.permission.add": m("Role Yetki Ekledi", "add_moderator", "text-success-500"),
  "role.permission.remove": m("Rolden Yetki Çıkardı", "remove_moderator", "text-warning-500"),
  "offer_template.create": m("Teklif Taslağı Oluşturdu", "post_add", "text-success-500"), "offer_template.update": m("Teklif Taslağı Güncelledi", "edit_note", B),
  "offer_template.delete": m("Teklif Taslağı Sildi", "delete", "text-danger-500"), "offer.regenerate_pdf": m("Teklif PDF'ini Yeniledi", "picture_as_pdf", "text-info-500"),
  "offer_calendar.renew_started": m("Yenileme Süreci Başlattı", "event_repeat", "text-info-500"), "offer_calendar.status_change": m("Yenileme Durumu Değiştirdi", "swap_horiz", "text-warning-500"),
  "device.create": m("Cihaz Ekledi", "precision_manufacturing", "text-success-500"), "device.update": m("Cihaz Güncelledi", "edit", B), "device.delete": m("Cihaz Sildi", "delete", "text-danger-500"),
  "maintenance.create": m("Bakım Kaydı Ekledi", "build", "text-success-500"), "maintenance.update": m("Bakım Kaydı Güncelledi", "build_circle", B), "maintenance.delete": m("Bakım Kaydı Sildi", "delete", "text-danger-500"),
  "schedule.create": m("Plan Oluşturdu", "event", "text-success-500"), "schedule.update": m("Plan Güncelledi", "edit_calendar", B), "schedule.delete": m("Plan Sildi", "event_busy", "text-danger-500"),
  "schedule_template.create": m("Plan Şablonu Oluşturdu", "library_add", "text-success-500"), "schedule_template.update": m("Plan Şablonu Güncelledi", "edit_note", B),
  "schedule_template.delete": m("Plan Şablonu Sildi", "delete", "text-danger-500"), "schedule_template.apply": m("Plan Şablonunu Uyguladı", "playlist_add_check", "text-info-500"),
  "vehicle.create": m("Araç Ekledi", "directions_car", "text-success-500"), "vehicle.update": m("Araç Güncelledi", "edit", B), "vehicle.delete": m("Araç Sildi", "delete", "text-danger-500"),
  "vehicle.arvento_device_assign": m("Araca Takip Cihazı Atadı", "sensors", "text-info-500"), "file.upload": m("Dosya Yükledi", "upload_file", "text-success-500"),
  "file.remove": m("Dosya Sildi", "delete", "text-danger-500"), "fuel.create": m("Yakıt Kaydı Ekledi", "local_gas_station", "text-success-500"),
  "fuel.delete": m("Yakıt Kaydı Sildi", "local_gas_station", "text-danger-500"), "log.create": m("Araç Kaydı Ekledi", "note_add", "text-success-500"), "log.delete": m("Araç Kaydı Sildi", "delete", "text-danger-500"),
  "module.subscribe": m("Modül Aboneliği Başlattı", "extension", "text-success-500"), "module.toggle_active": m("Modülü Açtı/Kapattı", "toggle_on", "text-warning-500"),
  "module.toggle_auto_renew": m("Modül Otomatik Yenilemeyi Değiştirdi", "autorenew", "text-warning-500"), "module.settings_update": m("Modül Ayarlarını Güncelledi", "tune", B),
  "invoice.pay": m("Fatura Ödemesi Kaydetti", "payments", "text-success-500"), "subscription.toggle_auto_renew": m("Abonelik Otomatik Yenilemeyi Değiştirdi", "autorenew", "text-warning-500"),
  impersonation_started: m("Firma Yetkilisi Portalına Girdi", "switch_account", "text-warning-500"), impersonation_stopped: m("Portal Oturumu Sona Erdi", "logout", "text-text-muted"),
};
const actionMeta = (a: string) => MAP[a] ?? { label: a, icon: "info", iconCls: "text-text-muted" };
const sureMetni = (sn: number) => { const dk = Math.max(1, Math.round((Number(sn) || 0) / 60)); if (dk < 60) return `${dk} dk`; const sa = Math.floor(dk / 60); return dk % 60 ? `${sa} sa ${dk % 60} dk` : `${sa} sa`; };
function subjectLabel(item: UAItem) {
  const data = ((item.after || item.before || {}) as Record<string, unknown>);
  const a = item.action;
  if (a.startsWith("impersonation_")) {
    const kim = (data.target_name as string) || (item.target_id ? `#${item.target_id}` : "—");
    if (a === "impersonation_stopped") { const sebep = data.end_reason_tr as string; const sure = Number(data.duration_sec) >= 60 ? ` · ${sureMetni(Number(data.duration_sec))}` : ""; return sebep ? `${kim} · ${sebep}${sure}` : kim; }
    return kim;
  }
  if (a.startsWith("offer.")) { const n = data.offer_number ?? data.number; return n ? `Teklif ${n}` : item.target_id ? `Teklif #${item.target_id}` : "—"; }
  if (a.startsWith("work_order.")) { const n = data.work_order_number ?? data.number; return n ? `İş Emri ${n}` : item.target_id ? `İş Emri #${item.target_id}` : "—"; }
  if (a.startsWith("user.")) return item.target_id ? `Personel #${item.target_id}` : "—";
  if (a.startsWith("role.")) return data.name ? `Rol: ${data.name}` : item.target_id ? `Rol #${item.target_id}` : "—";
  if (a.startsWith("permission.")) return data.slug ? `İzin: ${data.slug}` : item.target_id ? `İzin #${item.target_id}` : "—";
  if (a.startsWith("company.")) return data.name ? `Firma: ${data.name}` : item.target_id ? `Firma #${item.target_id}` : "—";
  return item.target_type && item.target_id ? `${item.target_type} #${item.target_id}` : "—";
}
const formatDateTime = (s: string) => (s ? new Date(s).toLocaleString("tr-TR", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" }) : "-");
const prettyJson = (o: unknown) => { if (o === null || o === undefined) return ""; try { return JSON.stringify(o, null, 2); } catch { return String(o); } };

const SCOPES: { k: AuditScope; icon: string; label: string; title: string }[] = [
  { k: "all", icon: "list", label: "Tüm işlemler", title: "Hem yaptığı işlemler hem hakkında yapılan değişiklikler" },
  { k: "actor", icon: "edit", label: "Yaptığı işlemler", title: "Bu kişinin kendi gerçekleştirdiği işlemler (teklif açma, iş emri oluşturma gibi)" },
  { k: "target", icon: "manage_accounts", label: "Hesabında yapılanlar", title: "Başkalarının bu kişinin hesabı üzerinde yaptığı değişiklikler (şifre sıfırlama, rol atama gibi)" },
];

/** Orijinal userAuditTable(): İşlem Geçmişi tablosu + detay modalı */
export function UserAuditTable({ initial, load }: { initial: UAPage; load: (scope: AuditScope, page: number) => Promise<UAPage> }) {
  const [res, setRes] = useState(initial);
  const [scope, setScope] = useState<AuditScope>("all");
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState<UAItem | null>(null);
  const go = async (s: AuditScope, page: number) => {
    setLoading(true);
    try { setRes(await load(s, page)); } catch { toast.error("İşlem geçmişi alınamadı; sayfayı yenileyin."); } finally { setLoading(false); }
  };
  useEffect(() => {
    if (!detail) return;
    document.body.style.overflow = "hidden";
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setDetail(null); };
    window.addEventListener("keydown", k);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", k); };
  }, [detail]);
  const items = res.data, p = res.pagination;
  const th = "text-left font-semibold text-text-secondary dark:text-text-secondary px-4 py-2.5";
  const pagerBtn = "inline-flex items-center gap-1 h-8 px-3 rounded text-crm font-medium bg-surface-0 text-text-secondary border border-surface-200 hover:bg-surface-100 hover:text-text-primary disabled:opacity-50 disabled:pointer-events-none dark:bg-surface-50 dark:border-surface-200 dark:text-text-secondary dark:hover:bg-surface-100 dark:hover:text-text-primary transition-colors duration-fast";
  return (
    <div>
      <div className="bg-surface-0 border border-surface-200 rounded shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-3 border-b border-surface-200 dark:border-surface-200 bg-surface-50 dark:bg-surface-100/40">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-caption text-text-secondary font-medium">Göster:</span>
              <div role="group" aria-label="Göster" className="flex max-w-full flex-wrap gap-px rounded border border-surface-200 bg-surface-200 overflow-hidden">
                {SCOPES.map((s) => (
                  <button key={s.k} type="button" title={s.title} aria-pressed={scope === s.k} onClick={() => { if (scope === s.k) return; setScope(s.k); go(s.k, 1); }}
                    className={`inline-flex items-center gap-1.5 text-caption font-medium px-3 min-h-8 whitespace-nowrap leading-none transition-colors ${scope === s.k ? "bg-brand-600 text-white hover:bg-brand-700 hover:text-white" : "bg-surface-0 text-text-secondary hover:bg-surface-100 hover:text-text-primary dark:bg-surface-50 dark:hover:bg-surface-100 dark:hover:text-text-primary"}`}>
                    <span className="material-icons text-[14px] leading-none" aria-hidden="true">{s.icon}</span> {s.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="text-caption text-text-secondary tabular-nums">
              {loading ? <span className="text-text-muted italic">Yükleniyor…</span> : <span> Toplam <span className="font-semibold text-text-primary dark:text-text-primary">{p.total}</span> kayıt </span>}
            </div>
          </div>
          <p className="mt-2 text-caption text-text-muted leading-snug">
            {scope === "all" && <span>Bu kişinin yaptığı tüm işlemler <strong>ve</strong> hesabı üzerinde başkalarının yaptığı değişiklikler birlikte listelenir.</span>}
            {scope === "actor" && <span>Sadece bu kişinin kendi gerçekleştirdiği işlemler: teklif/iş emri oluşturma, firma güncelleme, başkasına yetki verme gibi.</span>}
            {scope === "target" && <span>Sadece başkalarının bu kişinin hesabı üzerinde yaptığı değişiklikler: şifre sıfırlama, rol değiştirme, 2FA sıfırlama gibi.</span>}
          </p>
        </div>
        <div className="relative">
          {loading && <div className="absolute inset-0 z-10 flex items-center justify-center bg-surface-0/70 dark:bg-surface-50/70 backdrop-blur-[1px]"><span className="material-icons text-3xl text-text-muted animate-spin" aria-hidden="true">autorenew</span></div>}
          {!loading && items.length === 0 && (
            <div className="flex flex-col items-center justify-center text-center py-8 px-4" role="status" aria-live="polite">
              <div className="flex items-center justify-center w-16 h-16 rounded-lg mb-4 bg-surface-100 dark:bg-surface-50"><span aria-hidden="true" className="material-icons text-4xl text-text-muted dark:text-text-muted">history</span></div>
              <h3 className="text-body font-semibold text-text-primary dark:text-text-primary mb-1 max-w-xs">Kayıt yok</h3>
              <p className="text-crm text-text-secondary dark:text-text-secondary max-w-sm leading-relaxed mb-6">Seçili filtreye uygun bir işlem kaydı bulunamadı.</p>
            </div>
          )}
          {items.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-crm-cell">
                <thead><tr className="bg-surface-50 dark:bg-surface-100/40 border-b border-surface-200 dark:border-surface-200">
                  <th className={`${th} whitespace-nowrap w-44`}>Tarih</th><th className={th}>Eylem</th><th className={`${th} w-56`}>Konu</th><th className={`${th} w-44`}>Yapan</th>
                  <th className="text-right font-semibold text-text-secondary dark:text-text-secondary px-4 py-2.5 w-20">Detay</th>
                </tr></thead>
                <tbody className="divide-y divide-surface-200 dark:divide-surface-200">
                  {items.map((item) => {
                    const mm = actionMeta(item.action);
                    return (
                      <tr key={item.id} className="hover:bg-surface-50 dark:hover:bg-surface-100/30 transition-colors">
                        <td className="px-4 py-3 text-text-primary dark:text-text-primary whitespace-nowrap tabular-nums">{formatDateTime(item.created_at)}</td>
                        <td className="px-4 py-3"><div className="flex items-center gap-2">
                          <span className={`material-icons text-base shrink-0 ${mm.iconCls}`}>{mm.icon}</span>
                          <span className="text-text-primary dark:text-text-primary font-medium">{mm.label}</span>
                          {item.direction === "target" && scope === "all" && <span className="inline-flex items-center text-[10px] font-semibold tracking-wide uppercase px-1.5 py-0.5 rounded-sm bg-surface-100 text-text-secondary border border-surface-200 dark:bg-surface-100 dark:text-text-secondary dark:border-surface-200">Hakkında</span>}
                        </div></td>
                        <td className="px-4 py-3 text-text-secondary dark:text-text-secondary"><span className="font-mono text-[12px]">{subjectLabel(item)}</span></td>
                        <td className="px-4 py-3">{item.actor ? <span className="text-text-primary dark:text-text-primary">{item.actor.name}</span> : <span className="italic text-text-muted">Sistem</span>}</td>
                        <td className="px-4 py-3 text-right">
                          <button type="button" onClick={() => setDetail(item)} aria-label="Detayı görüntüle" className="inline-flex items-center justify-center w-8 h-8 rounded text-text-secondary hover:bg-surface-100 hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 dark:text-text-secondary dark:hover:bg-surface-100 dark:hover:text-text-primary transition-colors duration-fast">
                            <span className="material-icons text-lg">visibility</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        {p.total > 0 && (
          <div className="px-4 sm:px-5 py-3 border-t border-surface-200 dark:border-surface-200 bg-surface-50 dark:bg-surface-100/40 flex flex-wrap items-center justify-between gap-3 text-caption text-text-secondary">
            <div>Sayfa <span className="font-semibold text-text-primary dark:text-text-primary tabular-nums">{p.current_page}</span> <span className="text-text-muted mx-0.5">/</span> <span className="tabular-nums">{p.last_page}</span></div>
            <div className="flex gap-2">
              <button type="button" disabled={p.current_page <= 1} onClick={() => go(scope, p.current_page - 1)} className={pagerBtn}><span className="material-icons text-base" aria-hidden="true">chevron_left</span> Önceki</button>
              <button type="button" disabled={p.current_page >= p.last_page} onClick={() => go(scope, p.current_page + 1)} className={pagerBtn}>Sonraki <span className="material-icons text-base" aria-hidden="true">chevron_right</span></button>
            </div>
          </div>
        )}
      </div>
      {detail && (() => {
        const mm = actionMeta(detail.action);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="detail-title">
            <div className="absolute inset-0 bg-text-primary/50 backdrop-blur-sm" onClick={() => setDetail(null)} />
            <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col bg-surface-0 dark:bg-surface-50 border border-surface-200 dark:border-surface-200 rounded-lg shadow-lg overflow-hidden">
              <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-surface-200 dark:border-surface-200">
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`material-icons text-2xl shrink-0 ${mm.iconCls}`} aria-hidden="true">{mm.icon}</span>
                  <div className="min-w-0">
                    <h3 id="detail-title" className="text-body-sm font-semibold text-text-primary dark:text-text-primary truncate">{mm.label}</h3>
                    <p className="text-caption text-text-muted tabular-nums">{formatDateTime(detail.created_at)}</p>
                  </div>
                </div>
                <button type="button" onClick={() => setDetail(null)} aria-label="Kapat" className="shrink-0 inline-flex items-center justify-center w-8 h-8 rounded text-text-secondary hover:bg-surface-100 hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 dark:text-text-secondary dark:hover:bg-surface-100 dark:hover:text-text-primary transition-colors duration-fast">
                  <span className="material-icons text-lg" aria-hidden="true">close</span>
                </button>
              </div>
              <div className="overflow-y-auto px-5 py-4 space-y-4">
                <div className="space-y-4">
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-crm">
                    <div><dt className="text-caption text-text-muted uppercase tracking-wide font-medium">Yapan</dt><dd className="mt-0.5 text-text-primary dark:text-text-primary">{detail.actor ? <span>{detail.actor.name}</span> : <span className="italic text-text-muted">Sistem</span>}</dd></div>
                    <div><dt className="text-caption text-text-muted uppercase tracking-wide font-medium">Konu</dt><dd className="mt-0.5 text-text-primary dark:text-text-primary">{subjectLabel(detail)}</dd></div>
                    {detail.ip && <div><dt className="text-caption text-text-muted uppercase tracking-wide font-medium">IP Adresi</dt><dd className="mt-0.5 text-text-primary dark:text-text-primary font-mono text-[12px]">{detail.ip}</dd></div>}
                    <div><dt className="text-caption text-text-muted uppercase tracking-wide font-medium">Eylem Kodu</dt><dd className="mt-0.5 text-text-secondary font-mono text-[12px]">{detail.action}</dd></div>
                  </dl>
                  {(detail.before || detail.after) ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {!!detail.before && <div className="bg-danger-50 dark:bg-[var(--color-danger-bg)] border border-danger-500/30 dark:border-[var(--color-danger-border)] rounded-md p-3"><div className="text-caption font-semibold text-danger-700 dark:text-[var(--color-danger-text)] mb-1 uppercase tracking-wide">Önce</div><pre className="text-[11px] whitespace-pre-wrap text-text-primary dark:text-text-primary font-mono leading-relaxed">{prettyJson(detail.before)}</pre></div>}
                      {!!detail.after && <div className="bg-success-50 dark:bg-[var(--color-success-bg)] border border-success-500/30 dark:border-[var(--color-success-border)] rounded-md p-3"><div className="text-caption font-semibold text-success-700 dark:text-[var(--color-success-text)] mb-1 uppercase tracking-wide">Sonra</div><pre className="text-[11px] whitespace-pre-wrap text-text-primary dark:text-text-primary font-mono leading-relaxed">{prettyJson(detail.after)}</pre></div>}
                    </div>
                  ) : <p className="text-caption text-text-muted italic">Bu eylem için ek detay kaydedilmemiş.</p>}
                </div>
              </div>
              <div className="px-5 py-3 border-t border-surface-200 dark:border-surface-200 bg-surface-50 dark:bg-surface-100/40 flex justify-end">
                <button type="button" onClick={() => setDetail(null)} className="inline-flex items-center h-9 px-4 rounded text-crm font-medium bg-surface-100 text-text-primary border border-surface-200 hover:bg-surface-200 hover:text-text-primary dark:bg-surface-50 dark:border-surface-200 dark:text-text-primary dark:hover:bg-surface-100 dark:hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 transition-colors duration-fast">Kapat</button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
