"use client";

/* Orijinal /admin/vehicles/create (vehicleForm) birebir. Düzenleme sayfası orijinalde araç olmadan görülemediği için
   aynı form, "Araç Düzenle" başlığı ve dolu değerlerle kullanılır. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import type { AracJson } from "@/lib/vehicles";
import { taslakSil } from "@/components/shell/form-autosave";

export function VehicleForm({ arac, maxYil }: { arac?: AracJson; maxYil: number }) {
  const router = useRouter();
  const [gonderiyor, setGonderiyor] = useState(false);
  const [hatalar, setHatalar] = useState<Record<string, string[]>>({});
  const inp = "w-full px-3 py-2 border border-surface-200 rounded-lg bg-surface-0 text-text-primary";
  const lbl = "block text-sm font-medium text-text-secondary mb-1";
  const zor = <><span className="text-red-600 dark:text-red-400" aria-hidden="true">*</span><span className="sr-only">(zorunlu)</span></>;
  const err = (k: string) => (hatalar[k] ? <p className="dz-field-error text-xs mt-1 text-red-600 dark:text-red-400" aria-live="polite">{hatalar[k][0]}</p> : null);
  const inv = (k: string) => (hatalar[k] ? " is-invalid" : "");

  async function gonder(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (gonderiyor) return;
    setGonderiyor(true); setHatalar({});
    const form = e.currentTarget;
    try {
      const res = await fetch(arac ? `/api/vehicles/${arac.id}` : "/api/vehicles", { method: "POST", headers: { Accept: "application/json" }, body: new FormData(form) });
      if (!res.ok) {
        const er = await res.json();
        if (res.status === 422 && er.errors && Object.keys(er.errors).length) { setHatalar(er.errors); setGonderiyor(false); return; }
        throw new Error(er.message || Object.values(er.errors || {}).flat().map(String).join(" ") || "Kayıt başarısız");
      }
      toast.success(arac ? "Araç başarıyla güncellendi!" : "Araç başarıyla oluşturuldu!");
      taslakSil(form);
      router.push(arac ? `/admin/vehicles/${arac.id}` : "/admin/vehicles");
      router.refresh();
    } catch (x) {
      toast.error(x instanceof TypeError ? "Sunucuya ulaşılamadı; bağlantınızı kontrol edip yeniden deneyin." : "Hata: " + (x as Error).message);
      setGonderiyor(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="bg-surface-0 shadow rounded-lg p-6 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
            <div> <h1 className="text-2xl font-bold text-text-primary flex items-center"> <span className="material-icons mr-2 text-3xl" aria-hidden="true">{arac ? "edit" : "add_circle"}</span> {arac ? "Araç Düzenle" : "Yeni Araç Ekle"} </h1> </div>
            <Link href={arac ? `/admin/vehicles/${arac.id}` : "/admin/vehicles"} className="inline-flex items-center px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg mt-4 sm:mt-0 text-sm"><span className="material-icons text-base mr-1" aria-hidden="true">arrow_back</span>Geri</Link>
          </div>
        </div>
        <form id="vehicleForm" data-autosave={arac ? `vehicle-edit-${arac.id}` : "vehicle-create"} encType="multipart/form-data" onSubmit={gonder} noValidate>
          <div className="bg-surface-0 shadow rounded-lg p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div> <label htmlFor="plate_number" className={lbl}>Plaka {zor}</label> <input autoComplete="off" autoCapitalize="characters" type="text" name="plate_number" id="plate_number" data-mask="turkish-plate" maxLength={10} required defaultValue={arac?.plate_number} className={`${inp} uppercase placeholder-gray-500 dark:placeholder-gray-400${inv("plate_number")}`} placeholder="34 ABC 123" />{err("plate_number")} </div>
              <div> <label htmlFor="vehicle_type" className={lbl}>Araç Tipi {zor}</label> <select id="vehicle_type" name="vehicle_type" required defaultValue={arac?.vehicle_type ?? "private"} className={inp + inv("vehicle_type")}> <option value="private">Hususi</option> <option value="commercial">Ticari</option> </select>{err("vehicle_type")} </div>
              <div> <label htmlFor="brand" className={lbl}>Marka</label> <input id="brand" autoComplete="off" type="text" name="brand" defaultValue={arac?.brand ?? ""} className={inp} /> </div>
              <div> <label htmlFor="model" className={lbl}>Model</label> <input id="model" autoComplete="off" type="text" name="model" defaultValue={arac?.model ?? ""} className={inp} /> </div>
              <div> <label htmlFor="model_year" className={lbl}>Model Yılı</label> <input id="model_year" autoComplete="off" inputMode="numeric" type="number" name="model_year" min={1900} max={maxYil} defaultValue={arac?.model_year ?? ""} className={inp + inv("model_year")} />{err("model_year")} </div>
              <div> <label htmlFor="status" className={lbl}>Durum</label> <select id="status" name="status" defaultValue={arac?.status ?? "active"} className={inp}> <option value="active">Aktif</option><option value="inactive">Pasif</option><option value="sold">Satıldı</option> </select> </div>
              <div className="md:col-span-2">
                <label htmlFor="ruhsat" className={lbl}>Ruhsat Belgesi</label>
                <input id="ruhsat" type="file" name="ruhsat" accept=".pdf,.jpg,.jpeg,.png" className={`w-full text-sm text-text-muted file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 file:bg-surface-100 file:text-text-secondary dark:file:bg-blue-900/30 dark:file:text-blue-300 dark:hover:file:bg-blue-900/40${inv("ruhsat")}`} />
                <p className="text-xs text-text-muted mt-1">PDF veya resim formatında</p>
                {arac?.ruhsat_url && <a href={arac.ruhsat_url} target="_blank" rel="noopener" className="inline-flex items-center gap-1 mt-1 text-xs text-brand-600 hover:underline dark:text-brand-400"><span className="material-icons text-[14px]" aria-hidden="true">attachment</span>Mevcut ruhsat</a>}
                {err("ruhsat")}
              </div>
              <div className="md:col-span-2"> <label htmlFor="notes" className={lbl}>Notlar</label> <textarea id="notes" autoComplete="off" name="notes" rows={2} defaultValue={arac?.notes ?? ""} className={`${inp} placeholder-gray-500 dark:placeholder-gray-400`} placeholder="Araç hakkında notlar..." /> </div>
            </div>
            <div className="mt-4 p-3 bg-brand-50 dark:bg-brand-900/30 rounded-lg"> <p className="text-sm text-brand-700 dark:text-brand-300">Muayene, emisyon, sigorta ve kasko kayıtlarını araç oluşturulduktan sonra Kayıtlar bölümünden ekleyebilirsiniz.</p> </div>
            <div className="flex justify-end mt-6"> <button type="submit" id="submitBtn" disabled={gonderiyor} className="px-6 py-2 bg-green-700 hover:bg-green-800 text-white rounded-lg text-sm">{gonderiyor ? "Kaydediliyor..." : "Kaydet"}</button> </div>
          </div>
        </form>
      </div>
    </div>
  );
}
