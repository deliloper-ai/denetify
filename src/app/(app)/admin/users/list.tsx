"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import type { StPage, StRow } from "@/lib/staff-list";
import { deleteStaffJson, listStaff, resetStaff2fa, resetStaffPassword, toggleStaffStatus } from "./actions";

type Ask = { title: string; text: string; tone: "danger" | "warning" | "info"; ok: string; cancel: string; run: () => void };

/** Orijinal /admin/users sayfa betiği (Personel Yönetimi listesi) */
export function StaffList({ initial, selfId, roles }: { initial: StPage; selfId: number; roles: { id: number; name: string }[] }) {
  const [res, setRes] = useState(initial);
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(25);
  const [q, setQ] = useState("");
  const [f, setF] = useState({ role_id: "", is_active: "", email_verified: "" });
  const [showFilters, setShowFilters] = useState(false);
  const [loading, setLoading] = useState(false);
  const [menu, setMenu] = useState<number | null>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [pwd, setPwd] = useState<{ id: number; name: string } | null>(null);
  const [tick, setTick] = useState(0);
  const first = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [sq, setSq] = useState("");

  useEffect(() => {
    const m = sessionStorage.getItem("user_created_success") || sessionStorage.getItem("user_updated_success") || sessionStorage.getItem("user_deleted_success");
    if (m) { toast.success(m); ["user_created_success", "user_updated_success", "user_deleted_success"].forEach((k) => sessionStorage.removeItem(k)); }
    const close = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest(".dropdown-container")) setMenu(null); };
    const scroll = () => setMenu(null);
    document.addEventListener("click", close); window.addEventListener("scroll", scroll, true);
    return () => { document.removeEventListener("click", close); window.removeEventListener("scroll", scroll, true); };
  }, []);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    let iptal = false;
    queueMicrotask(() => setLoading(true));
    listStaff({ start: (page - 1) * per, length: per, search: sq, roleId: f.role_id, isActive: f.is_active, emailVerified: f.email_verified })
      .then((r) => { if (!iptal) setRes(r); })
      .catch(() => { if (!iptal) toast.error("Yükleme hatası"); })
      .finally(() => { if (!iptal) setLoading(false); });
    return () => { iptal = true; };
  }, [page, per, sq, f, tick]);

  const reload = () => setTick((t) => t + 1);
  const filterCount = Object.values(f).filter((v) => v !== "").length;
  const setFilter = (k: keyof typeof f, v: string) => { setF((o) => ({ ...o, [k]: v })); setPage(1); };
  const users = res.data, filtered = res.recordsFiltered;
  const totalPages = Math.ceil(filtered / per);
  const start = (page - 1) * per + 1, end = Math.min(page * per, filtered);

  const del = (u: StRow) => setAsk({
    title: "Personeli silmek istediğinize emin misiniz?", text: "Bu işlem geri alınamaz ve kullanıcı sisteme bir daha giremeyecektir.", tone: "danger", ok: "Sil", cancel: "İptal",
    run: async () => {
      try { const j = await deleteStaffJson(u.id); if (j.success) { toast.success("Personel başarıyla silindi"); reload(); } else toast.error(j.message || "Silme işlemi başarısız"); }
      catch { toast.error("Bir hata oluştu"); }
    },
  });
  const twofa = (u: StRow) => setAsk({
    title: "2FA Ayarını Sıfırla", tone: "warning", ok: "Evet, Sıfırla", cancel: "Vazgeç",
    text: `${u.name || "Kullanıcının"} iki adımlı doğrulama ayarı sıfırlanacak. Bir sonraki girişinde yeniden kurması gerekecek.`,
    run: async () => {
      try { const j = await resetStaff2fa(u.id); if (j.success) { toast.success(j.message || "2FA sıfırlandı."); reload(); } else toast.error(j.message || "2FA sıfırlanamadı."); }
      catch { toast.error("Bağlantı hatası."); }
    },
  });
  const status = (u: StRow) => setAsk({
    title: "Durumu Değiştir", tone: u.is_active ? "warning" : "info", ok: u.is_active ? "Pasifleştir" : "Aktifleştir", cancel: "Vazgeç",
    text: `${u.name || "Kullanıcı"} ${u.is_active ? "pasifleştirilecek" : "aktifleştirilecek"}.`,
    run: async () => {
      try { const j = await toggleStaffStatus(u.id); if (j.success) { toast.success(j.message || "Durum güncellendi."); reload(); } else toast.error(j.message || "Durum güncellenemedi."); }
      catch { toast.error("Bağlantı hatası."); }
    },
  });
  const it = "flex items-center gap-2 px-4 py-2 text-sm text-text-secondary";
  const bt = "w-full flex items-center gap-2 px-4 py-2 text-sm text-text-secondary";
  const sel = "w-full text-sm border border-surface-200 rounded-md px-2 py-1.5 bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600";

  return (
    <div>
      <div className="bulk-actions-bar hidden bg-warning-50 border border-warning-500/30 rounded p-3 md:p-4 mb-6" />
      <div className="bg-surface-0 shadow rounded-lg">
        <div className="px-4 md:px-6 py-4 border-b border-surface-200">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-sm text-text-secondary">
                <span className="hidden sm:inline">Göster:</span>
                <select id="per-page" value={per} onChange={(e) => { setPer(Number(e.target.value)); setPage(1); }} className="px-3 py-1.5 border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600 text-sm">
                  {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
                <span className="hidden sm:inline">kayıt</span>
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-64">
                <span className="material-icons absolute left-3 top-1/2 transform -translate-y-1/2 text-text-muted text-base" aria-hidden="true">search</span>
                <input type="search" id="search-input" aria-label="Personel ara" autoComplete="off" placeholder="Personel ara..." value={q}
                  onChange={(e) => { const v = e.target.value; setQ(v); clearTimeout(timer.current); timer.current = setTimeout(() => { setSq(v); setPage(1); }, 500); }}
                  className="w-full pl-10 pr-4 py-2 border border-surface-200 rounded-md bg-surface-0 text-text-primary placeholder:text-text-muted focus:ring-2 focus:ring-brand-600 focus:border-brand-600 text-sm" />
              </div>
              <button type="button" id="toggle-filters" onClick={() => setShowFilters(!showFilters)} className="inline-flex items-center gap-1 px-3 py-2 border border-surface-200 text-sm text-text-secondary rounded-md hover:bg-surface-100">
                <span className="material-icons text-base" aria-hidden="true">filter_list</span> Filtreler
                <span id="filter-count" className={`${filterCount ? "" : "hidden "}ml-1 text-xs bg-brand-600 text-white rounded-full w-5 h-5 flex items-center justify-center`}>{filterCount || ""}</span>
              </button>
            </div>
          </div>
          <div id="filter-row" className={`${showFilters ? "" : "hidden "}mt-3 pt-3 border-t border-surface-200`}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label htmlFor="filter-role" className="block text-xs font-medium text-text-muted mb-1">Rol</label>
                <select id="filter-role" value={f.role_id} onChange={(e) => setFilter("role_id", e.target.value)} className={sel}>
                  <option value="">— Tümü —</option>
                  {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="filter-status" className="block text-xs font-medium text-text-muted mb-1">Durum</label>
                <select id="filter-status" value={f.is_active} onChange={(e) => setFilter("is_active", e.target.value)} className={sel}>
                  <option value="">— Tümü —</option><option value="1">Aktif</option><option value="0">Pasif</option>
                </select>
              </div>
              <div>
                <label htmlFor="filter-verified" className="block text-xs font-medium text-text-muted mb-1">E-posta Doğrulama</label>
                <select id="filter-verified" value={f.email_verified} onChange={(e) => setFilter("email_verified", e.target.value)} className={sel}>
                  <option value="">— Tümü —</option><option value="1">Doğrulanmış</option><option value="0">Doğrulanmamış</option>
                </select>
              </div>
              <div className="flex items-end gap-2">
                <button type="button" id="reset-filters" onClick={() => { setF({ role_id: "", is_active: "", email_verified: "" }); setPage(1); }} className="w-full text-sm px-3 py-1.5 border border-surface-200 rounded-md text-text-secondary hover:bg-surface-100">Sıfırla</button>
              </div>
            </div>
          </div>
        </div>
        <div id="loading-state" className={`${loading ? "" : "hidden "}px-6 py-12 text-center`}>
          <svg className="animate-spin h-8 w-8 text-brand-600 dark:text-brand-400 mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <p className="mt-2 text-sm text-text-muted">Yükleniyor...</p>
        </div>
        <div id="users-container" className={`${users.length === 0 ? "hidden " : ""}divide-y divide-gray-200 dark:divide-gray-700 dz-adm-ov-visible`} style={loading ? { opacity: 0.5, pointerEvents: "none" } : undefined}>
          {users.map((u) => (
            <div key={u.id} className="p-4 hover:bg-surface-100/50 transition-colors border-b border-gray-100 dark:border-gray-700">
              <div className="flex items-center gap-4">
                <div className="flex-shrink-0">
                  {u.avatar ? <img loading="lazy" src={u.avatar} alt="" className="w-12 h-12 rounded-full object-cover shadow-sm" />
                    : <div className="w-12 h-12 rounded-full bg-blue-600 dark:bg-blue-600 text-white flex items-center justify-center font-bold shadow-sm">{u.name.charAt(0).toUpperCase()}</div>}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-text-primary truncate">{u.name}</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{u.email}</p>
                </div>
                <div className="hidden sm:block">
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">{u.role || "Rol Yok"}</span>
                </div>
                <div className="relative dropdown-container">
                  <button type="button" aria-label="İşlemler" aria-haspopup="true" onClick={(e) => { e.stopPropagation(); setMenu(menu === u.id ? null : u.id); }}
                    className="dropdown-toggle p-2 text-gray-500 dark:text-gray-400 hover:text-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-brand-600 dark:hover:text-gray-200">
                    <span className="material-icons" aria-hidden="true">more_vert</span>
                  </button>
                  <div className={`dropdown-menu${menu === u.id ? "" : " hidden"} absolute right-0 top-full mt-1 w-52 bg-surface-0 rounded-md shadow-xl border border-surface-200 z-50`}>
                    <div className="py-1">
                      <a href={`/admin/users/${u.id}`} className={`${it} hover:bg-surface-100`}><span className="material-icons text-gray-500 dark:text-gray-400 text-sm">visibility</span> Detay</a>
                      <a href={`/admin/users/${u.id}/edit`} className={`${it} hover:bg-blue-50 dark:hover:bg-gray-700`}><span className="material-icons text-blue-500 dark:text-blue-400 text-sm">edit</span> Düzenle</a>
                      <a href={`/admin/users/${u.id}/permissions`} className={`${it} hover:bg-purple-50 dark:hover:bg-gray-700`}><span className="material-icons text-purple-500 dark:text-purple-400 text-sm">vpn_key</span> Yetkiler</a>
                      <a href={`/admin/users/${u.id}/leaves`} className={`${it} hover:bg-emerald-50 dark:hover:bg-gray-700`}><span className="material-icons text-emerald-500 dark:text-emerald-400 text-sm">event_available</span> İzin Günleri</a>
                      <a href={`/admin/users/${u.id}/audit`} className={`${it} hover:bg-amber-50 dark:hover:bg-gray-700`}><span className="material-icons text-amber-500 dark:text-amber-400 text-sm">history</span> Geçmiş</a>
                      <div className="border-t border-gray-100 dark:border-gray-700 my-1" />
                      {u.id !== selfId && (
                        <button type="button" onClick={() => { setMenu(null); status(u); }} className={`${bt} hover:bg-amber-50 dark:hover:bg-gray-700`}>
                          <span className="material-icons text-amber-500 dark:text-amber-400 text-sm">{u.is_active ? "block" : "check_circle"}</span> {u.is_active ? "Pasifleştir" : "Aktifleştir"}
                        </button>
                      )}
                      <button type="button" onClick={() => { setMenu(null); setPwd({ id: u.id, name: u.name || "" }); }} className={`${bt} hover:bg-blue-50 dark:hover:bg-gray-700`}>
                        <span className="material-icons text-blue-500 dark:text-blue-400 text-sm">key</span> Şifre Sıfırla
                      </button>
                      <button type="button" onClick={() => { setMenu(null); twofa(u); }} className={`${bt} hover:bg-indigo-50 dark:hover:bg-gray-700`}>
                        <span className="material-icons text-indigo-500 dark:text-indigo-400 text-sm">phonelink_lock</span> 2FA Sıfırla
                      </button>
                      {u.id !== selfId && (<>
                        <div className="border-t border-gray-100 dark:border-gray-700 my-1" />
                        <button type="button" onClick={() => { setMenu(null); del(u); }} className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-gray-700">
                          <span className="material-icons text-sm">delete</span> Sil
                        </button>
                      </>)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div id="empty-state" className={`${users.length === 0 && !loading ? "" : "hidden "}px-6 py-12 text-center`}>
          <svg className="mx-auto h-12 w-12 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" /></svg>
          <h3 className="mt-2 text-sm font-medium text-text-primary">Personel bulunamadı</h3>
          <p className="mt-1 text-sm text-text-muted">Arama kriterlerinize uygun Personel bulunamadı.</p>
        </div>
        <div className="px-4 md:px-6 py-4 border-t border-surface-200">
          <div className="md:hidden space-y-3">
            {/* orijinalde mobil sayaç ve sayfa numaraları hiç güncellenmez */}
            <div className="text-sm text-center text-text-secondary"><span id="showing-text-mobile">0 kayıttan 0 - 0 arası</span></div>
            <div className="flex items-center justify-center gap-2">
              <button id="prev-page-mobile" type="button" aria-label="Önceki sayfa" className="flex items-center justify-center w-10 h-10 border border-surface-200 rounded-md bg-surface-0 text-text-secondary hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"><span className="material-icons text-base" aria-hidden="true">chevron_left</span></button>
              <div className="flex items-center gap-1" id="page-numbers-mobile" />
              <button id="next-page-mobile" type="button" aria-label="Sonraki sayfa" className="flex items-center justify-center w-10 h-10 border border-surface-200 rounded-md bg-surface-0 text-text-secondary hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"><span className="material-icons text-base" aria-hidden="true">chevron_right</span></button>
            </div>
          </div>
          <div className="hidden md:flex items-center justify-between">
            <div className="text-sm text-text-secondary"><span id="showing-text">{`${filtered} kayıttan ${start} - ${end} arası`}</span></div>
            <div className="flex items-center gap-2">
              <button id="prev-page" type="button" disabled={page === 1} onClick={() => page > 1 && setPage(page - 1)} className="px-3 py-1.5 text-sm border border-surface-200 rounded-md bg-surface-0 text-text-secondary hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">Önceki</button>
              <div id="page-numbers" className="flex items-center gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((i) => (
                  <button key={i} type="button" onClick={() => setPage(i)} className={`px-3 py-1.5 rounded-md text-xs font-bold ${i === page ? "bg-brand-600 text-white" : "bg-surface-0"}`}>{i}</button>
                ))}
              </div>
              <button id="next-page" type="button" disabled={page === totalPages} onClick={() => page < totalPages && setPage(page + 1)} className="px-3 py-1.5 text-sm border border-surface-200 rounded-md bg-surface-0 text-text-secondary hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">Sonraki</button>
            </div>
          </div>
        </div>
      </div>
      {pwd && <StaffPasswordModal u={pwd} onClose={() => setPwd(null)} />}
      <AlertDialog open={!!ask} tone={ask?.tone ?? "info"} title={ask?.title ?? ""} text={ask?.text ?? ""} ok={ask?.ok ?? "Onayla"} cancel={ask?.cancel ?? "İptal"}
        onOk={() => { const r = ask?.run; setAsk(null); r?.(); }} onCancel={() => setAsk(null)} />
    </div>
  );
}

/** Orijinal #reset-password-modal (personel) */
export function StaffPasswordModal({ u, onClose, detail }: { u: { id: number; name: string }; onClose: () => void; detail?: boolean }) {
  const [p1, setP1] = useState(""), [p2, setP2] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { const t = setTimeout(() => ref.current?.focus(), 100); return () => clearTimeout(t); }, []);
  const submit = async () => {
    setErr(null);
    if (!p1 || p1.length < 8) { toast.warning("Şifre en az 8 karakter olmalıdır."); return; }
    if (p1 !== p2) { toast.warning("Şifreler eşleşmiyor."); return; }
    setBusy(true);
    try {
      const j = await resetStaffPassword(u.id, p1, p2);
      if (j.success) { onClose(); toast.success(j.message || "Şifre sıfırlandı."); }
      else if (j.errors?.password) setErr(j.errors.password[0]);
      else toast.error(j.message || "Şifre sıfırlanamadı.");
    } catch { toast.error("Bağlantı hatası."); }
    finally { setBusy(false); }
  };
  const inp = "w-full px-3 py-2 text-sm border border-surface-200 rounded-lg bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600";
  if (detail) return <DetailPwd u={u} onClose={onClose} p1={p1} p2={p2} setP1={setP1} setP2={setP2} busy={busy} err={err} submit={submit} inputRef={ref} />;
  return (
    <div id="reset-password-modal" className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-surface-0 rounded-xl shadow-2xl w-full max-w-md mx-4">
        <div className="flex items-center justify-between p-5 border-b border-surface-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center"><span className="material-icons text-brand-600 dark:text-blue-400" aria-hidden="true">key</span></div>
            <div><h3 className="text-base font-semibold text-text-primary">Şifre Sıfırla</h3><p className="text-xs text-text-muted"><span id="reset-pwd-user-name">{u.name || "kullanıcı"}</span> için yeni şifre</p></div>
          </div>
          <button type="button" onClick={onClose} className="text-text-muted hover:text-gray-600 dark:hover:text-gray-200"><span className="material-icons" aria-hidden="true">close</span></button>
        </div>
        <div className="p-5 space-y-3">
          <div><label className="block text-xs font-medium text-text-secondary mb-1">Yeni Şifre</label>
            <input ref={ref} type="password" id="reset-pwd-new" data-field="password" autoComplete="new-password" minLength={8} value={p1} onChange={(e) => setP1(e.target.value)} className={`${inp}${err ? " is-invalid" : ""}`} />
            {err && <p className="dz-field-error text-xs mt-1" aria-live="polite">{err}</p>}</div>
          <div><label className="block text-xs font-medium text-text-secondary mb-1">Yeni Şifre (Tekrar)</label>
            <input type="password" id="reset-pwd-confirm" data-field="password_confirmation" autoComplete="new-password" minLength={8} value={p2} onChange={(e) => setP2(e.target.value)} className={inp} /></div>
          <p className="text-[11px] text-text-muted flex items-start gap-1"><span className="material-icons text-sm shrink-0" aria-hidden="true">info</span><span>Şifre değişikliği kullanıcıya e-posta ile bildirilecektir.</span></p>
        </div>
        <div className="flex items-center justify-end gap-2 p-5 border-t border-surface-200">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-text-secondary bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg">Vazgeç</button>
          <button type="button" id="reset-pwd-submit-btn" disabled={busy} onClick={submit} className="px-4 py-2 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-lg">
            {busy ? <><span className="material-icons text-sm animate-spin">sync</span>Kaydediliyor...</> : "Şifreyi Kaydet"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Personel Detayı sayfasındaki #reset-password-modal (gri/mavi sınıflar, aria-labelledby) */
function DetailPwd({ u, onClose, p1, p2, setP1, setP2, busy, err, submit, inputRef }: {
  u: { name: string }; onClose: () => void; p1: string; p2: string; setP1: (v: string) => void; setP2: (v: string) => void; busy: boolean; err: string | null; submit: () => void; inputRef: React.RefObject<HTMLInputElement | null>;
}) {
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [onClose]);
  const inp = "w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500";
  return (
    <div id="reset-password-modal" role="dialog" aria-modal="true" aria-labelledby="reset-pwd-title" className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-md mx-4">
        <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center"><span aria-hidden="true" className="material-icons text-blue-600 dark:text-blue-400">key</span></div>
            <div><h3 id="reset-pwd-title" className="text-base font-semibold text-gray-900 dark:text-white">Şifre Sıfırla</h3><p className="text-xs text-gray-500 dark:text-gray-400"><span id="reset-pwd-user-name">{u.name || "Kullanıcı"}</span> için yeni şifre</p></div>
          </div>
          <button type="button" onClick={onClose} aria-label="Kapat" className="text-gray-500 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"><span aria-hidden="true" className="material-icons">close</span></button>
        </div>
        <div className="p-5 space-y-3">
          <div><label htmlFor="reset-pwd-new" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Yeni Şifre</label>
            <input ref={inputRef} type="password" id="reset-pwd-new" data-field="password" autoComplete="new-password" minLength={8} value={p1} onChange={(e) => setP1(e.target.value)} className={`${inp}${err ? " is-invalid" : ""}`} />
            {err && <p className="dz-field-error text-xs mt-1" aria-live="polite">{err}</p>}</div>
          <div><label htmlFor="reset-pwd-confirm" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Yeni Şifre (Tekrar)</label>
            <input type="password" id="reset-pwd-confirm" data-field="password_confirmation" autoComplete="new-password" minLength={8} value={p2} onChange={(e) => setP2(e.target.value)} className={inp} /></div>
          <p className="text-[11px] text-gray-500 dark:text-gray-400 flex items-start gap-1"><span aria-hidden="true" className="material-icons text-sm shrink-0">info</span><span>Şifre değişikliği kullanıcıya e-posta ile bildirilecektir.</span></p>
        </div>
        <div className="flex items-center justify-end gap-2 p-5 border-t border-gray-200 dark:border-gray-700">
          <button type="button" onClick={onClose} className="focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg">Vazgeç</button>
          <button type="button" id="reset-pwd-submit-btn" disabled={busy} onClick={submit} className="focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg">{busy ? "Kaydediliyor..." : "Şifreyi Kaydet"}</button>
        </div>
      </div>
    </div>
  );
}
