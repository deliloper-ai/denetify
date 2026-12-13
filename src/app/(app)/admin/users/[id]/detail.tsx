"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import type { LeaveBalance } from "@/lib/leave-balance";
import { resetStaff2fa, staffAdjustLeaveBalance, staffLeaveBalance, toggleStaffStatus } from "../actions";
import { StaffPasswordModal } from "../list";

type Ask = { title: string; text: string; tone: "danger" | "warning" | "info"; ok: string; cancel: string; run: () => void };
const qa = "w-full flex items-center gap-2 px-3 py-2 text-crm text-text-secondary hover:bg-surface-100 rounded transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600";

/** Orijinal Personel Detayı — Hızlı İşlemler kutusu */
export function StaffQuickActions({ id, name, active }: { id: number; name: string; active: boolean }) {
  const router = useRouter();
  const [ask, setAsk] = useState<Ask | null>(null);
  const [pwd, setPwd] = useState(false);
  const toggle = () => {
    const pasif = active;
    setAsk({
      title: pasif ? "Hesabı pasife al?" : "Hesabı aktife al?", tone: pasif ? "warning" : "info", cancel: "Vazgeç",
      text: pasif ? "Personel hesabını pasife almak istediğinizden emin misiniz?" : "Personel hesabını aktife almak istediğinizden emin misiniz?",
      ok: pasif ? "Evet, pasife al" : "Evet, aktife al",
      run: async () => {
        try {
          const d = await toggleStaffStatus(id);
          if (d.success) { toast.success(d.data?.is_active ? "Personel hesabı başarıyla aktife alındı!" : "Personel hesabı başarıyla pasife alındı!"); router.refresh(); }
          else toast.error(d.message || "Durum değiştirilirken bir hata oluştu.");
        } catch { toast.error("Durum değiştirilirken bir hata oluştu."); }
      },
    });
  };
  const twofa = () => setAsk({
    title: "2FA Ayarını Sıfırla", tone: "warning", ok: "Evet, Sıfırla", cancel: "Vazgeç",
    text: `${name || "Kullanıcı"} iki adımlı doğrulama ayarı sıfırlanacak. Bir sonraki girişinde yeniden kurması gerekecek.`,
    run: async () => {
      try { const d = await resetStaff2fa(id); if (d.success) { toast.success(d.message || "2FA sıfırlandı."); router.refresh(); } else toast.error(d.message || "2FA sıfırlanamadı."); }
      catch { toast.error("Bağlantı hatası."); }
    },
  });
  return (
    <div className="p-4 bg-surface-50 rounded border border-surface-200 space-y-2">
      <h3 className="text-crm font-semibold text-text-primary flex items-center mb-3"><span aria-hidden="true" className="material-icons text-base mr-2 text-brand-600 dark:text-brand-400">bolt</span> Hızlı İşlemler</h3>
      <a id="permissions-btn" href={`/admin/users/${id}/permissions`} className="flex items-center gap-2 px-3 py-2 text-crm text-text-secondary hover:bg-surface-100 rounded transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"><span className="material-icons text-base" aria-hidden="true">vpn_key</span> İzinleri Yönet</a>
      <a id="audit-btn" href={`/admin/users/${id}/audit`} className="flex items-center gap-2 px-3 py-2 text-crm text-text-secondary hover:bg-surface-100 rounded transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"><span className="material-icons text-base" aria-hidden="true">history</span> İşlem Geçmişi</a>
      <button type="button" id="toggle-status-btn" onClick={toggle} className={qa}><span className="material-icons text-base" aria-hidden="true">power_settings_new</span> <span id="toggle-status-text">{active ? "Hesabı Pasife Al" : "Hesabı Aktife Al"}</span></button>
      <button type="button" id="reset-password-btn" onClick={() => setPwd(true)} className={qa}><span className="material-icons text-base" aria-hidden="true">lock_reset</span> Şifre Sıfırla</button>
      <button type="button" id="reset-2fa-btn" onClick={twofa} className={qa}><span className="material-icons text-base" aria-hidden="true">phonelink_lock</span> 2FA Sıfırla</button>
      {pwd && <StaffPasswordModal detail u={{ id, name }} onClose={() => setPwd(false)} />}
      <AlertDialog open={!!ask} tone={ask?.tone ?? "info"} title={ask?.title ?? ""} text={ask?.text ?? ""} ok={ask?.ok ?? "Onayla"} cancel={ask?.cancel ?? "İptal"}
        onOk={() => { const r = ask?.run; setAsk(null); r?.(); }} onCancel={() => setAsk(null)} />
    </div>
  );
}

