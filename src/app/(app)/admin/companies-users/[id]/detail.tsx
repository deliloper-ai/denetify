"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { PasswordModal } from "../list";
import { impersonateCompanyUser, resetCompanyUser2fa, toggleCompanyUserStatus } from "../actions";

type Ask = { title: string; text: string; tone: "danger" | "warning" | "info"; ok: string; run: () => void };

/** Orijinal Yetkili Detayı: panel rozeti + anahtarı (duzlemPanelErisimi) */
export function PanelErisimi({ id, name, active: a0 }: { id: number; name: string; active: boolean }) {
  const [active, setActive] = useState(a0);
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<Ask | null>(null);
  const click = () => {
    if (busy) return;
    const acik = active;
    setAsk({
      ...(acik ? { title: "Panel erişimi kapatılsın mı?", text: `${name} panele giriş yapamayacak. Açık oturumu da kapanır.`, tone: "warning" as const, ok: "Kapat" }
        : { title: "Panel erişimi açılsın mı?", text: `${name} panele giriş yapabilecek.`, tone: "info" as const, ok: "Aç" }),
      run: async () => {
        setBusy(true); setActive(!acik);
        try {
          const j = await toggleCompanyUserStatus(id);
          if (j.success && j.data) { setActive(j.data.is_active); toast.success(j.message || (j.data.is_active ? "Panel erişimi açıldı." : "Panel erişimi kapatıldı.")); }
          else { setActive(acik); toast.error(j.message || "Panel erişimi değiştirilemedi."); }
        } catch { setActive(acik); toast.error("Panel erişimi değiştirilemedi. Bağlantınızı kontrol edin."); }
        finally { setBusy(false); }
      },
    });
  };
  return (
    <div data-panel-grup="" className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm text-text-secondary">Panel erişimi:</span>
        <span id="panel-rozet-yer"><span data-panel-rozet="" className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${active ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" : "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"}`}><span className="material-icons text-[14px]" aria-hidden="true">{active ? "lock_open" : "lock"}</span>{active ? "Panel erişimi: Açık" : "Panel erişimi: Kapalı"}</span></span>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-text-secondary">Panele giriş izni</span>
        <span id="panel-anahtar-yer"><button type="button" role="switch" data-panel-anahtar="" aria-checked={active} aria-label={`Panel erişimi: ${name}`} disabled={busy} onClick={click}
          className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-wait ${active ? "bg-green-500" : "bg-gray-300 dark:bg-gray-600"}`}>
          <span className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform dark:bg-white ${active ? "translate-x-5" : "translate-x-0.5"}`} /></button></span>
      </div>
      <p className="text-xs text-text-muted">Kapalıyken bu kişi panele giriş yapamaz; rapor ve teklif e-postalarını almaya devam eder.</p>
      <AlertDialog open={!!ask} tone={ask?.tone ?? "info"} title={ask?.title ?? ""} text={ask?.text ?? ""} ok={ask?.ok ?? "Tamam"} cancel="Vazgeç" onOk={() => { const r = ask?.run; setAsk(null); r?.(); }} onCancel={() => setAsk(null)} />
    </div>
  );
}

/** Orijinal "Hızlı İşlemler" kutusu */
export function HizliIslemler({ id, name }: { id: number; name: string }) {
  const router = useRouter();
  const [ask, setAsk] = useState<Ask | null>(null);
  const [pwd, setPwd] = useState(false);
  const imp = () => setAsk({
    title: "Portala giriş yapılsın mı?", tone: "warning", ok: "Giriş Yap",
    text: `${name || "Bu yetkili"} adına portal YENİ BİR SEKMEDE açılacak. Kendi hesabınız etkilenmez — bu penceredeki diğer sekmelerde kendi kullanıcınızla çalışmaya devam edebilirsiniz. Yeni sekmede yaptığınız her işlem bu kullanıcı adına kaydedilir ve denetim kaydına yazılır. Sekmeyi kapattığınızda oturum kendiliğinden sona erer; en geç 60 dakika sonra da otomatik biter.`,
    run: () => { impersonateCompanyUser(id).catch(() => toast.error("Portal oturumu açılamadı.")); },
  });
  const twofa = () => setAsk({
    title: "2FA Sıfırla", tone: "danger", ok: "Sıfırla",
    text: "Kullanıcının 2FA kurulumu sıfırlanacak. Tekrar oturum açtığında yeniden kurması gerekecek. Devam edilsin mi?",
    run: async () => {
      try { const j = await resetCompanyUser2fa(id); if (j.success) { toast.success(j.message || "2FA sıfırlandı."); setTimeout(() => router.refresh(), 800); } else toast.error(j.message || "2FA sıfırlanamadı."); }
      catch { toast.error("Sunucu hatası."); }
    },
  });
  const a = "flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-md transition-colors";
  return (
    <div className="p-4 bg-surface-50 rounded-lg space-y-2">
      <h3 className="text-sm font-semibold text-text-primary flex items-center mb-3"><span className="material-icons text-base mr-2" aria-hidden="true">bolt</span> Hızlı İşlemler</h3>
      <button type="button" id="impersonate-btn" onClick={imp} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-indigo-50 dark:hover:bg-gray-600 rounded-md transition-colors">
        <span className="material-icons text-base text-indigo-500 dark:text-indigo-400" aria-hidden="true">switch_account</span> Portala Giriş Yap
      </button>
      <a id="permissions-btn" href={`/admin/companies-users/${id}/permissions`} className={a}><span className="material-icons text-base" aria-hidden="true">vpn_key</span> İzinleri Yönet</a>
      <a id="audit-btn" href={`/admin/companies-users/${id}/audit`} className={a}><span className="material-icons text-base text-amber-500 dark:text-amber-400" aria-hidden="true">history</span> Geçmiş / İşlem Kayıtları</a>
      <button type="button" id="reset-password-btn" onClick={() => setPwd(true)} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-yellow-50 dark:hover:bg-gray-600 rounded-md transition-colors">
        <span className="material-icons text-base text-yellow-500 dark:text-yellow-400" aria-hidden="true">lock_reset</span> Şifre Sıfırla
      </button>
      <button type="button" id="reset-2fa-btn" onClick={twofa} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-orange-50 dark:hover:bg-gray-600 rounded-md transition-colors">
        <span className="material-icons text-base text-orange-500 dark:text-orange-400" aria-hidden="true">phonelink_lock</span> 2FA Sıfırla
      </button>
      {pwd && <PasswordModal u={{ id, name: name || "Kullanıcı" }} onClose={() => setPwd(false)} />}
      <AlertDialog open={!!ask} tone={ask?.tone ?? "info"} title={ask?.title ?? ""} text={ask?.text ?? ""} ok={ask?.ok ?? "Tamam"} cancel="Vazgeç" onOk={() => { const r = ask?.run; setAsk(null); r?.(); }} onCancel={() => setAsk(null)} />
    </div>
  );
}
