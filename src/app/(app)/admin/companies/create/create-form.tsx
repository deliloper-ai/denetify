"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { taslakSil } from "@/components/shell/form-autosave";
import { toast } from "sonner";
import { Select2 } from "@/components/ui/select2";
import { TR_DISTRICTS } from "@/lib/tr-districts";
import { bicimle, sade } from "@/lib/telefon";

export const CITIES = Object.keys(TR_DISTRICTS).sort();
export const inp = "w-full px-3 py-2 border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600";
export const lbl = "block text-sm font-medium text-text-secondary mb-1";
export const h2 = "text-h3 font-semibold text-text-primary mb-4 flex items-center border-b border-surface-200 pb-3";
export const toggle = "w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600";
const addBtn = "text-sm text-brand-600 dark:text-brand-400 hover:text-brand-700 flex items-center py-1.5";
const rmBtn = "px-3 py-2 rounded-md text-red-600 dark:text-red-400 hover:text-red-700 focus:outline-none focus:ring-2 focus:ring-brand-600 dark:hover:text-red-300";
export const Star = () => <span className="text-red-500 dark:text-red-400">*</span>;
export const btnGray = "inline-flex items-center justify-center gap-2 font-medium leading-none select-none transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 h-10 px-4 text-crm rounded bg-surface-100 text-text-primary border border-surface-200 hover:bg-surface-200 hover:text-text-primary active:bg-surface-300 focus-visible:ring-brand-600 dark:bg-surface-50 dark:text-text-primary dark:border-surface-200 dark:hover:bg-surface-100 dark:hover:text-text-primary dark:active:bg-surface-200";
export const btnBlue = "inline-flex items-center justify-center gap-2 font-medium leading-none select-none transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 h-10 px-4 text-crm rounded bg-brand-600 text-white border border-brand-700 hover:bg-brand-700 hover:text-white active:bg-brand-800 focus-visible:ring-brand-600 dark:bg-brand-600 dark:text-white dark:border-brand-500 dark:hover:bg-brand-700 dark:hover:text-white";

type Row = { k: number; v: string };
export type Ref = { id: number; name: string; is_staff: boolean };
let seq = 0;
const row = (): Row => ({ k: ++seq, v: "" });

