"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Aranabilir } from "@/components/ui/aranabilir";
import { TR_DISTRICTS } from "@/lib/tr-districts";

type Company = { id: number; name: string; city: string; district: string };
export type BranchInit = { id?: number; companyId: number | null; name: string; code: string; sgk: string; phone: string; email: string; postal: string; city: string; district: string; address: string; active: boolean };
const inp = "w-full px-3 py-2 border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600";
const lbl = "block text-sm font-medium text-text-secondary mb-1";
const Req = () => <><span className="text-red-600 dark:text-red-400" aria-hidden="true">*</span><span className="sr-only">(zorunlu)</span></>;
function konum(companies: Company[], cid: number | null) {
  const c = companies.find((x) => x.id === cid);
  if (!c?.city || !TR_DISTRICTS[c.city]) return null;
  return { city: c.city, district: c.district || "" };
}
const CITIES = Object.keys(TR_DISTRICTS).sort((a, b) => a.localeCompare(b, "tr"));

/** Orijinal #branch-form (yeni/düzenle) — POST /api/branches, PUT /api/branches/{id} */
export function BranchForm({ init, companies }: { init: BranchInit; companies: Company[] }) {
  const router = useRouter();
  const [v, setV] = useState(() => (init.id || init.city ? init : { ...init, ...(konum(companies, init.companyId) ?? {}) }));
  const [busy, setBusy] = useState(false);
  // Orijinal: il elle seçilmediyse firma değişince firmanın il/ilçesi uygulanır
  const [ilElle, setIlElle] = useState(!!init.city);
  const set = <K extends keyof BranchInit>(k: K, val: BranchInit[K]) => setV((o) => ({ ...o, [k]: val }));
  const firmaKonumu = (cid: number | null) => (ilElle ? null : konum(companies, cid));
  const districts = v.city ? [...(TR_DISTRICTS[v.city] ?? []), ...(v.district && !(TR_DISTRICTS[v.city] ?? []).includes(v.district) ? [v.district] : [])] : [];
  const cityOpts = v.city && !CITIES.includes(v.city) ? [...CITIES, v.city] : CITIES;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const govde: Record<string, unknown> = {
      company_id: v.companyId ? String(v.companyId) : "", name: v.name.trim(), code: v.code.trim(), sgk_registration_no: v.sgk.trim(), phone: v.phone.trim(), email: v.email.trim(),
      address: v.address.trim(), city: v.city, district: v.district, postal_code: v.postal.trim(), is_active: v.active,
    };
    if (init.id && v.companyId === init.companyId) delete govde.company_id;
    try {
      const r = await fetch(init.id ? `/api/branches/${init.id}` : "/api/branches", { method: init.id ? "PUT" : "POST", headers: { Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify(govde) });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.status === "success") { toast.success(d.message || "Şube kaydedildi."); router.push("/admin/branches"); router.refresh(); return; }
      if (r.status === 422 && d.errors) toast.error("Lütfen form hatalarını düzeltin.", { description: "Doğrulama Hatası" });
      else toast.error(d.message || "Şube kaydedilirken bir hata oluştu.", { description: "Hata" });
    } catch { toast.error("Şube kaydedilirken bir hata oluştu.", { description: "Hata" }); }
    setBusy(false);
  };

  return (
    <div>
      <form id="branch-form" noValidate onSubmit={submit} className="bg-surface-0 shadow rounded-lg p-4 sm:p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="company_id" className={lbl} id="dz-ars-etiket-1">Firma <Req /></label>
            <Aranabilir id="company_id" name="company_id" required labelId="dz-ars-etiket-1" placeholder="Firma seçin"
              options={[{ value: "", label: "Firma seçin" }, ...companies.map((c) => ({ value: String(c.id), label: c.name }))]}
              value={v.companyId ? String(v.companyId) : ""}
              onChange={(x) => { const cid = Number(x) || null; const loc = firmaKonumu(cid); setV((o) => ({ ...o, companyId: cid, ...(loc ?? {}) })); }} />
          </div>
          <div><label htmlFor="name" className={lbl}>Şube Adı <Req /></label><input type="text" id="name" name="name" required maxLength={255} autoComplete="off" value={v.name} onChange={(e) => set("name", e.target.value)} className={inp} /></div>
          <div><label htmlFor="code" className={lbl}>Şube Kodu</label><input type="text" id="code" name="code" maxLength={50} autoComplete="off" value={v.code} onChange={(e) => set("code", e.target.value)} className={inp} /></div>
          <div><label htmlFor="sgk_registration_no" className={lbl}>SGK Sicil No</label><input type="text" id="sgk_registration_no" name="sgk_registration_no" maxLength={50} autoComplete="off" value={v.sgk} onChange={(e) => set("sgk", e.target.value)} className={inp} /></div>
          <div><label htmlFor="phone" className={lbl}>Telefon</label><input type="text" id="phone" name="phone" maxLength={20} autoComplete="off" value={v.phone} onChange={(e) => set("phone", e.target.value)} className={inp} /></div>
          <div><label htmlFor="email" className={lbl}>E-posta</label><input type="email" id="email" name="email" maxLength={255} autoComplete="off" value={v.email} onChange={(e) => set("email", e.target.value)} className={inp} /></div>
          <div><label htmlFor="postal_code" className={lbl}>Posta Kodu</label><input type="text" id="postal_code" name="postal_code" maxLength={10} autoComplete="off" value={v.postal} onChange={(e) => set("postal", e.target.value)} className={inp} /></div>
          <div>
            <label htmlFor="city" className={lbl}>Şehir</label>
            <select id="city" name="city" value={v.city} onChange={(e) => { setIlElle(true); setV((o) => ({ ...o, city: e.target.value, district: "" })); }} className={inp}>
              <option value="">Seçiniz</option>
              {cityOpts.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="district" className={lbl}>İlçe</label>
            <select id="district" name="district" disabled={!v.city} value={v.district} onChange={(e) => set("district", e.target.value)} className={`${inp} disabled:opacity-50 disabled:cursor-not-allowed`}>
              {v.city ? <><option value="">Seçiniz</option>{districts.map((d) => <option key={d} value={d}>{d}</option>)}</> : <option value="">Önce şehir seçiniz</option>}
            </select>
          </div>
          <div className="md:col-span-2"><label htmlFor="address" className={lbl}>Adres</label><textarea id="address" name="address" rows={3} maxLength={500} autoComplete="off" value={v.address} onChange={(e) => set("address", e.target.value)} className={inp} /></div>
          <div className="md:col-span-2"><label className="inline-flex items-center gap-2 text-sm text-text-secondary"><input type="checkbox" id="is_active" name="is_active" value="1" checked={v.active} onChange={(e) => set("active", e.target.checked)} /> Şube aktif</label></div>
        </div>
        <div className="flex items-center justify-end gap-3">
          <Link href="/admin/branches" className="inline-flex items-center justify-center h-10 px-4 rounded text-crm font-medium bg-surface-100 text-text-secondary border border-surface-200 hover:bg-surface-200 transition-colors">Vazgeç</Link>
          <button type="submit" id="branch-submit" disabled={busy} className="inline-flex items-center justify-center h-10 px-4 rounded text-crm font-medium bg-brand-600 text-white border border-brand-700 hover:bg-brand-700 disabled:opacity-50 disabled:pointer-events-none transition-colors">Kaydet</button>
        </div>
      </form>
    </div>
  );
}