/** Orijinal openAdjustBalanceModal() / renderAdjustModal() — "Bakiye Düzelt" */
export function AdjustBalanceButton({ id }: { id: number }) {
  const router = useRouter();
  const [sum, setSum] = useState<LeaveBalance | null>(null);
  const [vals, setVals] = useState<Record<number, string>>({});
  const [note, setNote] = useState("");
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [ask, setAsk] = useState<{ delta: number; typeId: number } | null>(null);
  const open = async () => {
    try { const j = await staffLeaveBalance(id); if (!j.success) { toast.error("Bakiye bilgisi alınamadı."); return; } setVals({}); setErrs({}); setSum(j.data); }
    catch { toast.error("Bağlantı hatası."); }
  };
  const submit = (typeId: number) => {
    setErrs({});
    const delta = Math.round(parseFloat(vals[typeId] ?? "") * 2) / 2;
    if (!delta || isNaN(delta)) { toast.warning("Geçerli bir sayı girin (örn: +5, -3, +2.5)."); setErrs({ [`d${typeId}`]: "Geçerli bir sayı girin (örn: +5, -3, +2.5)." }); return; }
    if (!note.trim()) { toast.warning("Lütfen düzeltme nedenini girin."); setErrs({ note: "Lütfen düzeltme nedenini girin." }); return; }
    setAsk({ delta, typeId });
  };
  const run = async (typeId: number, delta: number) => {
    try {
      const d = await staffAdjustLeaveBalance(id, typeId, delta, note.trim());
      if (d.success) { toast.success(d.message || "Bakiye düzeltildi."); setSum(d.data); setVals({}); setNote(""); router.refresh(); }
      else {
        toast.error(d.message || "İşlem başarısız.");
        if (d.status === 422 && d.errors) setErrs(Object.fromEntries(Object.entries(d.errors).map(([k, v]) => [k === "delta" ? `d${typeId}` : k, v[0]])));
      }
    } catch { toast.error("Bağlantı hatası."); }
  };
  const th = "px-3 py-2 text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase";
  const fe = (k: string) => (errs[k] ? <p className="dz-field-error text-xs mt-1" aria-live="polite">{errs[k]}</p> : null);
  return (
    <>
      <button type="button" onClick={open} className="inline-flex items-center gap-1 text-caption px-2 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
        <span className="material-icons text-[14px]" aria-hidden="true">tune</span> Bakiye Düzelt
      </button>
      {sum && (
        <div id="adjust-balance-modal" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] flex flex-col">
            <div className="px-5 py-3 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2"><span className="material-icons text-blue-600 dark:text-blue-400">tune</span> İzin Bakiyesini Düzelt</h3>
              <button type="button" onClick={() => { setSum(null); setNote(""); }} className="text-gray-500 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"><span aria-hidden="true" className="material-icons">close</span></button>
            </div>
            <div className="p-4 overflow-y-auto" id="adjust-balance-body">
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">Pozitif gün ekleyin (örn. <code>+5</code>), negatif girin (örn. <code>-3</code>) düşülür. Yıllık izin için ayarlama birikmiş bakiyeye eklenir; diğer türler için mevcut periyota uygulanır.</p>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-50 dark:bg-gray-700/40">
                    <tr><th className={`${th} text-left`}>Tür</th><th className={`${th} text-center`}>Hak</th><th className={`${th} text-center`}>Kullanılan</th><th className={`${th} text-center`}>Kalan</th><th className={`${th} text-center`}>Mevcut Ayar</th><th className={`${th} text-right`}>Düzelt</th></tr>
                  </thead>
                  <tbody>
                    {sum.balances.map((b) => (
                      <tr key={b.leave_type_id} className="border-b border-gray-100 dark:border-gray-700/50">
                        <td className="px-3 py-2"><div className="flex items-center gap-2">
                          <span className="material-icons text-[18px]" style={{ color: b.color }}>{b.icon}</span>
                          <span className="text-sm font-medium text-gray-900 dark:text-white">{b.name}</span>
                          {b.is_cumulative ? <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">Birikir</span>
                            : <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300">Yıllık</span>}
                        </div></td>
                        <td className="px-3 py-2 text-center text-sm">{b.entitled_days}</td>
                        <td className="px-3 py-2 text-center text-sm">{b.used_days}</td>
                        <td className={`px-3 py-2 text-center text-sm font-bold ${b.remaining_days > 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>{b.remaining_days}</td>
                        <td className={`px-3 py-2 text-center text-xs ${b.manual_adjustment > 0 ? "text-green-700 dark:text-green-400" : b.manual_adjustment < 0 ? "text-red-700 dark:text-red-400" : "text-gray-500 dark:text-gray-400"}`}>{(b.manual_adjustment > 0 ? "+" : "") + (b.manual_adjustment ?? 0)}</td>
                        <td className="px-3 py-2 text-right">
                          <div className="inline-flex items-center gap-1">
                            <input type="number" step="0.5" placeholder="±gün" data-type-id={b.leave_type_id} value={vals[b.leave_type_id] ?? ""} onChange={(e) => setVals({ ...vals, [b.leave_type_id]: e.target.value })}
                              className={`adj-input w-20 px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white${errs[`d${b.leave_type_id}`] ? " is-invalid" : ""}`} />
                            <button type="button" onClick={() => submit(b.leave_type_id)} className="px-2 py-1 text-xs bg-blue-600 hover:bg-blue-700 text-white rounded">Uygula</button>
                          </div>
                          {fe(`d${b.leave_type_id}`)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4">
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Not (zorunlu)</label>
                <input type="text" id="adj-note" data-field="note" maxLength={500} placeholder="Bu düzeltmenin nedeni..." value={note} onChange={(e) => setNote(e.target.value)}
                  className={`w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500${errs.note ? " is-invalid" : ""}`} />
                {fe("note")}
              </div>
            </div>
            <div className="px-5 py-3 border-t border-gray-200 dark:border-gray-700 flex justify-end">
              <button type="button" onClick={() => { setSum(null); setNote(""); }} className="px-4 py-2 text-sm bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-md hover:bg-gray-300 dark:hover:bg-gray-600">Kapat</button>
            </div>
          </div>
        </div>
      )}
      <AlertDialog open={!!ask} tone={ask && ask.delta < 0 ? "warning" : "info"} title="Bakiye Düzeltilsin mi?" ok="Onayla" cancel="İptal"
        text={ask ? `Bu kullanıcının bakiyesine ${ask.delta > 0 ? "+" : ""}${ask.delta} gün uygulanacak. Onaylıyor musunuz?` : ""}
        onOk={() => { const a = ask!; setAsk(null); run(a.typeId, a.delta); }} onCancel={() => setAsk(null)} />
    </>
  );
}
