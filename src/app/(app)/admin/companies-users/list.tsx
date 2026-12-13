"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import type { CuPage, CuRow } from "@/lib/company-users-list";
import { deleteCompanyUserJson, impersonateCompanyUser, listCompanyUsers, resetCompanyUser2fa, resetCompanyUserPassword, toggleCompanyUserStatus } from "./actions";

const ROZET_ACIK = "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200";
const ROZET_KAPALI = "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200";
const ANAHTAR = "relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-wait";
const TOPUZ = "pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform dark:bg-white";
const mi = "flex items-center gap-2 px-4 py-2 text-sm text-gray-700 dark:text-gray-200";
const mb = "w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 dark:text-gray-200";
const pagerBtn = "px-3 py-1.5 text-sm border border-surface-200 rounded-md bg-surface-0 text-text-secondary hover:bg-surface-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors";

/** Orijinal duzlemPanelErisimi.rozetHtml */
function Rozet({ a }: { a: boolean }) {
  return <span data-panel-rozet="" className={a ? ROZET_ACIK : ROZET_KAPALI}><span className="material-icons text-[14px]" aria-hidden="true">{a ? "lock_open" : "lock"}</span>Panel erişimi: {a ? "Açık" : "Kapalı"}</span>;
}

type Ask = { title: string; text: string; tone: "warning" | "info" | "danger"; ok: string; cancel: string; run: () => void };