/** Orijinal OSM Nominatim konum tespiti (il + ilçe) */
export async function geocode(city: string, district: string) {
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(`${district} ${city}`)}`);
  const d = await r.json();
  return Array.isArray(d) && d.length ? { lat: Number(parseFloat(d[0].lat).toFixed(8)), lon: Number(parseFloat(d[0].lon).toFixed(8)) } : null;
}

export function Err({ id, e }: { id: string; e: Record<string, string> }) {
  return <p className={`text-xs text-red-500 dark:text-red-400 mt-1 error-message${e[id] ? "" : " hidden"}`} id={`${id}-error`}>{e[id] ?? ""}</p>;
}

/** "Bu Firmayı Kim Getirdi?" — orijinal satır içi betik (referrer-candidates) */
export function Referrer({ value, onChange }: { value: Ref | null; onChange: (r: Ref | null) => void }) {
  const [src, setSrc] = useState("0");
  const [q, setQ] = useState("");
  const [box, setBox] = useState<{ note?: string; err?: boolean; rows?: Ref[] } | null>(null);
  const wrap = useRef<HTMLDivElement>(null), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setBox(null); };
    document.addEventListener("click", h);
    return () => document.removeEventListener("click", h);
  }, []);
  const search = async (s = src, text = q) => {
    try {
      let url = `/api/companies/referrer-candidates?is_staff=${s}`;
      if (text.trim()) url += `&search=${encodeURIComponent(text.trim())}`;
      const r = await fetch(url, { headers: { Accept: "application/json" } });
      if (!r.ok) { setBox({ note: r.status === 403 ? "Bu listeyi görme yetkiniz yok (companies.view gerekiyor)." : `Liste alınamadı (HTTP ${r.status}).`, err: true }); return; }
      const j = await r.json();
      const rows: Ref[] = Array.isArray(j.data) ? j.data : [];
      setBox(rows.length ? { rows } : { note: text.trim() ? "Eşleşen kişi bulunamadı." : "Kayıt yok." });
    } catch { setBox({ note: "Bağlantı hatası: liste alınamadı.", err: true }); }
  };
  return (
    <div>
      <label htmlFor="ref_search" className={lbl}>Bu Firmayı Kim Getirdi?</label>
      <div className="flex flex-col sm:flex-row gap-2">
        <select id="ref_source" value={src} onChange={(e) => { setSrc(e.target.value); onChange(null); setQ(""); search(e.target.value, ""); }} className="w-full sm:w-auto h-10 px-2 text-sm bg-surface-0 text-text-primary border border-surface-200 rounded focus:outline-none focus:ring-2 focus:ring-brand-600">
          <option value="0">Firma Yetkilisi</option><option value="1">Personel</option>
        </select>
        <div ref={wrap} className="relative flex-1">
          <input type="text" id="ref_search" autoComplete="off" placeholder={value?.name || "İsim ara…"} value={q} onFocus={() => search()}
            onChange={(e) => { setQ(e.target.value); clearTimeout(timer.current); const t = e.target.value; timer.current = setTimeout(() => search(src, t), 300); }}
            className="w-full h-10 px-3 text-sm bg-surface-0 text-text-primary border border-surface-200 rounded focus:outline-none focus:ring-2 focus:ring-brand-600" />
          <input type="hidden" id="referred_by_user_id" name="referred_by_user_id" value={value?.id ?? ""} />
          <div className={`${box ? "" : "hidden "}absolute z-20 left-0 right-0 mt-1 max-h-48 overflow-y-auto border border-surface-200 rounded bg-surface-0 shadow`}>
            {box?.note && <div className={`px-3 py-2 text-xs ${box.err ? "text-red-600 dark:text-red-400" : "text-text-muted"}`}>{box.note}</div>}
            {box?.rows?.map((u) => (
              <button key={u.id} type="button" onClick={() => { onChange(u); setQ(""); setBox(null); }} className="w-full text-left px-3 py-1.5 text-sm hover:bg-surface-100 flex items-center gap-2">
                <span className="material-icons text-[14px] text-brand-600 dark:text-brand-400">{u.is_staff ? "badge" : "person"}</span><span>{u.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className={`mt-1 ${value ? "inline-flex" : "hidden"} items-center gap-2 px-2 py-1 bg-brand-50 dark:bg-brand-900/30 rounded text-xs text-brand-700 dark:text-brand-200`}>
        <span className="material-icons text-[14px]" aria-hidden="true">{value?.is_staff ? "badge" : "person"}</span>
        <span>{value?.name}</span>
        <span className="text-text-muted">{value ? (value.is_staff ? "· Personel" : "· Firma Yetkilisi") : ""}</span>
        <button type="button" onClick={() => { onChange(null); setQ(""); setBox(null); }} className="text-text-muted hover:text-red-600 leading-none dark:hover:text-red-400"><span className="material-icons text-[14px]" aria-hidden="true">close</span></button>
      </div>
      <p className="text-xs text-text-muted mt-1">İsteğe bağlı. Referans raporu bu alandan beslenir.</p>
    </div>
  );
}

export function CompanyCreateForm({ sectors: initSectors, canSector }: { sectors: { id: number; name: string }[]; canSector: boolean }) {
  const router = useRouter();
  const [f, setF] = useState({ name: "", city: "", district: "", sector_id: "", address: "", tax_office: "", tax_number: "", invoice_title: "", sgk_registration_no: "", discount_rate: "", invoice_due_days: "", invoice_city: "", invoice_district: "", invoice_address: "", phone: "", email: "", contact_person_name: "" });
  const set = (k: keyof typeof f, v: string) => setF((o) => ({ ...o, [k]: v }));
  const [geo, setGeo] = useState<{ lat: number; lon: number } | null>(null);
  const [igeo, setIgeo] = useState<{ lat: number; lon: number } | null>(null);
  const [sectors, setSectors] = useState(initSectors);
  const [muh, setMuh] = useState(false);
  const [diffInv, setDiffInv] = useState(false);
  const [contact, setContact] = useState(true);
  const [ref, setRef] = useState<Ref | null>(null);
  const [titles, setTitles] = useState<Row[]>(() => [{ k: -1, v: "" }]);
  const [emails, setEmails] = useState<Row[]>(() => [{ k: -2, v: "" }]);
  const [phones, setPhones] = useState<Row[]>(() => [{ k: -3, v: "" }]);
  const [sq, setSq] = useState<{ open: boolean; name: string; busy: boolean }>({ open: false, name: "", busy: false });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const sqInput = useRef<HTMLInputElement>(null);

  const konum = async (city: string, district: string, fatura = false) => {
    if (!city || !district) return;
    try {
      const g = await geocode(city, district);
      if (fatura) { if (g) { setIgeo(g); toast.success("Fatura adresi konumu tespit edildi!", { duration: 2000 }); } return; }
      if (g) { setGeo(g); toast.success("Konum tespit edildi!", { duration: 2000 }); } else toast.warning("Konum tespit edilemedi.", { duration: 2000 });
    } catch { if (!fatura) toast.error("Konum tespit edilirken hata oluştu.", { duration: 2000 }); }
  };
  const invTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const sektorKaydet = async () => {
    const ad = sq.name.trim();
    if (!ad) { toast.error("Sektör adı zorunludur.", { description: "Hata" }); return; }
    setSq((o) => ({ ...o, busy: true }));
    try {
      const r = await fetch("/api/sectors", { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify({ name: ad, is_active: true }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.success === false || !j.data) {
        if (r.status === 422 && j.errors?.name) { setErrs((o) => ({ ...o, "sector-hizli-ad": j.errors.name[0] })); return; }
        toast.error(j.message || "Sektör eklenemedi.", { description: "Hata" }); return;
      }
      setSectors((o) => [...o, j.data]); set("sector_id", String(j.data.id));
      setSq({ open: false, name: "", busy: false }); setErrs((o) => { const n = { ...o }; delete n["sector-hizli-ad"]; return n; });
      toast.success("Sektör eklendi ve seçildi.");
    } catch { toast.error("Sunucuya ulaşılamadı.", { description: "Hata" }); }
    finally { setSq((o) => ({ ...o, busy: false })); }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrs({});
    setBusy(true);
    const fd = new FormData();
    fd.append("name", f.name.trim()); fd.append("city", f.city); fd.append("district", f.district); fd.append("address", f.address.trim());
    fd.append("latitude", geo ? String(geo.lat) : ""); fd.append("longitude", geo ? String(geo.lon) : "");
    fd.append("tax_office", f.tax_office.trim()); fd.append("tax_number", f.tax_number.trim()); fd.append("invoice_title", f.invoice_title.trim()); fd.append("sgk_registration_no", f.sgk_registration_no.trim());
    fd.append("phone", f.phone.trim()); fd.append("email", f.email.trim()); fd.append("referred_by_user_id", ref ? String(ref.id) : ""); fd.append("sector_id", f.sector_id);
    fd.append("discount_rate", f.discount_rate || "0"); fd.append("invoice_due_days", f.invoice_due_days || "0"); fd.append("is_active", "1");
    if (diffInv) {
      fd.append("has_different_invoice_address", "1"); fd.append("invoice_city", f.invoice_city); fd.append("invoice_district", f.invoice_district); fd.append("invoice_address", f.invoice_address.trim());
      fd.append("invoice_latitude", igeo ? String(igeo.lat) : ""); fd.append("invoice_longitude", igeo ? String(igeo.lon) : "");
    } else fd.append("has_different_invoice_address", "0");
    if (contact) {
      const name = f.contact_person_name.trim();
      const jt = titles.map((t) => t.v.trim()).filter(Boolean), em = emails.map((t) => t.v.trim()).filter(Boolean), ph = phones.map((t) => sade(t.v)).filter(Boolean);
      const stop = (msg: string, key: string, field: string) => {
        toast.error(msg, { description: "Hata" }); setErrs({ [key]: field }); setBusy(false);
        const el = key === "contact_person_name" ? document.getElementById(key) : document.querySelector<HTMLInputElement>(key === "contact_job_title" ? 'input[name="job_titles[]"]' : 'input[name="contact_emails[]"]');
        el?.focus();
      };
      if (!name) return stop("Yetkili adı zorunludur!", "contact_person_name", "Yetkili adı zorunludur.");
      if (!jt.length) return stop("En az 1 görev/ünvan giriniz!", "contact_job_title", "En az 1 görev/ünvan giriniz.");
      if (!em.length) return stop("En az 1 e-posta adresi giriniz!", "contact_emails.0", "En az 1 e-posta adresi giriniz.");
      fd.append("contact_person_name", name); fd.append("contact_person_email", em[0]); fd.append("contact_role_id", ""); fd.append("contact_job_title", jt.join(", "));
      em.forEach((x, i) => fd.append(`contact_emails[${i}]`, x));
      if (ph.length) { fd.append("contact_person_phone", ph[0]); ph.forEach((x, i) => fd.append(`contact_phones[${i}]`, x)); }
    }
    try {
      const r = await fetch("/api/companies", { method: "POST", headers: { Accept: "application/json" }, body: fd });
      const d = await r.json();
      if (r.ok && d.success) {
        if (d.data.contact_user_password) { sessionStorage.setItem("new_user_email", d.data.contact_person_email); sessionStorage.setItem("new_user_password", d.data.contact_user_password); }
        else sessionStorage.setItem("company_action_message", "Firma başarıyla oluşturuldu!");
        taslakSil(document.getElementById("company-form") as HTMLFormElement | null);
        router.push("/admin/companies"); router.refresh();
        return;
      }
      if (d.errors) {
        const m: Record<string, string> = {};
        for (const [k, v] of Object.entries(d.errors as Record<string, string[] | string>)) m[k === "contact_person_email" ? "contact_emails.0" : k] = Array.isArray(v) ? v[0] : v;
        if (Object.keys(m).some((k) => ["tax_office", "tax_number", "invoice_title", "sgk_registration_no", "discount_rate", "invoice_due_days", "invoice_city", "invoice_district", "invoice_address", "referred_by_user_id"].includes(k))) setMuh(true);
        setErrs(m);
        toast.error("Lütfen form hatalarını düzeltin.", { description: "Doğrulama Hatası" });
      } else toast.error(d.message || "Firma oluşturulurken bir hata oluştu.", { description: "Hata" });
    } catch { toast.error("Firma oluşturulurken bir hata oluştu.", { description: "Hata" }); }
    setBusy(false);
  };
  const bad = (k: string) => (errs[k] ? " border-red-500" : "");
  const listRows = (rows: Row[], setRows: (r: Row[]) => void, mk: (r: Row, i: number) => React.ReactNode) => rows.map((r, i) => (
    <div key={r.k} className="flex gap-2">
      {mk(r, i)}
      {i > 0 && <button type="button" aria-label="Satırı kaldır" onClick={() => setRows(rows.filter((x) => x.k !== r.k))} className={rmBtn}><span className="material-icons text-base">close</span></button>}
    </div>
  ));
  const upd = (rows: Row[], setRows: (r: Row[]) => void, k: number, v: string) => setRows(rows.map((x) => (x.k === k ? { ...x, v } : x)));

  return (
    <div>
      <form id="company-form" data-autosave="company-create" noValidate onSubmit={submit}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-surface-0 shadow rounded-lg p-6">
            <h2 className={h2}><span className="material-icons text-xl mr-2" aria-hidden="true">business</span> Genel Bilgiler</h2>
            <div className="space-y-4">
              <div>
                <label htmlFor="name" className={lbl}>Firma Adı <Star /></label>
                <input type="text" id="name" name="name" required maxLength={255} value={f.name} onChange={(e) => set("name", e.target.value)} className={inp + bad("name")} placeholder="Firma adını giriniz" />
                <Err id="name" e={errs} />
              </div>
              <div>
                <label htmlFor="city" className={lbl}>Şehir <Star /></label>
                <Select2 id="city" name="city" options={CITIES} value={f.city} placeholder="Şehir seçiniz" invalid={!!errs.city} onChange={(v) => { setF((o) => ({ ...o, city: v, district: "" })); }} />
                <Err id="city" e={errs} />
              </div>
              <div>
                <label htmlFor="district" className={lbl}>Semt/İlçe <Star /></label>
                <Select2 id="district" name="district" options={f.city ? TR_DISTRICTS[f.city] ?? [] : []} value={f.district} disabled={!f.city} invalid={!!errs.district}
                  placeholder={f.city ? "Seçiniz" : "Önce şehir seçiniz"} onChange={(v) => { set("district", v); konum(f.city, v); }} />
                <Err id="district" e={errs} />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="sector_id" className="block text-sm font-medium text-text-secondary">Sektör</label>
                  {canSector && (
                    <button type="button" aria-expanded={sq.open} onClick={() => { setSq((o) => ({ ...o, open: !o.open })); setTimeout(() => sqInput.current?.focus(), 0); }} className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 dark:text-brand-400 hover:text-brand-700 transition-colors">
                      <span className="material-icons text-[16px]" aria-hidden="true">add</span> Yeni sektör
                    </button>
                  )}
                </div>
                {canSector && (
                  <div className={sq.open ? "mb-2 gap-2 flex" : "hidden mb-2 gap-2"}>
                    <input ref={sqInput} type="text" maxLength={255} placeholder="Sektör adı" aria-label="Yeni sektör adı" value={sq.name} onChange={(e) => setSq((o) => ({ ...o, name: e.target.value }))}
                      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); sektorKaydet(); } }}
                      className={"flex-1 min-w-0 px-3 py-2 border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600" + bad("sector-hizli-ad")} />
                    <button type="button" disabled={sq.busy} onClick={sektorKaydet} className="px-3 py-2 text-sm font-medium bg-brand-600 hover:bg-brand-700 text-white rounded-md disabled:opacity-50">Ekle</button>
                  </div>
                )}
                {errs["sector-hizli-ad"] && <p className="text-xs text-red-500 dark:text-red-400 mb-2">{errs["sector-hizli-ad"]}</p>}
                <select id="sector_id" name="sector_id" value={f.sector_id} onChange={(e) => set("sector_id", e.target.value)} className={inp}>
                  <option value="">Sektör seçiniz</option>
                  {sectors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <Err id="sector_id" e={errs} />
              </div>
              <div>
                <label htmlFor="address" className={lbl}>Adres <Star /></label>
                <textarea id="address" name="address" rows={3} required maxLength={1000} value={f.address} onChange={(e) => set("address", e.target.value)} className={inp + bad("address")} placeholder="Detaylı adres giriniz" />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Adres girildiğinde otomatik konum tespit edilecektir</p>
                <Err id="address" e={errs} />
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-surface-0 shadow rounded-lg p-6">
              <h2 className={h2}>
                <button type="button" aria-expanded={muh} onClick={() => setMuh(!muh)} className="w-full flex items-center text-left">
                  <span className="material-icons text-xl mr-2" aria-hidden="true">receipt_long</span> <span className="flex-1">Muhasebe Ayarları</span>
                  <span className="text-xs font-normal text-text-muted mr-2">İsteğe bağlı</span><span className="material-icons text-xl" aria-hidden="true">{muh ? "expand_less" : "expand_more"}</span>
                </button>
              </h2>
              <div className={muh ? "space-y-4" : "space-y-4 hidden"}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div><label htmlFor="tax_office" className={lbl}>Vergi Dairesi</label><input type="text" id="tax_office" maxLength={255} value={f.tax_office} onChange={(e) => set("tax_office", e.target.value)} className={inp + bad("tax_office")} placeholder="Vergi dairesi adı" /><Err id="tax_office" e={errs} /></div>
                  <div><label htmlFor="tax_number" className={lbl}>Vergi No</label><input inputMode="numeric" type="text" id="tax_number" maxLength={50} value={f.tax_number} onChange={(e) => set("tax_number", e.target.value)} className={inp + bad("tax_number")} placeholder="Vergi numarası" /><Err id="tax_number" e={errs} /></div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div><label htmlFor="invoice_title" className={lbl}>Fatura Ünvanı</label><input type="text" id="invoice_title" maxLength={255} value={f.invoice_title} onChange={(e) => set("invoice_title", e.target.value)} className={inp + bad("invoice_title")} placeholder="Fatura ünvanı" /><Err id="invoice_title" e={errs} /></div>
                  <div><label htmlFor="sgk_registration_no" className={lbl}>SGK Sicil No</label><input type="text" id="sgk_registration_no" maxLength={50} value={f.sgk_registration_no} onChange={(e) => set("sgk_registration_no", e.target.value)} className={inp + bad("sgk_registration_no")} placeholder="SGK sicil numarası" /><Err id="sgk_registration_no" e={errs} /></div>
                  <Referrer value={ref} onChange={setRef} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div><label htmlFor="discount_rate" className={lbl}>Teklif İndirim Oranı (%)</label><input type="number" inputMode="decimal" id="discount_rate" min={0} max={100} step={0.01} value={f.discount_rate} onChange={(e) => set("discount_rate", e.target.value)} className={inp + bad("discount_rate")} placeholder="0.00" /><Err id="discount_rate" e={errs} /></div>
                  <div><label htmlFor="invoice_due_days" className={lbl}>Fatura Vadesi (Gün)</label><input type="number" inputMode="numeric" id="invoice_due_days" min={0} max={365} value={f.invoice_due_days} onChange={(e) => set("invoice_due_days", e.target.value)} className={inp + bad("invoice_due_days")} placeholder="0" /><Err id="invoice_due_days" e={errs} /></div>
                </div>
                <div>
                  <div className="flex items-center gap-3 mb-3">
                    <label className="relative inline-flex items-center cursor-pointer"><input type="checkbox" id="has_different_invoice_address" checked={diffInv} onChange={(e) => setDiffInv(e.target.checked)} className="sr-only peer" /><div className={toggle} /></label>
                    <span className="text-sm font-medium text-text-secondary">Firmanın farklı bir fatura adresi bulunmaktadır</span>
                  </div>
                  <div className={diffInv ? "space-y-3" : "space-y-3 hidden"}>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div><label htmlFor="invoice_city" className={lbl}>Fatura İl</label><Select2 id="invoice_city" options={CITIES} value={f.invoice_city} placeholder="Fatura ili seçiniz" onChange={(v) => setF((o) => ({ ...o, invoice_city: v, invoice_district: "" }))} /><Err id="invoice_city" e={errs} /></div>
                      <div><label htmlFor="invoice_district" className={lbl}>Fatura İlçe</label><Select2 id="invoice_district" options={f.invoice_city ? TR_DISTRICTS[f.invoice_city] ?? [] : []} value={f.invoice_district} disabled={!f.invoice_city} placeholder={f.invoice_city ? "Seçiniz" : "Önce il seçiniz"} onChange={(v) => { set("invoice_district", v); konum(f.invoice_city, v, true); }} /><Err id="invoice_district" e={errs} /></div>
                    </div>
                    <div>
                      <label htmlFor="invoice_address" className={lbl}>Fatura Adresi</label>
                      <textarea id="invoice_address" rows={2} maxLength={1000} value={f.invoice_address} onChange={(e) => { set("invoice_address", e.target.value); clearTimeout(invTimer.current); invTimer.current = setTimeout(() => konum(f.invoice_city, f.invoice_district, true), 1000); }} className={inp + bad("invoice_address")} placeholder="Fatura adresi" />
                      <Err id="invoice_address" e={errs} />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-surface-0 shadow rounded-lg p-6">
              <h2 className={h2}><span className="material-icons text-xl mr-2" aria-hidden="true">call</span> Firma İletişim Bilgileri</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="phone" className={lbl}>Firma Telefonu</label>
                  <input inputMode="tel" type="tel" id="phone" maxLength={20} autoComplete="off" value={f.phone} onChange={(e) => set("phone", bicimle(e.target.value))} className={inp + bad("phone")} placeholder="0212 555 00 00" aria-describedby="phone-hint" />
                  <p className="text-xs text-text-muted mt-1" id="phone-hint">Raporlarda önce firma yetkilisinin bilgileri kullanılır; yetkili bilgisi yoksa bu alan kullanılır.</p>
                  <Err id="phone" e={errs} />
                </div>
                <div>
                  <label htmlFor="email" className={lbl}>Firma E-postası</label>
                  <input autoCapitalize="none" spellCheck={false} type="email" id="email" maxLength={255} autoComplete="off" value={f.email} onChange={(e) => set("email", e.target.value)} className={inp + bad("email")} placeholder="info@firma.com" aria-describedby="email-hint" />
                  <p className="text-xs text-text-muted mt-1" id="email-hint">Raporlarda önce firma yetkilisinin bilgileri kullanılır; yetkili bilgisi yoksa bu alan kullanılır.</p>
                  <Err id="email" e={errs} />
                </div>
              </div>
            </div>

            <div className="bg-surface-0 shadow rounded-lg p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4 border-b border-surface-200 pb-3">
                <h2 className="text-h3 font-semibold text-text-primary flex items-center"><span className="material-icons text-xl mr-2" aria-hidden="true">person</span> Yetkili Bilgileri</h2>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input type="checkbox" id="enable_contact" className="sr-only peer" checked={contact} onChange={(e) => setContact(e.target.checked)} />
                  <div className={"shrink-0 " + toggle} />
                  <span className="ml-3 text-sm text-text-secondary">Yetkili bilgilerini girmek istiyorum</span>
                </label>
              </div>
              <div className={contact ? "space-y-4" : "space-y-4 hidden"}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact_person_name" className={lbl}>Firma Yetkilisi (Ad Soyad) <Star /></label>
                    <input type="text" id="contact_person_name" maxLength={255} autoComplete="off" value={f.contact_person_name} onChange={(e) => set("contact_person_name", e.target.value)} className={inp + bad("contact_person_name")} placeholder="Örn: Ahmet Yılmaz" />
                    <Err id="contact_person_name" e={errs} />
                  </div>
                  <div>
                    <label className={lbl}>Görev/Ünvan <Star /></label>
                    <div className="space-y-2 mb-2">
                      {listRows(titles, setTitles, (r, i) => <input type="text" name="job_titles[]" maxLength={255} autoComplete="off" value={r.v} onChange={(e) => upd(titles, setTitles, r.k, e.target.value)} className={"flex-1 px-3 py-2 border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600" + (i === 0 ? bad("contact_job_title") : "")} placeholder={i === 0 ? "Örn: Genel Müdür" : "Örn: Satış Müdürü"} />)}
                    </div>
                    {errs.contact_job_title && <p className="text-xs text-red-500 dark:text-red-400 -mt-1 mb-1">{errs.contact_job_title}</p>}
                    <button type="button" onClick={() => setTitles([...titles, row()])} className={addBtn}><span className="material-icons text-base mr-1" aria-hidden="true">add</span> Ek Görev/Ünvan Ekle</button>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={lbl}>E-Posta Adresleri <Star /></label>
                    <div className="space-y-2 mb-2">
                      {listRows(emails, setEmails, (r, i) => <input autoCapitalize="none" spellCheck={false} type="email" name="contact_emails[]" autoComplete="off" value={r.v} onChange={(e) => upd(emails, setEmails, r.k, e.target.value)} className={"flex-1 px-3 py-2 border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600" + bad(`contact_emails.${i}`)} placeholder="ornek@firma.com" />)}
                    </div>
                    {Object.entries(errs).filter(([k]) => k.startsWith("contact_emails.")).slice(0, 1).map(([k, v]) => <p key={k} className="text-xs text-red-500 dark:text-red-400 -mt-1 mb-1">{v}</p>)}
                    <button type="button" onClick={() => setEmails([...emails, row()])} className={addBtn}><span className="material-icons text-base mr-1" aria-hidden="true">add</span> Ek E-Posta Ekle</button>
                  </div>
                  <div>
                    <label className={lbl}>Telefon Numaraları</label>
                    <div className="space-y-2 mb-2">
                      {listRows(phones, setPhones, (r) => <input inputMode="tel" type="tel" name="contact_phones[]" autoComplete="off" value={r.v} onChange={(e) => upd(phones, setPhones, r.k, bicimle(e.target.value))} className="flex-1 px-3 py-2 border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600" placeholder="0555 123 00 02" />)}
                    </div>
                    <button type="button" onClick={() => setPhones([...phones, row()])} className={addBtn}><span className="material-icons text-base mr-1" aria-hidden="true">add</span> Ek Telefon Ekle</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-3 bg-surface-0 border border-surface-200 shadow-sm rounded p-6">
          <Link href="/admin/companies" className={btnGray}><span className="truncate">İptal</span></Link>
          <button type="submit" disabled={busy} className={btnBlue}>
            {busy ? <><span className="material-icons text-base mr-2 animate-spin">refresh</span>Kaydediliyor...</> : <><span aria-hidden="true" className="material-icons text-lg leading-none">save</span><span className="truncate">Kaydet</span></>}
          </button>
        </div>
      </form>
    </div>
  );
}
