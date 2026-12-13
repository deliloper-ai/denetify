"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { trKatla } from "@/components/ui/aranabilir";
import { addUserPermission, allPermissionsForBulk, bulkUpsertUserPermissions, removeUserPermission, searchPermissions, type PermHit } from "@/lib/auth/permission-actions";
import type { IItem, PItem } from "./user-perm-page";

type Tab = "role" | "individual" | "effective";
type BulkP = { slug: string; name: string; category: string; category_name: string };

const grupla = <T extends { category: string; category_name: string }>(list: T[]) => {
  const g = new Map<string, { key: string; name: string; items: T[] }>();
  list.forEach((p) => { if (!g.has(p.category)) g.set(p.category, { key: p.category, name: p.category_name, items: [] }); g.get(p.category)!.items.push(p); });
  return [...g.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, v]) => v);
};

/* Orijinal sekme düğmeleri classList ile değişir: ilk sınıflar + tıklamada eklenip çıkarılan sınıflar (rol sekmesinin brand sınıfları hiç silinmez) */
const TAB0: Record<Tab, string> = {
  role: "tab-btn active shrink-0 whitespace-nowrap px-4 sm:px-6 py-3 text-crm font-medium border-b-2 border-brand-600 text-brand-600 dark:text-brand-400",
  individual: "tab-btn shrink-0 whitespace-nowrap px-4 sm:px-6 py-3 text-crm font-medium border-b-2 border-transparent text-text-muted hover:text-text-primary hover:border-surface-200",
  effective: "tab-btn shrink-0 whitespace-nowrap px-4 sm:px-6 py-3 text-crm font-medium border-b-2 border-transparent text-text-muted hover:text-text-primary hover:border-surface-200",
};
const ON = ["active", "border-blue-600", "text-blue-600", "dark:text-blue-400"], OFF = ["border-transparent", "text-gray-500", "dark:text-gray-400"];
function tabClass(k: Tab, active: Tab, touched: boolean) {
  if (!touched) return TAB0[k];
  const c = TAB0[k].split(" ");
  const rm = (xs: string[]) => xs.forEach((x) => { const i = c.indexOf(x); if (i >= 0) c.splice(i, 1); });
  const add = (xs: string[]) => xs.forEach((x) => { if (!c.includes(x)) c.push(x); });
  rm(ON); add(OFF);
  if (k === active) { add(ON); rm(OFF); }
  return c.join(" ");
}

/* Orijinal TYPE_LABELS (toplu ızgara kategori adları; yoksa izinGrupAdi) */
const TYPE_LABELS: Record<string, string> = {
  users: "Kullanıcı Yönetimi", roles: "Roller", companies: "Firmalar", branches: "Şubeler", departments: "Departmanlar", devices: "Cihazlar", vehicles: "Araçlar",
  documentations: "Dokümantasyon", work_orders: "İş Emirleri", reports: "Raporlar", offers: "Teklifler", offer_templates: "Teklif Taslakları", report_templates: "Rapor Taslakları",
  profile: "Profil", dashboard: "Dashboard", help: "Yardım", route_planner: "Yol Planlayıcı", billing: "Faturalama", module_categories: "Modül Kategorileri", modules: "Modüller",
  permissions: "İzinler", subscriptions: "Abonelikler", invoices: "Faturalar", payments: "Ödemeler", isg_katip: "İSG Kâtip", email_settings: "Email Ayarları",
  file_settings: "Dosya Ayarları", company_settings: "Firma Ayarları", calendar: "Takvim", notifications: "Bildirimler",
};

/** Orijinal izinDegisikligiHesapla: rol + bireysel kayıtlara göre yapılacak upsert/sil listesi */
function izinDegisikligiHesapla(rolSlugleri: string[], bireysel: { id: number; slug: string; granted: boolean }[], baslangic: string[], hedef: string[]) {
  const rol = new Set(rolSlugleri), bas = new Set(baslangic), hed = new Set(hedef);
  const upsert: { slug: string; granted: boolean }[] = [], sil: { id: number; slug: string }[] = [], silinenId = new Set<number>();
  const silEkle = (slug: string, granted: boolean) => bireysel.filter((b) => b.slug === slug && b.granted === granted).forEach((b) => { if (!silinenId.has(b.id)) { silinenId.add(b.id); sil.push({ id: b.id, slug }); } });
  new Set([...bas, ...hed]).forEach((slug) => {
    const isaretli = hed.has(slug);
    if (isaretli === bas.has(slug)) return;
    const roldaVar = rol.has(slug);
    if (isaretli) { if (roldaVar) silEkle(slug, false); else upsert.push({ slug, granted: true }); }
    else { if (roldaVar) upsert.push({ slug, granted: false }); else silEkle(slug, true); }
  });
  return { upsert, sil };
}

