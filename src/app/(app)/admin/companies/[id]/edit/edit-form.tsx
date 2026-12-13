"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { taslakSil } from "@/components/shell/form-autosave";
import { toast } from "sonner";
import { Select2 } from "@/components/ui/select2";
import { TR_DISTRICTS } from "@/lib/tr-districts";
import { bicimle } from "@/lib/telefon";
import { CITIES, Err, Referrer, Star, btnBlue, btnGray, geocode, h2, inp, lbl, toggle, type Ref } from "../../create/create-form";

export type EditCompany = {
  id: number; name: string; city: string; district: string; address: string; lat: number | null; lng: number | null; sector_id: number | null;
  phone: string; email: string; tax_office: string; tax_number: string; invoice_title: string; sgk_registration_no: string;
  discount_rate: string; invoice_due_days: string; has_diff: boolean; invoice_city: string; invoice_district: string; invoice_address: string;
  is_active: boolean; referrer: Ref | null;
};

/** Orijinal /admin/companies/{id}/edit — #company-form (companies-edit.js) */
export function CompanyEditForm({ c, sectors }: { c: EditCompany; sectors: { id: number; name: string }[] }) {
  const router = useRouter();
  // select2: listede olmayan il/ilçe (ör. "Örnek İl") seçili görünmez — orijinal davranış
  const city0 = TR_DISTRICTS[c.city] ? c.city : "";
  const icity0 = TR_DISTRICTS[c.invoice_city] ? c.invoice_city : "";
  const [f, setF] = useState({
    name: c.name, city: city0, district: city0 && TR_DISTRICTS[city0]!.includes(c.district) ? c.district : "", sector_id: c.sector_id ? String(c.sector_id) : "", address: c.address,
    phone: c.phone, email: c.email, tax_office: c.tax_office, tax_number: c.tax_number, invoice_title: c.invoice_title, sgk_registration_no: c.sgk_registration_no,
    discount_rate: c.discount_rate || "0", invoice_due_days: c.invoice_due_days || "0",
    invoice_city: icity0, invoice_district: icity0 && TR_DISTRICTS[icity0]!.includes(c.invoice_district) ? c.invoice_district : "", invoice_address: c.invoice_address,
  });
  const set = (k: keyof typeof f, v: string) => setF((o) => ({ ...o, [k]: v }));
  const [geo, setGeo] = useState(c.lat != null && c.lng != null ? { lat: c.lat, lon: c.lng } : null);
  const [igeo, setIgeo] = useState<{ lat: number; lon: number } | null>(null);
  const [diffInv, setDiffInv] = useState(c.has_diff);
  const [ref, setRef] = useState<Ref | null>(c.referrer);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const invTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Orijinal loadCompanyData: alanlar dolunca kısa bildirim
  useEffect(() => { toast.success("Firma bilgileri yüklendi", { duration: 2000 }); }, []);

  const konum = async (city: string, district: string, fatura = false) => {
    if (!city || !district) return;
    try {
      const g = await geocode(city, district);
      if (fatura) { if (g) { setIgeo(g); toast.success("Fatura adresi konumu tespit edildi!", { duration: 2000 }); } return; }
      if (g) { setGeo(g); toast.success("Konum tespit edildi!", { duration: 2000 }); } else toast.warning("Konum tespit edilemedi.", { duration: 2000 });
    } catch { if (!fatura) toast.error("Konum tespit edilirken hata oluştu.", { duration: 2000 }); }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrs({});
    setBusy(true);
    const fd = new FormData();
    fd.append("_method", "PUT");
    fd.append("name", f.name.trim()); fd.append("city", f.city); fd.append("district", f.district); fd.append("address", f.address.trim());
    fd.append("latitude", geo ? String(geo.lat) : ""); fd.append("longitude", geo ? String(geo.lon) : "");
    fd.append("phone", f.phone.trim()); fd.append("email", f.email.trim());
    fd.append("tax_office", f.tax_office.trim()); fd.append("tax_number", f.tax_number.trim()); fd.append("invoice_title", f.invoice_title.trim()); fd.append("sgk_registration_no", f.sgk_registration_no.trim());
    fd.append("referred_by_user_id", ref ? String(ref.id) : ""); fd.append("sector_id", f.sector_id);
    fd.append("discount_rate", f.discount_rate || "0"); fd.append("invoice_due_days", f.invoice_due_days || "0"); fd.append("is_active", c.is_active ? "1" : "0");
    if (diffInv) {
      fd.append("has_different_invoice_address", "1"); fd.append("invoice_city", f.invoice_city); fd.append("invoice_district", f.invoice_district); fd.append("invoice_address", f.invoice_address.trim());
      fd.append("invoice_latitude", igeo ? String(igeo.lat) : ""); fd.append("invoice_longitude", igeo ? String(igeo.lon) : "");
    } else fd.append("has_different_invoice_address", "0");
    try {
      const r = await fetch(`/api/companies/${c.id}`, { method: "POST", headers: { Accept: "application/json" }, body: fd });
      const d = await r.json();
      if (r.ok && d.success) {
        sessionStorage.setItem("company_action_message", "Firma başarıyla güncellendi!");
        taslakSil(document.getElementById("company-form") as HTMLFormElement | null);
        router.push("/admin/companies"); router.refresh();
        return;
      }
      if (d.errors) {
        const m: Record<string, string> = {};
        for (const [k, v] of Object.entries(d.errors as Record<string, string[] | string>)) m[k] = Array.isArray(v) ? v[0]! : v;
        setErrs(m);
        toast.error("Lütfen form hatalarını düzeltin.", { description: "Doğrulama Hatası" });
      } else toast.error(d.message || "Firma güncellenirken bir hata oluştu.", { description: "Hata" });
    } catch { toast.error("Firma güncellenirken bir hata oluştu.", { description: "Hata" }); }
    setBusy(false);
  };
  const bad = (k: string) => (errs[k] ? " border-red-500" : "");

  return (
    <div>
      <form id="company-form" data-autosave={`company-edit-${c.id}`} noValidate onSubmit={submit}>
        <fieldset className="border-0 p-0 m-0 min-w-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-surface-0 shadow rounded-lg p-6">
              <h2 className={h2}><span className="material-icons text-xl mr-2" aria-hidden="true">business</span> Genel Bilgiler</h2>
              <div className="space-y-4">
                <div>
                  <label htmlFor="name" className={lbl}>Firma Adı <Star /></label>
                  <input type="text" id="name" name="name" required maxLength={255} autoComplete="off" value={f.name} onChange={(e) => set("name", e.target.value)} className={inp + bad("name")} placeholder="Firma adını giriniz" />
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
                  <label htmlFor="sector_id" className={lbl}>Sektör</label>
                  <select id="sector_id" name="sector_id" value={f.sector_id} onChange={(e) => set("sector_id", e.target.value)} className={inp}>
                    <option value="">Sektör seçiniz</option>
                    {sectors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                  <Err id="sector_id" e={errs} />
                </div>
                <div>
                  <label htmlFor="address" className={lbl}>Adres <Star /></label>
                  <textarea id="address" name="address" rows={3} required maxLength={1000} autoComplete="off" value={f.address} onChange={(e) => set("address", e.target.value)} className={inp + bad("address")} placeholder="Detaylı adres giriniz" />
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Adres girildiğinde otomatik konum tespit edilecektir</p>
                  <Err id="address" e={errs} />
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="bg-surface-0 shadow rounded-lg p-6">
                <h2 className={h2}><span className="material-icons text-xl mr-2" aria-hidden="true">call</span> Firma İletişim Bilgileri</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="phone" className={lbl}>Firma Telefonu</label>
                    <input inputMode="tel" type="tel" id="phone" name="phone" maxLength={20} autoComplete="off" value={f.phone} onChange={(e) => set("phone", bicimle(e.target.value))} className={inp + bad("phone")} placeholder="0212 555 00 00" aria-describedby="phone-hint" />
                    <p className="text-xs text-text-muted mt-1" id="phone-hint">Raporlarda önce firma yetkilisinin bilgileri kullanılır; yetkili bilgisi yoksa bu alan kullanılır.</p>
                    <Err id="phone" e={errs} />
                  </div>
                  <div>
                    <label htmlFor="email" className={lbl}>Firma E-postası</label>
                    <input autoCapitalize="none" spellCheck={false} type="email" id="email" name="email" maxLength={255} autoComplete="off" value={f.email} onChange={(e) => set("email", e.target.value)} className={inp + bad("email")} placeholder="info@firma.com" aria-describedby="email-hint" />
                    <p className="text-xs text-text-muted mt-1" id="email-hint">Raporlarda önce firma yetkilisinin bilgileri kullanılır; yetkili bilgisi yoksa bu alan kullanılır.</p>
                    <Err id="email" e={errs} />
                  </div>
                </div>
              </div>

              <div className="bg-surface-0 shadow rounded-lg p-6">
                <h2 className={h2}><span className="material-icons text-xl mr-2" aria-hidden="true">receipt_long</span> Muhasebe Ayarları</h2>
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div><label htmlFor="tax_office" className={lbl}>Vergi Dairesi</label><input type="text" id="tax_office" name="tax_office" maxLength={255} autoComplete="off" value={f.tax_office} onChange={(e) => set("tax_office", e.target.value)} className={inp + bad("tax_office")} placeholder="Vergi dairesi adı" /><Err id="tax_office" e={errs} /></div>
                    <div><label htmlFor="tax_number" className={lbl}>Vergi No</label><input inputMode="numeric" type="text" id="tax_number" name="tax_number" maxLength={50} autoComplete="off" value={f.tax_number} onChange={(e) => set("tax_number", e.target.value)} className={inp + bad("tax_number")} placeholder="Vergi numarası" /><Err id="tax_number" e={errs} /></div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div><label htmlFor="invoice_title" className={lbl}>Fatura Ünvanı</label><input type="text" id="invoice_title" name="invoice_title" maxLength={255} autoComplete="off" value={f.invoice_title} onChange={(e) => set("invoice_title", e.target.value)} className={inp + bad("invoice_title")} placeholder="Fatura ünvanı" /><Err id="invoice_title" e={errs} /></div>
                    <div><label htmlFor="sgk_registration_no" className={lbl}>SGK Sicil No</label><input type="text" id="sgk_registration_no" name="sgk_registration_no" maxLength={50} value={f.sgk_registration_no} onChange={(e) => set("sgk_registration_no", e.target.value)} className={inp + bad("sgk_registration_no")} placeholder="SGK sicil numarası" /><Err id="sgk_registration_no" e={errs} /></div>
                    <Referrer value={ref} onChange={setRef} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div><label htmlFor="discount_rate" className={lbl}>Teklif İndirim Oranı (%)</label><input type="number" inputMode="decimal" id="discount_rate" name="discount_rate" min={0} max={100} step={0.01} value={f.discount_rate} onChange={(e) => set("discount_rate", e.target.value)} className={inp + bad("discount_rate")} placeholder="0.00" /><Err id="discount_rate" e={errs} /></div>
                    <div><label htmlFor="invoice_due_days" className={lbl}>Fatura Vadesi (Gün)</label><input type="number" inputMode="numeric" id="invoice_due_days" name="invoice_due_days" min={0} max={365} value={f.invoice_due_days} onChange={(e) => set("invoice_due_days", e.target.value)} className={inp + bad("invoice_due_days")} placeholder="0" /><Err id="invoice_due_days" e={errs} /></div>
                  </div>
                  <div>
                    <div className="flex items-center gap-3 mb-3">
                      <label className="relative inline-flex items-center cursor-pointer"><input type="checkbox" id="has_different_invoice_address" name="has_different_invoice_address" checked={diffInv} onChange={(e) => setDiffInv(e.target.checked)} className="sr-only peer" /><div className={toggle} /></label>
                      <span className="text-sm font-medium text-text-secondary">Firmanın farklı bir fatura adresi bulunmaktadır</span>
                    </div>
                    <div id="invoice-address-fields" className={diffInv ? "space-y-3" : "space-y-3 hidden"}>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div><label htmlFor="invoice_city" className={lbl}>Fatura İl</label><Select2 id="invoice_city" name="invoice_city" options={CITIES} value={f.invoice_city} placeholder="Fatura ili seçiniz" onChange={(v) => setF((o) => ({ ...o, invoice_city: v, invoice_district: "" }))} /><Err id="invoice_city" e={errs} /></div>
                        <div><label htmlFor="invoice_district" className={lbl}>Fatura İlçe</label><Select2 id="invoice_district" name="invoice_district" options={f.invoice_city ? TR_DISTRICTS[f.invoice_city] ?? [] : []} value={f.invoice_district} disabled={!f.invoice_city} placeholder={f.invoice_city ? "Seçiniz" : "Önce il seçiniz"} onChange={(v) => { set("invoice_district", v); konum(f.invoice_city, v, true); }} /><Err id="invoice_district" e={errs} /></div>
                      </div>
                      <div>
                        <label htmlFor="invoice_address" className={lbl}>Fatura Adresi</label>
                        <textarea id="invoice_address" name="invoice_address" rows={2} maxLength={1000} autoComplete="off" value={f.invoice_address} onChange={(e) => { set("invoice_address", e.target.value); clearTimeout(invTimer.current); invTimer.current = setTimeout(() => konum(f.invoice_city, f.invoice_district, true), 1000); }} className={inp + bad("invoice_address")} placeholder="Fatura adresi" />
                        <Err id="invoice_address" e={errs} />
                      </div>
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
        </fieldset>
      </form>
    </div>
  );
}
