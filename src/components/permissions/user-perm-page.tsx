"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { trKatla } from "@/components/ui/aranabilir";
import { addUserPermission, removeUserPermission, searchPermissions, type PermHit } from "@/lib/auth/permission-actions";

export type PItem = { name: string; slug: string; category: string; category_name: string };
export type IItem = { id: number; granted: boolean; expires_at: string | null; name: string; slug: string };

const grupla = (list: PItem[]) => {
  const g = new Map<string, { name: string; items: PItem[] }>();
  list.forEach((p) => { if (!g.has(p.category)) g.set(p.category, { name: p.category_name, items: [] }); g.get(p.category)!.items.push(p); });
  return [...g.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, v]) => v);
};

/** Orijinal Yetkili/Kullanıcı İzinleri: Rol / Bireysel / Etkin sekmeleri + İzin Ekle modalı */
export function UserPermPage({ userId, role, individual, effective }: { userId: number; role: PItem[]; individual: IItem[]; effective: PItem[] }) {
  const router = useRouter();
  const [tab, setTab] = useState<"role" | "individual" | "effective">("role");
  const [touched, setTouched] = useState(false);
  const [effQ, setEffQ] = useState("");
  const [modal, setModal] = useState(false);
  const [ask, setAsk] = useState<number | null>(null);
  // modal durumu
  const [q, setQ] = useState(""), [sel, setSel] = useState(""), [type, setType] = useState("1"), [exp, setExp] = useState("");
  const [open, setOpen] = useState(false), [loading, setLoading] = useState(false), [opts, setOpts] = useState<PermHit[] | null>(null), [err, setErr] = useState(false);
  const [page, setPage] = useState(1), [more, setMore] = useState(true), [selErr, setSelErr] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("click", h); return () => document.removeEventListener("click", h);
  }, []);

  const load = async (search = "", p = 1, append = false) => {
    setLoading(true);
    try {
      const d = await searchPermissions(search, p);
      setErr(false); setOpts((o) => (append && o ? [...o, ...d.data] : d.data)); setMore(d.has_more); setPage(p);
    } catch { if (!append) { setErr(true); setOpts([]); } }
    finally { setLoading(false); }
  };
  const resetForm = () => { setQ(""); setSel(""); setType("1"); setExp(""); setSelErr(false); };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sel) { toast.error("Lütfen bir izin seçin."); setSelErr(true); return; }
    try {
      const j = await addUserPermission(userId, sel, type === "1", exp || null);
      if (j.success) { toast.success("İzin başarıyla eklendi!"); setModal(false); resetForm(); router.refresh(); }
      else toast.error(j.message || "İzin eklenirken bir hata oluştu.");
    } catch { toast.error("İzin eklenirken bir hata oluştu."); }
  };

  const tabBtn = (k: "role" | "individual" | "effective", icon: string, label: string, n: number) => {
    // orijinal: ilk yüklemede "Rol" brand renkli; tıklamada blue sınıfları eklenip çıkarılır
    const act = tab === k;
    const base = k === "role" ? "tab-btn px-6 py-3 text-sm font-medium border-b-2 border-brand-600 text-brand-600 dark:text-brand-400" : "tab-btn px-6 py-3 text-sm font-medium border-b-2 hover:text-text-primary hover:border-surface-300";
    const cls = act ? (touched ? `${base} active border-blue-600 text-blue-600 dark:text-blue-400` : `${base} active`) : `${base} border-transparent text-gray-500 dark:text-gray-400`;
    const badge = k === "role" ? "bg-brand-50 dark:bg-brand-900/30 text-brand-700 dark:text-brand-200" : "bg-surface-100 text-text-secondary";
    return (
      <button type="button" className={cls} data-tab={k} onClick={() => { setTab(k); setTouched(true); }}>
        <span className="flex items-center"><span className="material-icons text-base mr-2" aria-hidden="true">{icon}</span> {label} <span className={`ml-2 px-2 py-0.5 text-xs font-semibold rounded-full ${badge}`}>{n}</span></span>
      </button>
    );
  };
  const effList = effQ ? effective.filter((p) => trKatla(p.name).includes(trKatla(effQ)) || trKatla(p.slug).includes(trKatla(effQ))) : effective;
  const optGroups = (() => {
    const g = new Map<string, { name: string; items: PermHit[] }>();
    (opts ?? []).forEach((p) => { if (!g.has(p.category)) g.set(p.category, { name: p.category_name, items: [] }); g.get(p.category)!.items.push(p); });
    return [...g.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, v]) => v);
  })();
  const inp = "w-full px-3 py-2 border border-surface-200 rounded bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600";

  return (
    <div className="mx-auto px-4 sm:px-6 lg:px-8">
      <div className="bg-surface-0 shadow rounded-lg overflow-hidden">
        <div className="border-b border-surface-200">
          <nav className="flex -mb-px">
            {tabBtn("role", "badge", "Rol İzinleri", role.length)}
            {tabBtn("individual", "person", "Bireysel İzinler", individual.length)}
            {tabBtn("effective", "check_circle", "Etkin İzinler", effective.length)}
          </nav>
        </div>
        <div className="p-6">
          <div id="role-tab" className={`tab-content${tab === "role" ? "" : " hidden"}`}>
            <div className="mb-4"><p className="text-sm text-text-secondary">Bu izinler kullanıcının rolünden gelmektedir. Rol değiştirmek için kullanıcı düzenleme sayfasını kullanın.</p></div>
            <div id="role-permissions-container" className="space-y-4">
              {role.length === 0 ? <p className="text-text-muted text-center py-8">Bu kullanıcının rolü yok veya rolünde izin tanımlı değil.</p> : grupla(role).map((g) => (
                <div key={g.name} className="border border-surface-200 rounded-lg p-4">
                  <h3 className="font-semibold text-text-primary mb-3">{g.name}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {g.items.map((p) => (
                      <div key={p.slug} className="flex items-start gap-2 text-sm">
                        <span className="material-icons text-green-600 dark:text-green-400 text-base mt-0.5" aria-hidden="true">check_circle</span>
                        <div className="flex-1 min-w-0"><div className="text-text-primary font-medium">{p.name}</div><div className="text-xs text-text-muted font-mono">{p.slug}</div></div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div id="individual-tab" className={`tab-content${tab === "individual" ? "" : " hidden"}`}>
            <div className="mb-4 flex justify-between items-center">
              <p className="text-sm text-text-secondary">Kullanıcıya özel izinler ekleyin veya rol izinlerini geçersiz kılın.</p>
              <button type="button" id="add-permission-btn" onClick={() => { setSelErr(false); setModal(true); }} className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors">
                <span className="material-icons text-base mr-2" aria-hidden="true">add</span> İzin Ekle
              </button>
            </div>
            <div id="individual-permissions-container" className="space-y-4">
              {individual.length === 0 ? <p className="text-text-muted text-center py-8">Bireysel izin tanımlı değil.</p> : individual.map((p) => (
                <div key={p.id} className="border border-surface-200 rounded-lg p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className={`material-icons ${p.granted ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"} text-2xl`}>{p.granted ? "check_circle" : "cancel"}</span>
                    <div>
                      <p className="font-medium text-text-primary">{p.name}</p>
                      <p className="text-sm text-text-muted">{p.slug}</p>
                      {p.expires_at && <p className="text-xs text-orange-600 dark:text-orange-400 mt-1">Bitiş: {new Date(p.expires_at).toLocaleString("tr-TR")}</p>}
                    </div>
                  </div>
                  <button type="button" onClick={() => setAsk(p.id)} className="remove-permission text-red-600 dark:text-red-400 hover:text-red-700 p-2 dark:hover:text-red-300"><span className="material-icons">delete</span></button>
                </div>
              ))}
            </div>
          </div>
          <div id="effective-tab" className={`tab-content${tab === "effective" ? "" : " hidden"}`}>
            <div className="mb-4"><p className="text-sm text-text-secondary">Kullanıcının sahip olduğu tüm etkin izinler (rol + bireysel).</p></div>
            <div className="mb-4">
              <input type="text" id="effective-search" aria-label="Etkin izinlerde ara" placeholder="İzin ara..." value={effQ} onChange={(e) => setEffQ(e.target.value)} className="w-full px-4 py-2 border border-surface-200 rounded bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600" />
            </div>
            <div id="effective-permissions-container" className="space-y-4">
              {effective.length === 0 ? <p className="text-text-muted text-center py-8">Etkin izin yok.</p> : grupla(effList).map((g) => (
                <div key={g.name} className="border border-surface-200 rounded-lg p-4">
                  <h3 className="font-semibold text-text-primary mb-3">{g.name}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {g.items.map((p) => (
                      <div key={p.slug} className="flex items-center gap-2 text-sm">
                        <span className="material-icons text-blue-600 dark:text-blue-400 text-base" aria-hidden="true">verified</span>
                        <span className="text-gray-700 dark:text-gray-300">{p.name}</span><br />
                        <p className="text-sm text-text-muted">{p.slug}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div id="add-permission-modal" className={`fixed inset-0 z-50 overflow-y-auto${modal ? "" : " hidden"}`}>
        <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
          <div className="fixed inset-0 transition-opacity bg-gray-500 bg-opacity-75 dz-bg-gray-75" aria-hidden="true" />
          <div className="relative inline-block w-full max-w-2xl p-6 my-8 overflow-hidden text-left align-middle transition-all transform bg-surface-0 shadow-xl rounded-lg">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-medium text-text-primary">İzin Ekle</h3>
              <button type="button" onClick={() => { setSelErr(false); setModal(false); }} className="close-modal text-gray-500 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <form id="add-permission-form" className="space-y-4" onSubmit={save}>
              <div className="relative">
                <label htmlFor="permission-search" className="block text-sm font-medium text-text-secondary mb-2">İzin Seçin <span className="text-red-500 dark:text-red-400">*</span></label>
                <div className="custom-select-wrapper" ref={wrap}>
                  <input type="text" id="permission-search" data-field="permission_id" placeholder="İzin ara..." required value={q} autoComplete="off"
                    onFocus={() => { setOpen(true); if (opts === null) load(); }}
                    onChange={(e) => {
                      const v = e.target.value; setQ(v); setOpen(true); clearTimeout(timer.current);
                      if (v.length > 0) setLoading(true);
                      timer.current = setTimeout(() => { setMore(true); load(v); }, 1000);
                    }}
                    className={`${inp}${selErr ? " is-invalid" : ""}`} />
                  {selErr && <p className="dz-field-error text-xs mt-1" aria-live="polite">Lütfen bir izin seçin.</p>}
                  <div id="permission-dropdown" className={`absolute z-50 w-full mt-1 bg-surface-0 border border-surface-200 rounded-md shadow-lg max-h-60 overflow-y-auto${open ? "" : " hidden"}`}
                    onScroll={(e) => { const t = e.currentTarget; if (t.scrollTop + t.clientHeight >= t.scrollHeight - 10 && more && !loading) load(q, page + 1, true); }}>
                    <div id="permission-options" className="py-1">
                      {err ? <div className="px-4 py-2 text-sm text-red-500 dark:text-red-400">Yükleme hatası</div>
                        : opts && opts.length === 0 ? <div className="px-4 py-2 text-sm text-text-muted">Sonuç bulunamadı</div>
                        : optGroups.map((g) => (
                          <div key={g.name}>
                            <div className="px-4 py-2 text-xs font-semibold text-text-muted bg-gray-50 dark:bg-gray-900">{g.name}</div>
                            {g.items.map((p) => (
                              <div key={p.slug} className="px-4 py-2 text-sm cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 text-text-primary" onClick={() => { setSel(p.id); setQ(p.name); setSelErr(false); setOpen(false); }}>
                                <div className="font-medium">{p.name}</div>
                                <div className="text-xs text-text-muted">{p.slug}</div>
                              </div>
                            ))}
                          </div>
                        ))}
                    </div>
                    <div id="permission-loading" className={`px-4 py-2 text-sm text-text-muted text-center${loading ? "" : " hidden"}`}>
                      <span className="material-icons text-base animate-spin" aria-hidden="true">refresh</span> Yükleniyor...
                    </div>
                  </div>
                </div>
              </div>
              <div>
                <label htmlFor="permission-type" className="block text-sm font-medium text-text-secondary mb-2">İzin Tipi <span className="text-red-500 dark:text-red-400">*</span></label>
                <select id="permission-type" data-field="granted" required value={type} onChange={(e) => setType(e.target.value)} className={inp}>
                  <option value="1">İzin Ver (Grant)</option>
                  <option value="0">İzni Kaldır (Revoke)</option>
                </select>
              </div>
              <div>
                <label htmlFor="expires-at" className="block text-sm font-medium text-text-secondary mb-2">Son Kullanma Tarihi (Opsiyonel)</label>
                <input type="datetime-local" id="expires-at" value={exp} onChange={(e) => setExp(e.target.value)} className={inp} />
                <p className="text-xs text-text-muted mt-1">Boş bırakılırsa süresiz olur</p>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-surface-200">
                <button type="button" onClick={() => { setSelErr(false); setModal(false); }} className="close-modal px-4 py-2 text-sm font-medium text-text-secondary bg-surface-100 hover:bg-surface-200 rounded-md transition-colors">İptal</button>
                <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md flex items-center transition-colors">
                  <span className="material-icons text-base mr-2" aria-hidden="true">save</span> Kaydet
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
      <AlertDialog open={ask !== null} tone="danger" title="Onaylıyor musunuz?" text="Bu izni kaldırmak istediğinizden emin misiniz?" ok="Onayla" cancel="İptal" onCancel={() => setAsk(null)}
        onOk={async () => {
          const id = ask!; setAsk(null);
          try { const j = await removeUserPermission(userId, id); if (j.success) { toast.success("İzin başarıyla kaldırıldı!"); router.refresh(); } else toast.error(j.message || "İzin kaldırılırken bir hata oluştu."); }
          catch { toast.error("İzin kaldırılırken bir hata oluştu."); }
        }} />
    </div>
  );
}