/** Orijinal /admin/users/{id}/permissions — Personel Yetkileri sekmeleri + Yetki Ekle + Toplu Yetki Düzenleme */
export function StaffPermPage({ userId, role, individual, effective }: { userId: number; role: PItem[]; individual: IItem[]; effective: PItem[] }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("role");
  const [touched, setTouched] = useState(false);
  const [effQ, setEffQ] = useState("");
  const [modal, setModal] = useState(false);
  const [ask, setAsk] = useState<number | null>(null);
  const [q, setQ] = useState(""), [sel, setSel] = useState(""), [type, setType] = useState("1"), [exp, setExp] = useState("");
  const [open, setOpen] = useState(false), [loading, setLoading] = useState(false), [opts, setOpts] = useState<PermHit[] | null>(null), [err, setErr] = useState(false);
  const [page, setPage] = useState(1), [more, setMore] = useState(true), [selErr, setSelErr] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const wrap = useRef<HTMLDivElement>(null);
  // toplu ızgara
  const [bulk, setBulk] = useState(false), [bulkAll, setBulkAll] = useState<BulkP[] | null>(null), [bulkErr, setBulkErr] = useState(false);
  const [bulkSel, setBulkSel] = useState<Set<string>>(new Set()), [bulkInit, setBulkInit] = useState<Set<string>>(new Set()), [bulkQ, setBulkQ] = useState("");
  const [saving, setSaving] = useState(false), [bulkAsk, setBulkAsk] = useState<{ text: string; run: () => void } | null>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest(".custom-select-wrapper")) setOpen(false); };
    document.addEventListener("click", h); return () => document.removeEventListener("click", h);
  }, []);

  const load = async (search = "", p = 1, append = false) => {
    setLoading(true);
    try { const d = await searchPermissions(search, p); setErr(false); setOpts((o) => (append && o ? [...o, ...d.data] : d.data)); setMore(d.has_more); setPage(p); }
    catch { if (!append) { setErr(true); setOpts([]); } }
    finally { setLoading(false); }
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sel) { toast.error("Lütfen bir yetki seçin."); setSelErr(true); return; }
    try {
      const j = await addUserPermission(userId, sel, type === "1", exp || null);
      if (j.success) { toast.success("Yetki başarıyla eklendi!"); setModal(false); setQ(""); setSel(""); setType("1"); setExp(""); router.refresh(); }
      else toast.error(j.message || "Yetki eklenirken bir hata oluştu.");
    } catch { toast.error("Yetki eklenirken bir hata oluştu."); }
  };

  const loadBulk = async () => {
    try {
      const all = await allPermissionsForBulk();
      const s = new Set(effective.map((p) => p.slug));
      setBulkAll(all); setBulkSel(s); setBulkInit(new Set(s)); setBulkErr(false);
    } catch { setBulkErr(true); }
  };
  const saveBulk = async () => {
    const hesap = izinDegisikligiHesapla(role.map((p) => p.slug), individual.map((i) => ({ id: i.id, slug: i.slug, granted: i.granted })), [...bulkInit], [...bulkSel]);
    const verilecek = hesap.upsert.filter((u) => u.granted).map((u) => u.slug), yasak = hesap.upsert.filter((u) => !u.granted).map((u) => u.slug), silinecek = hesap.sil.map((s) => s.slug);
    if (!hesap.upsert.length && !hesap.sil.length) { toast.info("Değişiklik yok."); setBulk(false); return; }
    if (hesap.upsert.length > 100) { toast.error("Tek seferde en fazla 100 yetki değiştirilebilir (" + hesap.upsert.length + " seçildi). Lütfen birkaç parçada kaydedin."); return; }
    const kisalt = (l: string[]) => (l.length === 0 ? "" : " (" + l.slice(0, 6).join(", ") + (l.length > 6 ? " ve " + (l.length - 6) + " tane daha" : "") + ")");
    setBulkAsk({
      text: verilecek.length + " yetki verilecek" + kisalt(verilecek) + ", " + yasak.length + " yetki YASAKLANACAK (rolden gelen yetki kaldırılır)" + kisalt(yasak) + ", " + silinecek.length + " bireysel kayıt silinecek" + kisalt(silinecek) + ".",
      run: async () => {
        setSaving(true);
        try {
          if (hesap.upsert.length) {
            const j = await bulkUpsertUserPermissions(userId, hesap.upsert);
            if (!j.success) { toast.error(j.message || "Güncelleme başarısız."); await loadBulk(); return; }
          }
          const basarisiz: string[] = [];
          for (const s of hesap.sil) { try { const r = await removeUserPermission(userId, s.id); if (!r.success) basarisiz.push(s.slug); } catch { basarisiz.push(s.slug); } }
          if (basarisiz.length) { toast.error(basarisiz.length + " bireysel kayıt silinemedi" + kisalt(basarisiz) + ". Diğer değişiklikler uygulandı; ızgara yeniden yüklendi."); router.refresh(); await loadBulk(); return; }
          toast.success("Yetkiler güncellendi."); setBulk(false);
          setTimeout(() => window.location.reload(), 500);
        } catch { toast.error("Bağlantı hatası."); }
        finally { setSaving(false); }
      },
    });
  };

  const badge = (k: Tab) => (k === "role" ? "bg-brand-50 dark:bg-brand-900/30 text-brand-700 dark:text-brand-200" : "bg-surface-100 text-text-secondary");
  const verilen = individual.filter((p) => p.granted).length;
  const effTitle = "Şu an geçerli yetkiler: rolden gelenler ile verilen bireysel yetkiler, engellenenler düşülür";
  const tabBtn = (k: Tab, icon: string, label: string, n: number, title?: string) => (
    <button type="button" className={tabClass(k, tab, touched)} data-tab={k} onClick={() => { setTab(k); setTouched(true); }}>
      <span className="flex items-center"><span className="material-icons text-base mr-2" aria-hidden="true">{icon}</span> {label} <span id={`${k}-count`} title={title} aria-label={title} className={`ml-2 px-2 py-0.5 text-caption font-semibold rounded-full ${badge(k)}`}>{n}</span></span>
    </button>
  );
  const effList = effQ ? effective.filter((p) => trKatla(p.name).includes(trKatla(effQ)) || trKatla(p.slug).includes(trKatla(effQ))) : effective;
  const inp = "w-full h-10 px-3 text-crm bg-surface-0 text-text-primary border border-surface-200 rounded focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600";
  const bulkGroups = bulkAll ? grupla(bulkAll.filter((p) => !bulkQ || trKatla(p.slug).includes(trKatla(bulkQ)) || trKatla(p.name).includes(trKatla(bulkQ)))) : [];
  const effGroups = (list: PItem[]) => grupla(list).map((g) => (
    <div key={g.key} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
      <h3 className="font-semibold text-gray-900 dark:text-white mb-3">{g.name}</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {g.items.map((p) => (
          <div key={p.slug} className="flex items-center gap-2 text-sm">
            <span className="material-icons text-blue-600 dark:text-blue-400 text-base" aria-hidden="true">verified</span>
            <span className="text-gray-700 dark:text-gray-300">{p.name}</span><br />
            <p className="text-sm text-gray-500 dark:text-gray-400">{p.slug}</p>
          </div>
        ))}
      </div>
    </div>
  ));

  return (
    <div>
      <div className="bg-surface-0 border border-surface-200 rounded shadow-sm overflow-hidden">
        <div className="border-b border-surface-200">
          <nav className="flex -mb-px overflow-x-auto" aria-label="Yetki türleri">
            {tabBtn("role", "badge", "Rol Yetkileri", role.length)}
            {tabBtn("individual", "person", "Bireysel Yetkiler", individual.length, `${verilen} verilen, ${individual.length - verilen} engellenen kayıt`)}
            {tabBtn("effective", "check_circle", "Etkin Yetkiler", effective.length, effTitle)}
          </nav>
        </div>
        <div className="p-6">
          <div id="role-tab" className={`tab-content${tab === "role" ? "" : " hidden"}`}>
            <div className="mb-4"><p className="text-crm text-text-secondary">Bu yetkiler personelin rolünden gelmektedir. Rol değiştirmek için Personel düzenleme sayfasını kullanın.</p></div>
            <div id="role-permissions-container" className="space-y-4">
              {role.length === 0 ? <p className="text-gray-500 dark:text-gray-400 text-center py-8">Bu personelin rolü yok veya rolünde yetki tanımlı değil.</p> : grupla(role).map((g) => (
                <div key={g.key} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
                  <h3 className="font-semibold text-gray-900 dark:text-white mb-3">{g.name}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {g.items.map((p) => (
                      <div key={p.slug} className="flex items-start gap-2 text-sm">
                        <span className="material-icons text-green-600 dark:text-green-400 text-base mt-0.5" aria-hidden="true">check_circle</span>
                        <div className="flex-1 min-w-0"><div className="text-gray-900 dark:text-white font-medium">{p.name}</div><div className="text-xs text-gray-500 dark:text-gray-400 font-mono">{p.slug}</div></div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div id="individual-tab" className={`tab-content${tab === "individual" ? "" : " hidden"}`}>
            <div className="mb-4 flex justify-between items-center">
              <p className="text-crm text-text-secondary">Personel özel yetkiler ekleyin veya rol yetkilerini geçersiz kılın.</p>
              <div className="flex gap-2">
                <button type="button" id="bulk-grid-btn" onClick={async () => { setBulk(true); setBulkQ(""); setBulkAll(null); await loadBulk(); }} className="inline-flex items-center px-4 py-2 border border-surface-200 text-text-secondary hover:bg-surface-100 rounded text-crm">
                  <span className="material-icons text-base mr-1" aria-hidden="true">apps</span> Toplu Düzenle
                </button>
                <button type="button" id="add-permission-btn" onClick={() => { setSelErr(false); setModal(true); }} className="inline-flex items-center px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded transition-colors text-crm">
                  <span className="material-icons text-base mr-1" aria-hidden="true">add</span> Yetki Ekle
                </button>
              </div>
            </div>
            <div id="individual-permissions-container" className="space-y-4">
              {individual.length === 0 ? <p className="text-gray-500 dark:text-gray-400 text-center py-8">Bireysel yetki tanımlı değil.</p> : individual.map((p) => (
                <div key={p.id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className={`material-icons ${p.granted ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"} text-2xl`}>{p.granted ? "check_circle" : "cancel"}</span>
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">{p.name}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">{p.slug}</p>
                      {p.expires_at && <p className="text-xs text-orange-600 dark:text-orange-400 mt-1">Bitiş: {new Date(p.expires_at).toLocaleString("tr-TR")}</p>}
                    </div>
                  </div>
                  <button type="button" onClick={() => setAsk(p.id)} className="remove-permission text-red-600 dark:text-red-400 hover:text-red-700 p-2 dark:hover:text-red-300" data-id={p.id}><span className="material-icons">delete</span></button>
                </div>
              ))}
            </div>
          </div>
          <div id="effective-tab" className={`tab-content${tab === "effective" ? "" : " hidden"}`}>
            <div className="mb-4"><p className="text-crm text-text-secondary">Personel sahip olduğu tüm etkin yetkiler (rol + bireysel).</p></div>
            <div className="mb-4"><input type="text" id="effective-search" placeholder="Yetki ara..." value={effQ} onChange={(e) => setEffQ(e.target.value)} className={inp} /></div>
            <div id="effective-permissions-container" className="space-y-4">
              {effective.length === 0 ? <p className="text-gray-500 dark:text-gray-400 text-center py-8">Etkin yetki yok.</p> : effGroups(effList)}
            </div>
          </div>
        </div>
      </div>

      <div id="add-permission-modal" className={`fixed inset-0 z-50 overflow-y-auto${modal ? "" : " hidden"}`}>
        <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
          <div className="fixed inset-0 transition-opacity bg-gray-500 bg-opacity-75 dz-bg-gray-75" aria-hidden="true" />
          <div className="relative inline-block w-full max-w-2xl p-6 my-8 overflow-hidden text-left align-middle transition-all transform bg-surface-0 border border-surface-200 shadow-xl rounded">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-h3 font-semibold text-text-primary">Yetki Ekle</h3>
              <button type="button" onClick={() => { setSelErr(false); setModal(false); }} className="close-modal text-text-muted hover:text-text-secondary">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <form id="add-permission-form" className="space-y-4" onSubmit={save}>
              <div className="relative">
                <label htmlFor="permission-search" className="block text-caption font-medium text-text-secondary mb-2">Yetki Seçin <span className="text-danger-700">*</span></label>
                <div className="custom-select-wrapper" ref={wrap}>
                  <input type="text" id="permission-search" data-field="permission_id" placeholder="Yetki ara..." required value={q} autoComplete="off"
                    onFocus={() => { setOpen(true); if (opts === null) load(); }}
                    onChange={(e) => { const v = e.target.value; setQ(v); setOpen(true); clearTimeout(timer.current); if (v.length > 0) setLoading(true); timer.current = setTimeout(() => { setMore(true); load(v); }, 1000); }}
                    className={`${inp}${selErr ? " is-invalid" : ""}`} />
                  {selErr && <p className="dz-field-error text-xs mt-1" aria-live="polite">Lütfen bir yetki seçin.</p>}
                  <div id="permission-dropdown" className={`absolute z-50 w-full mt-1 bg-surface-0 border border-surface-200 rounded shadow-lg max-h-60 overflow-y-auto${open ? "" : " hidden"}`}
                    onScroll={(e) => { const t = e.currentTarget; if (t.scrollTop + t.clientHeight >= t.scrollHeight - 10 && more && !loading) load(q, page + 1, true); }}>
                    <div id="permission-options" className="py-1">
                      {err ? <div className="px-4 py-2 text-sm text-red-500 dark:text-red-400">Yükleme hatası</div>
                        : opts && opts.length === 0 ? <div className="px-4 py-2 text-sm text-gray-500 dark:text-gray-400">Sonuç bulunamadı</div>
                        : grupla(opts ?? []).map((g) => (
                          <div key={g.key}>
                            <div className="px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-900">{g.name}</div>
                            {g.items.map((p) => (
                              <div key={p.slug} className="px-4 py-2 text-sm cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-900 dark:text-white" onClick={() => { setSel(p.id); setQ(p.name); setSelErr(false); setOpen(false); }}>
                                <div className="font-medium">{p.name}</div><div className="text-xs text-gray-500 dark:text-gray-400">{p.slug}</div>
                              </div>
                            ))}
                          </div>
                        ))}
                    </div>
                    <div id="permission-loading" className={`px-4 py-2 text-crm text-text-muted text-center${loading ? "" : " hidden"}`}><span className="material-icons text-base animate-spin" aria-hidden="true">refresh</span> Yükleniyor...</div>
                  </div>
                </div>
              </div>
              <div>
                <label htmlFor="permission-type" className="block text-caption font-medium text-text-secondary mb-2">Yetki Tipi <span className="text-danger-700">*</span></label>
                <select id="permission-type" data-field="granted" required value={type} onChange={(e) => setType(e.target.value)} className={inp}>
                  <option value="1">Yetki Ver (Grant)</option><option value="0">İzni Kaldır (Revoke)</option>
                </select>
              </div>
              <div>
                <label htmlFor="expires-at" className="block text-caption font-medium text-text-secondary mb-2">Son Kullanma Tarihi (Opsiyonel)</label>
                <input type="datetime-local" id="expires-at" value={exp} onChange={(e) => setExp(e.target.value)} className={inp} />
                <p className="text-caption text-text-muted mt-1">Boş bırakılırsa süresiz olur</p>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-surface-200">
                <button type="button" onClick={() => { setSelErr(false); setModal(false); }} className="close-modal px-4 py-2 text-crm font-medium text-text-secondary bg-surface-100 hover:bg-surface-200 rounded transition-colors">İptal</button>
                <button type="submit" className="px-4 py-2 text-crm font-medium text-white bg-brand-600 hover:bg-brand-700 rounded flex items-center transition-colors"><span className="material-icons text-base mr-2" aria-hidden="true">save</span> Kaydet</button>
              </div>
            </form>
          </div>
        </div>
      </div>

      <div id="bulk-grid-modal" className={`fixed inset-0 z-50 overflow-y-auto${bulk ? "" : " hidden"}`}>
        <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
          <div className="fixed inset-0 bg-gray-500 bg-opacity-75 dz-bg-gray-75 transition-opacity bulk-grid-close" onClick={() => setBulk(false)} />
          <div className="inline-block align-bottom bg-surface-0 border border-surface-200 rounded text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-4xl sm:w-full relative">
            <div className="px-6 pt-5 pb-4 border-b border-surface-200 flex items-center justify-between">
              <h3 className="text-h3 font-semibold text-text-primary flex items-center gap-2"><span className="material-icons text-brand-600 dark:text-brand-400" aria-hidden="true">apps</span> Toplu Yetki Düzenleme</h3>
              <button type="button" onClick={() => setBulk(false)} className="bulk-grid-close text-text-muted hover:text-text-secondary"><span className="material-icons" aria-hidden="true">close</span></button>
            </div>
            <div className="px-6 py-4 max-h-[70vh] overflow-y-auto">
              <div className="flex flex-wrap items-center justify-between mb-4 gap-2">
                <input type="text" id="bulk-grid-search" placeholder="Yetki ara..." value={bulkQ} onChange={(e) => setBulkQ(e.target.value.toLowerCase().trim())} className="flex-1 min-w-[200px] h-10 px-3 text-crm bg-surface-0 text-text-primary border border-surface-200 rounded focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600" />
                <div className="text-caption text-text-muted"><span id="bulk-selected-count">{bulkSel.size}</span> yetki seçili</div>
              </div>
              <div id="bulk-grid-content" className="space-y-4">
                {bulkErr ? <div className="text-red-500 dark:text-red-400 text-sm">Yetkiler yüklenemedi.</div>
                  : !bulkAll ? <div className="text-center text-sm text-gray-500 dark:text-gray-400 py-12"><span className="material-icons text-3xl" aria-hidden="true">hourglass_empty</span><p className="mt-2">Yükleniyor...</p></div>
                  : bulkGroups.length === 0 ? <div className="text-center text-sm text-gray-500 dark:text-gray-400 py-8">Sonuç yok.</div>
                  : bulkGroups.map((g) => {
                    const all = g.items.every((p) => bulkSel.has(p.slug));
                    return (
                      <div key={g.key} className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                        <div className="bg-gray-50 dark:bg-gray-900/40 px-3 py-2 flex items-center justify-between">
                          <div className="text-sm font-semibold text-gray-800 dark:text-gray-200">{TYPE_LABELS[g.key] || g.name}</div>
                          <label className="text-xs text-gray-600 dark:text-gray-300 inline-flex items-center gap-1 cursor-pointer">
                            <input type="checkbox" className="bulk-toggle-category rounded focus:ring-2 focus:ring-blue-500" data-category={g.key} checked={all}
                              onChange={(e) => { const n = new Set(bulkSel); g.items.forEach((p) => (e.target.checked ? n.add(p.slug) : n.delete(p.slug))); setBulkSel(n); }} /> Tümünü seç
                          </label>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 p-2">
                          {g.items.map((p) => (
                            <label key={p.slug} className="flex items-start gap-2 px-2 py-1.5 rounded hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer">
                              <input type="checkbox" className="bulk-perm-cb mt-0.5 rounded focus:ring-2 focus:ring-blue-500" data-slug={p.slug} checked={bulkSel.has(p.slug)}
                                onChange={(e) => { const n = new Set(bulkSel); if (e.target.checked) n.add(p.slug); else n.delete(p.slug); setBulkSel(n); }} />
                              <div className="min-w-0 flex-1">
                                <div className="text-sm text-gray-900 dark:text-white truncate">{p.name || p.slug}</div>
                                <div className="text-[11px] text-gray-500 dark:text-gray-400 truncate font-mono">{p.slug}</div>
                              </div>
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
            <div className="px-6 py-3 bg-surface-50 border-t border-surface-200 flex justify-end gap-2">
              <button type="button" onClick={() => setBulk(false)} className="bulk-grid-close px-4 py-2 text-crm font-medium text-text-secondary bg-surface-100 hover:bg-surface-200 rounded">İptal</button>
              <button type="button" id="bulk-grid-save" onClick={saveBulk} className="px-4 py-2 text-crm font-medium text-white bg-brand-600 hover:bg-brand-700 rounded flex items-center gap-1">
                <span className={`material-icons text-base${saving ? " animate-spin" : ""}`} id="bulk-save-icon" aria-hidden="true">{saving ? "autorenew" : "save"}</span><span>Kaydet</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <AlertDialog open={ask !== null} tone="danger" title="İzin kaldırılsın mı?" text="Bu izni kaldırmak istediğinizden emin misiniz?" ok="Onayla" cancel="İptal" onCancel={() => setAsk(null)}
        onOk={async () => {
          const id = ask!; setAsk(null);
          try { const j = await removeUserPermission(userId, id); if (j.success) { toast.success("Yetki başarıyla kaldırıldı!"); router.refresh(); } else toast.error(j.message || "Yetki kaldırılırken bir hata oluştu."); }
          catch { toast.error("Yetki kaldırılırken bir hata oluştu."); }
        }} />
      <AlertDialog open={!!bulkAsk} tone="warning" title="Yetki değişiklikleri kaydedilsin mi?" text={bulkAsk?.text ?? ""} ok="Onayla" cancel="İptal"
        onOk={() => { const r = bulkAsk?.run; setBulkAsk(null); r?.(); }} onCancel={() => setBulkAsk(null)} />
    </div>
  );
}