export function CompanyUserList({ initial }: { initial: CuPage }) {
  const [res, setRes] = useState(initial);
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(25);
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [erisim, setErisim] = useState("");
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState<Record<number, boolean>>({});
  const [ask, setAsk] = useState<Ask | null>(null);
  const [pwd, setPwd] = useState<{ id: number; name: string } | null>(null);
  const [tick, setTick] = useState(0);
  const first = useRef(true), ver = useRef(0);

  // Orijinal: işlem sonrası sessionStorage mesajları ve yeni kullanıcı bilgileri (confirmSuccess)
  const [cred, setCred] = useState<{ email: string; pass: string } | null>(null);
  useEffect(() => {
    const keys = ["user_action_message", "user_created_success", "user_updated_success", "user_deleted_success"];
    const m = keys.map((k) => sessionStorage.getItem(k)).find(Boolean);
    if (m) { toast.success(m); keys.forEach((k) => sessionStorage.removeItem(k)); }
    const email = sessionStorage.getItem("new_user_email"), pass = sessionStorage.getItem("new_user_password");
    if (email && pass) { queueMicrotask(() => setCred({ email, pass })); sessionStorage.removeItem("new_user_email"); sessionStorage.removeItem("new_user_password"); }
  }, []);

  const load = useCallback(() => {
    const v = ++ver.current;
    setLoading(true);
    listCompanyUsers({ start: (page - 1) * per, length: per, search, isActive: erisim })
      .then((d) => { if (v === ver.current) setRes(d); })
      .catch(() => toast.error("Yükleme hatası"))
      .finally(() => { if (v === ver.current) setLoading(false); });
  }, [page, per, search, erisim]);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    queueMicrotask(load);
  }, [load, tick]);

  // Arama 500 ms gecikmeli
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const onSearch = (v: string) => { setQ(v); clearTimeout(timer.current); timer.current = setTimeout(() => { setSearch(v); setPage(1); }, 500); };

  // Menü: dışarı tıklayınca / kaydırınca kapanır
  useEffect(() => {
    if (open === null) return;
    const c = (e: Event) => { if (!(e.target as Element).closest?.(".dropdown-container")) setOpen(null); };
    const s = () => setOpen(null);
    document.addEventListener("click", c); window.addEventListener("scroll", s, true);
    return () => { document.removeEventListener("click", c); window.removeEventListener("scroll", s, true); };
  }, [open]);

  const setActive = (id: number, a: boolean) => setRes((r) => ({ ...r, data: r.data.map((u) => (u.id === id ? { ...u, is_active: a } : u)) }));
  const panel = (u: CuRow) => {
    if (busy[u.id]) return;
    const acik = u.is_active;
    setAsk({
      ...(acik ? { title: "Panel erişimi kapatılsın mı?", text: `${u.name} panele giriş yapamayacak. Açık oturumu da kapanır.`, tone: "warning", ok: "Kapat" }
        : { title: "Panel erişimi açılsın mı?", text: `${u.name} panele giriş yapabilecek.`, tone: "info", ok: "Aç" }),
      cancel: "Vazgeç",
      run: async () => {
        setBusy((b) => ({ ...b, [u.id]: true })); setActive(u.id, !acik);
        try {
          const j = await toggleCompanyUserStatus(u.id);
          if (j.success && j.data) { setActive(u.id, j.data.is_active); toast.success(j.message || (j.data.is_active ? "Panel erişimi açıldı." : "Panel erişimi kapatıldı.")); }
          else { setActive(u.id, acik); toast.error(j.message || "Panel erişimi değiştirilemedi."); }
        } catch { setActive(u.id, acik); toast.error("Panel erişimi değiştirilemedi. Bağlantınızı kontrol edin."); }
        finally { setBusy((b) => ({ ...b, [u.id]: false })); }
      },
    });
  };
  const del = (id: number) => setAsk({
    title: "Yetkiliyi Sil", text: "Bu yetkiliyi silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.", tone: "danger", ok: "Sil", cancel: "Vazgeç",
    run: async () => {
      try { const j = await deleteCompanyUserJson(id); if (j.success) { toast.success("Yetkili başarıyla silindi."); setTick((t) => t + 1); } else toast.error(j.message || "Silme işlemi başarısız"); }
      catch { toast.error("Bir hata oluştu."); }
    },
  });
  const imp = (u: CuRow) => setAsk({
    title: "Portala giriş yapılsın mı?", tone: "warning", ok: "Giriş Yap", cancel: "Vazgeç",
    text: `${u.name || "Bu yetkili"} adına portal YENİ BİR SEKMEDE açılacak. Kendi hesabınız etkilenmez — bu penceredeki diğer sekmelerde kendi kullanıcınızla çalışmaya devam edebilirsiniz. Yeni sekmede yaptığınız her işlem bu kullanıcı adına kaydedilir ve denetim kaydına yazılır. Sekmeyi kapattığınızda oturum kendiliğinden sona erer; en geç 60 dakika sonra da otomatik biter.`,
    run: () => { impersonateCompanyUser(u.id).catch(() => toast.error("Portal oturumu açılamadı.")); },
  });
  const twofa = (u: CuRow) => setAsk({
    title: "2FA Sıfırla", tone: "danger", ok: "Sıfırla", cancel: "Vazgeç",
    text: `${u.name || "Yetkili"} kullanıcısının 2FA kurulumu sıfırlanacak. Tekrar oturum açtığında yeniden kurması gerekecek. Devam edilsin mi?`,
    run: async () => {
      try { const j = await resetCompanyUser2fa(u.id); if (j.success) { toast.success(j.message || "2FA sıfırlandı."); setTick((t) => t + 1); } else toast.error(j.message || "İki adımlı doğrulama sıfırlanamadı."); }
      catch { toast.error("Sunucu hatası."); }
    },
  });

  const totalPages = Math.ceil(res.recordsFiltered / per);
  const pages: (number | "...")[] = totalPages <= 7 ? Array.from({ length: totalPages }, (_, i) => i + 1)
    : page <= 3 ? [1, 2, 3, 4, "...", totalPages]
    : page >= totalPages - 2 ? [1, "...", totalPages - 3, totalPages - 2, totalPages - 1, totalPages]
    : [1, "...", page - 1, page, page + 1, "...", totalPages];
  const mPages: (number | "...")[] = totalPages <= 5 ? Array.from({ length: totalPages }, (_, i) => i + 1)
    : page === 1 ? [1, 2, "...", totalPages] : page === totalPages ? [1, "...", totalPages - 1, totalPages] : [1, "...", page, "...", totalPages];
  const start = (page - 1) * per + 1, end = Math.min(page * per, res.recordsFiltered);
  const roleBadge = (u: CuRow, mobile: boolean) => u.role
    ? <span className={mobile ? "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200" : "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"}>{u.role}</span>
    : <span className="text-xs text-gray-400 dark:text-gray-400">Rol Yok</span>;

  return (
    <>
      <div className="mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-surface-0 shadow rounded-lg">
          <div className="px-4 md:px-6 py-4 border-b border-surface-200">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 text-sm text-text-secondary">
                  <span className="hidden sm:inline">Göster:</span>
                  <select id="per-page" value={per} onChange={(e) => { setPer(parseInt(e.target.value)); setPage(1); }} className="px-3 py-1.5 border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600 text-sm">
                    {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                  <span className="hidden sm:inline">kayıt</span>
                </label>
                <select id="erisim-filtre" aria-label="Panel erişimine göre süz" value={erisim} onChange={(e) => { setErisim(e.target.value); setPage(1); }} className="px-3 py-1.5 border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600 text-sm">
                  <option value="">Tüm yetkililer</option><option value="1">Panel erişimi açık</option><option value="0">Panel erişimi kapalı</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative w-64">
                  <span className="material-icons absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500 dark:text-gray-400 text-base" aria-hidden="true">search</span>
                  <input type="search" id="search-input" aria-label="Yetkili ara" autoComplete="off" placeholder="Yetkili ara..." value={q} onChange={(e) => onSearch(e.target.value)} className="w-full pl-10 pr-4 py-2 border border-surface-200 rounded-md bg-surface-0 text-text-primary placeholder:text-text-muted focus:ring-2 focus:ring-brand-600 focus:border-brand-600 text-sm" />
                </div>
              </div>
            </div>
          </div>
          <div id="loading-state" className={loading ? "px-6 py-12 text-center" : "px-6 py-12 text-center hidden"}>
            <svg className="animate-spin h-8 w-8 text-blue-600 dark:text-blue-400 mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <p className="mt-2 text-sm text-text-muted">Yükleniyor...</p>
          </div>
          <div id="users-container" className={`divide-y divide-surface-200 dz-adm-ov-visible${res.data.length === 0 ? " hidden" : ""}`} style={{ opacity: loading ? 0.5 : 1, pointerEvents: loading ? "none" : "auto" }}>
            {res.data.map((u) => {
              const firma = u.company?.name ?? "";
              return (
                <div key={u.id} data-panel-grup="" className="p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors border-b border-gray-100 dark:border-gray-700">
                  <div className="flex items-center gap-3 md:gap-4">
                    <div className="flex-shrink-0">
                      {u.avatar
                        ? <img loading="lazy" src={u.avatar} alt={u.name} className="w-10 h-10 md:w-12 md:h-12 rounded-full object-cover shadow-sm" />
                        : <div className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-gradient-to-br from-blue-600 to-blue-700 text-white flex items-center justify-center font-semibold text-sm md:text-base shadow-sm">{(u.name || "?").charAt(0).toLocaleUpperCase("tr")}</div>}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-text-primary truncate text-sm md:text-base">{u.name}</h3>
                      <p className="text-xs md:text-sm text-text-muted truncate mt-0.5">{u.email}</p>
                      {firma && <p className="text-xs text-text-secondary truncate mt-0.5 flex items-center gap-1"><i className="material-icons text-[14px]" aria-hidden="true">business</i>{firma}</p>}
                    </div>
                    <div className="hidden sm:block flex-shrink-0">{roleBadge(u, false)}</div>
                    <div className="hidden sm:block flex-shrink-0"><Rozet a={u.is_active} /></div>
                    <div className="flex-shrink-0">
                      <button type="button" role="switch" data-panel-anahtar="" aria-checked={u.is_active} aria-label={`Panel erişimi: ${u.name}`} disabled={!!busy[u.id]} onClick={() => panel(u)} className={`${ANAHTAR} ${u.is_active ? "bg-green-500" : "bg-gray-300 dark:bg-gray-600"}`}>
                        <span className={`${TOPUZ} ${u.is_active ? "translate-x-5" : "translate-x-0.5"}`} />
                      </button>
                    </div>
                    <div className="relative dropdown-container flex-shrink-0">
                      <button type="button" onClick={(e) => { e.stopPropagation(); setOpen(open === u.id ? null : u.id); }} className="dropdown-toggle p-2 text-gray-500 dark:text-gray-400 hover:text-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors dark:hover:text-gray-200">
                        <span className="material-icons" aria-hidden="true">more_vert</span>
                      </button>
                      <div className={`dropdown-menu ${open === u.id ? "" : "hidden "}absolute right-0 top-full mt-1 w-52 bg-surface-0 rounded-md shadow-xl border border-surface-200 z-50`}>
                        <div className="py-1">
                          <Link href={`/admin/companies-users/${u.id}`} className={`${mi} hover:bg-blue-50 dark:hover:bg-gray-700`}><span className="material-icons text-blue-500 dark:text-blue-400 text-sm" aria-hidden="true">visibility</span> Görüntüle</Link>
                          <Link href={`/admin/companies-users/${u.id}/edit`} className={`${mi} hover:bg-blue-50 dark:hover:bg-gray-700`}><span className="material-icons text-blue-500 dark:text-blue-400 text-sm" aria-hidden="true">edit</span> Düzenle</Link>
                          <Link href={`/admin/companies-users/${u.id}/permissions`} className={`${mi} hover:bg-purple-50 dark:hover:bg-gray-700`}><span className="material-icons text-purple-500 dark:text-purple-400 text-sm" aria-hidden="true">vpn_key</span> İzinler</Link>
                          <Link href={`/admin/companies-users/${u.id}/audit`} className={`${mi} hover:bg-amber-50 dark:hover:bg-gray-700`}><span className="material-icons text-amber-500 dark:text-amber-400 text-sm" aria-hidden="true">history</span> Geçmiş</Link>
                          {u.is_active && <button type="button" onClick={() => { setOpen(null); imp(u); }} className={`${mb} hover:bg-indigo-50 dark:hover:bg-gray-700 impersonate-btn`}><span className="material-icons text-indigo-500 dark:text-indigo-400 text-sm" aria-hidden="true">switch_account</span> Portala Giriş Yap</button>}
                          <button type="button" onClick={() => { setOpen(null); setPwd({ id: u.id, name: u.name || "Yetkili" }); }} className={`${mb} hover:bg-yellow-50 dark:hover:bg-gray-700 reset-password-btn`}><span className="material-icons text-yellow-500 dark:text-yellow-400 text-sm" aria-hidden="true">key</span> Şifre Sıfırla</button>
                          <button type="button" onClick={() => { setOpen(null); twofa(u); }} className={`${mb} hover:bg-orange-50 dark:hover:bg-gray-700 reset-2fa-btn`}><span className="material-icons text-orange-500 dark:text-orange-400 text-sm" aria-hidden="true">phonelink_lock</span> 2FA Sıfırla</button>
                          <div className="border-t border-gray-100 dark:border-gray-700 my-1" />
                          <button type="button" onClick={() => { setOpen(null); del(u.id); }} className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-gray-700 delete-user-btn"><span className="material-icons text-sm" aria-hidden="true">delete</span> Sil</button>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="sm:hidden mt-2 ml-14 flex flex-wrap items-center gap-2">{roleBadge(u, true)}<span><Rozet a={u.is_active} /></span></div>
                </div>
              );
            })}
          </div>
          <div id="empty-state" className={res.data.length === 0 && !loading ? "px-6 py-12 text-center" : "hidden px-6 py-12 text-center"}>
            <svg className="mx-auto h-12 w-12 text-gray-500 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" /></svg>
            <h3 className="mt-2 text-sm font-medium text-text-primary">Yetkili bulunamadı</h3>
            <p className="mt-1 text-sm text-text-muted">Arama kriterlerinize uygun yetkili bulunamadı.</p>
          </div>
          <div className="px-4 md:px-6 py-4 border-t border-surface-200">
            <div className="md:hidden space-y-3">
              <div className="text-sm text-center text-text-secondary"><span id="showing-text-mobile">{res.recordsFiltered} kayıttan {start} - {end} arası</span></div>
              <div className="flex items-center justify-center gap-2">
                <button id="prev-page-mobile" disabled={page === 1} onClick={() => setPage(page - 1)} className="flex items-center justify-center w-10 h-10 border border-surface-200 rounded-md bg-surface-0 text-text-secondary hover:bg-surface-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"><span className="material-icons text-base" aria-hidden="true">chevron_left</span></button>
                <div className="flex items-center gap-1" id="page-numbers-mobile">
                  {mPages.map((p, i) => p === "..." ? <span key={`m${i}`} className="px-2 py-1 text-sm text-gray-500 dark:text-gray-400">...</span>
                    : <button key={p} onClick={() => setPage(p)} className={`w-10 h-10 text-sm border border-surface-200 rounded-md ${p === page ? "bg-blue-600 text-white border-blue-600" : "bg-surface-0 text-text-secondary"} transition-colors page-btn-mobile`}>{p}</button>)}
                </div>
                <button id="next-page-mobile" disabled={page === totalPages || totalPages === 0} onClick={() => setPage(page + 1)} className="flex items-center justify-center w-10 h-10 border border-surface-200 rounded-md bg-surface-0 text-text-secondary hover:bg-surface-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"><span className="material-icons text-base" aria-hidden="true">chevron_right</span></button>
              </div>
            </div>
            <div className="hidden md:flex items-center justify-between">
              <div className="text-sm text-text-secondary"><span id="showing-text">{res.recordsFiltered} kayıttan {start} - {end} arası gösteriliyor</span></div>
              <div className="flex items-center gap-2">
                <button id="prev-page" disabled={page === 1} onClick={() => setPage(page - 1)} className={pagerBtn}>Önceki</button>
                <div id="page-numbers" className="flex items-center gap-1">
                  {pages.map((p, i) => p === "..." ? <span key={`d${i}`} className="px-3 py-1.5 text-sm text-gray-500 dark:text-gray-400">...</span>
                    : <button key={p} onClick={() => setPage(p)} className={`px-3 py-1.5 text-sm border border-surface-200 rounded-md ${p === page ? "bg-blue-600 text-white border-blue-600" : "bg-surface-0 text-text-secondary hover:bg-surface-100"} transition-colors page-btn`}>{p}</button>)}
                </div>
                <button id="next-page" disabled={page === totalPages || totalPages === 0} onClick={() => setPage(page + 1)} className={pagerBtn}>Sonraki</button>
              </div>
            </div>
          </div>
        </div>
      </div>
      {pwd && <PasswordModal u={pwd} onClose={() => setPwd(null)} />}
      <AlertDialog open={!!ask} tone={ask?.tone} title={ask?.title ?? ""} text={ask?.text} ok={ask?.ok ?? ""} cancel={ask?.cancel}
        onOk={() => { const a = ask; setAsk(null); a?.run(); }} onCancel={() => setAsk(null)} />
      <AlertDialog open={!!cred} tone="success" title="Kullanıcı Oluşturuldu" ok="Tamam" cancel="Kapat" onOk={() => setCred(null)} onCancel={() => setCred(null)}
        text={<span className="whitespace-pre-line">{cred ? `Email: ${cred.email}\nŞifre: ${cred.pass}\n\nLütfen bu bilgileri güvenli bir yere kaydediniz.` : ""}</span>} />
    </>
  );
}

/** Orijinal #cu-reset-password-modal */
export function PasswordModal({ u, onClose }: { u: { id: number; name: string }; onClose: () => void }) {
  const [p1, setP1] = useState(""), [p2, setP2] = useState("");
  const [err, setErr] = useState(""), [saving, setSaving] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const t = setTimeout(() => ref.current?.focus(), 100);
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", k);
    return () => { clearTimeout(t); document.removeEventListener("keydown", k); };
  }, [onClose]);
  const submit = async () => {
    setErr("");
    if (!p1 || p1.length < 8) { setErr("Şifre en az 8 karakter olmalı."); return; }
    if (p1 !== p2) { setErr("Şifreler eşleşmiyor."); return; }
    setSaving(true);
    try {
      const j = await resetCompanyUserPassword(u.id, p1, p2);
      if (j.success) { toast.success(j.message || "Şifre güncellendi."); onClose(); }
      else setErr(j.errors?.password?.[0] || j.message || "Şifre güncellenemedi.");
    } catch { setErr("Sunucu hatası."); } finally { setSaving(false); }
  };
  const inp = "w-full px-3 py-2 text-sm border border-surface-200 rounded-lg bg-surface-0 text-text-primary focus:ring-2 focus:ring-blue-500";
  return (
    <div id="cu-reset-password-modal" className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-surface-0 rounded-xl shadow-2xl w-full max-w-md mx-4">
        <div className="flex items-center justify-between p-5 border-b border-surface-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-yellow-100 dark:bg-yellow-900 flex items-center justify-center"><span className="material-icons text-yellow-600 dark:text-yellow-400" aria-hidden="true">key</span></div>
            <div><h3 className="text-base font-semibold text-text-primary">Şifre Sıfırla</h3><p className="text-xs text-text-muted"><span id="cu-reset-pwd-user-name">{u.name}</span> için yeni şifre</p></div>
          </div>
          <button type="button" onClick={onClose} className="text-gray-500 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"><span className="material-icons" aria-hidden="true">close</span></button>
        </div>
        <div className="p-5 space-y-3">
          <div><label className="block text-xs font-medium text-text-secondary mb-1">Yeni Şifre</label><input ref={ref} type="password" id="cu-reset-pwd-new" autoComplete="new-password" minLength={8} value={p1} onChange={(e) => setP1(e.target.value)} className={inp} /></div>
          <div><label className="block text-xs font-medium text-text-secondary mb-1">Yeni Şifre (Tekrar)</label><input type="password" id="cu-reset-pwd-confirm" autoComplete="new-password" minLength={8} value={p2} onChange={(e) => setP2(e.target.value)} className={inp} /></div>
          <p id="cu-reset-pwd-error" className={err ? "text-xs text-red-500 dark:text-red-400" : "text-xs text-red-500 dark:text-red-400 hidden"}>{err}</p>
          <p className="text-[11px] text-text-muted flex items-start gap-1"><span className="material-icons text-sm shrink-0" aria-hidden="true">info</span><span>En az 8 karakter, en az bir harf ve bir rakam. Şifre değişikliği kullanıcıya bildirilebilir.</span></p>
        </div>
        <div className="flex items-center justify-end gap-2 p-5 border-t border-surface-200">
          <button type="button" onClick={onClose} className="px-4 py-2 text-crm font-medium text-text-secondary bg-surface-100 hover:bg-surface-200 rounded">Vazgeç</button>
          <button type="button" id="cu-reset-pwd-submit-btn" disabled={saving} onClick={submit} className="px-4 py-2 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-lg">{saving ? "Kaydediliyor..." : "Şifreyi Kaydet"}</button>
        </div>
      </div>
    </div>
  );
}
