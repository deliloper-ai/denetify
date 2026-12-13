"use client";

/* Orijinal dönem çubuğu + süzgeç formu (GET /admin/analytics). Seçiciler orijinal TagMultiSelect (tekli). */
import { useState } from "react";
import { DateInput } from "@/components/ui/flatpickr";
import { TagMultiSelect, type TagItem } from "@/components/ui/tag-ms";

type Sec = { sector_id: TagItem[]; company_id: TagItem[]; user_id: TagItem[]; product_id: TagItem[]; city: TagItem[] };
const ALANLAR: [keyof Sec, string, string, string][] = [
  ["sector_id", "sector-id", "Sektör", "sectors"], ["company_id", "company-id", "Firma", "companies"], ["user_id", "user-id", "Personel", "users"], ["product_id", "product-id", "Hizmet", "products"], ["city", "city", "Şehir", ""],
];
const getir = (tur: string) => async (q: string, n: number) => {
  const r = await fetch(`/api/analytics/options/${tur}?search=${encodeURIComponent(q)}&per_page=${n}`, { headers: { Accept: "application/json" } });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return ((await r.json()).data ?? []) as TagItem[];
};

export function DonemSuzgec({ period, from, to, secili, sehirler, donemler }: { period: string; from: string; to: string; secili: Sec; sehirler: TagItem[]; donemler: [string, string][] }) {
  const [sec, setSec] = useState<Sec>(secili);
  const odak = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500";
  const tarih = "px-2 py-2 text-xs rounded border border-surface-200 bg-surface-0 text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500";
  return (
    <div className="bg-surface-0 border border-surface-200 rounded p-3">
      <div className="flex items-center gap-3 flex-wrap">
        <span className="text-[11px] uppercase tracking-wider text-text-muted font-semibold flex items-center gap-1.5"><i className="material-icons text-[15px]">date_range</i>Dönem </span>
        <div className="flex items-center gap-1 flex-wrap">
          {donemler.map(([k, l]) => (
            <a key={k} href={`/admin/analytics?period=${k}`} className={`inline-flex items-center min-h-[44px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded border transition-colors ${odak} ${period === k ? "bg-brand-600 border-brand-600 text-white shadow-sm" : "bg-surface-0 border-surface-200 text-text-secondary hover:bg-surface-100 hover:border-surface-300"}`}> {l} </a>
          ))}
        </div>
        <span className="hidden sm:block w-px h-5 bg-surface-200" />
        <form method="GET" action="/admin/analytics" className="flex items-center gap-1.5 flex-wrap">
          <input type="hidden" name="period" value="custom" />
          <DateInput name="from" required defaultValue={from} ariaLabel="Başlangıç tarihi" className={tarih} />
          <span className="text-text-muted text-xs">–</span>
          <DateInput name="to" required defaultValue={to} ariaLabel="Bitiş tarihi" className={tarih} />
          <button type="submit" className={`min-h-[44px] sm:min-h-0 px-3 py-2 text-xs font-medium rounded border transition-colors ${odak} ${period === "custom" ? "bg-brand-600 border-brand-600 text-white shadow-sm" : "bg-surface-0 border-surface-200 text-text-secondary hover:bg-surface-100"}`}> Uygula </button>
        </form>
      </div>
      <form method="GET" action="/admin/analytics" className="mt-3 pt-3 border-t border-surface-200 flex items-end gap-2 flex-wrap">
        <input type="hidden" name="period" value={period} />
        {period === "custom" && <><input type="hidden" name="from" value={from} /><input type="hidden" name="to" value={to} /></>}
        {ALANLAR.map(([k, id, l, tur]) => (
          <div key={k} className="w-[190px]">
            <div className="flex flex-col gap-1.5 w-full" data-field-wrapper="">
              <label id={`ds-select-${id}-label`} htmlFor={`ds-select-${id}-input`} className="text-caption font-medium text-text-secondary leading-none"> {l} </label>
              <TagMultiSelect id={`ds-select-${id}`} value={sec[k]} onChange={(v) => setSec((s) => ({ ...s, [k]: v }))} multiple={false} placeholder={`${l} ara...`} subField="code"
                labelledBy={`ds-select-${id}-label`} dataField={k} inputId={`ds-select-${id}-input`} {...(tur ? { fetcher: getir(tur) } : { items: sehirler })} />
              {sec[k][0] && <input type="hidden" name={k} value={String(sec[k][0].id)} />}
            </div>
          </div>
        ))}
        <button type="submit" className="min-h-[44px] sm:min-h-0 px-3 py-2 text-xs font-medium rounded bg-brand-600 border border-brand-600 text-white hover:bg-brand-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"> Süz </button>
      </form>
    </div>
  );
}
