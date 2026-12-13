"use client";

/* Araç Kayıtları ve Yakıt sayfaları (orijinalde araç kaydı olmadan görülemiyor):
   Cihaz İşlem Geçmişi sayfasının düzeniyle; ekleme formu orijinal dz-card form sistemiyle, silme orijinal onay penceresiyle. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { DateInput } from "@/components/ui/flatpickr";

type Arac = { id: number; plate_number: string; brand: string | null; model: string | null; model_year: number | null };
type Kayit = { id: number; type: string; type_label: string; date: string; valid_until: string | null; cost: number | null; notes: string | null; file_url: string | null; user: string | null };
type Yakit = { id: number; date: string; liters: number; unit_price: number; total: number; odometer: number | null; user: string | null };
const tr = (s: string | null) => (s ? s.split("-").reverse().join(".") : "—");
const para = (n: number) => n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";
const TURLER: [string, string][] = [["inspection", "Muayene"], ["emission", "Emisyon"], ["insurance", "Trafik Sigortası"], ["casco", "Kasko"], ["service", "Servis / Bakım"], ["damage", "Hasar"], ["other", "Diğer"]];
const IKON: Record<string, string> = { inspection: "fact_check", emission: "air", insurance: "shield", casco: "verified_user", service: "build", damage: "car_crash", other: "notes" };

function Baslik({ arac, ust, ikon, dugme }: { arac: Arac; ust: string; ikon: string; dugme?: React.ReactNode }) {
  return (
    <div className="bg-surface-0 shadow rounded-lg p-6 mb-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div className="mb-4 sm:mb-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-1">{ust}</p>
          <h1 className="text-2xl font-bold text-text-primary flex items-center min-w-0"> <i className="material-icons mr-2 text-[32px] leading-none text-brand-600 shrink-0" aria-hidden="true">{ikon}</i> <span className="min-w-0 break-words">{arac.plate_number}</span> </h1>
          <p className="text-text-secondary mt-1 font-medium">{[arac.brand, arac.model, arac.model_year].filter(Boolean).join(" ")}</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Link href={`/admin/vehicles/${arac.id}`} className="bg-surface-0 text-text-secondary px-4 py-2 border border-surface-200 rounded-lg flex items-center transition-colors hover:bg-surface-100"> <span className="material-icons text-lg mr-2" aria-hidden="true">arrow_back</span> Geri Dön </Link>
          {dugme}
        </div>
      </div>
    </div>
  );
}
const yeniBtn = (l: string, f: () => void) => <button type="button" onClick={f} className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg flex items-center transition-colors"> <span className="material-icons text-lg mr-2" aria-hidden="true">add</span> {l} </button>;

function useGonder(url: string, tamam: string, kapat: () => void) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [hatalar, setHatalar] = useState<Record<string, string[]>>({});
  async function gonder(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setHatalar({});
    try {
      const r = await fetch(url, { method: "POST", headers: { Accept: "application/json" }, body: new FormData(e.currentTarget) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { if (j.errors) setHatalar(j.errors); else toast.error("Hata: " + (j.message || "Kayıt başarısız.")); return; }
      toast.success(j.message || tamam); kapat(); router.refresh();
    } catch { toast.error("Sunucuya ulaşılamadı; bağlantınızı kontrol edip yeniden deneyin."); } finally { setBusy(false); }
  }
  const err = (k: string) => (hatalar[k] ? <p className="dz-field-error text-xs mt-1" aria-live="polite">{hatalar[k][0]}</p> : null);
  const inv = (k: string) => (hatalar[k] ? " is-invalid" : "");
  return { busy, gonder, err, inv };
}
function FormKart({ baslik, ikon, busy, onSubmit, onCancel, children }: { baslik: string; ikon: string; busy: boolean; onSubmit: (e: React.FormEvent<HTMLFormElement>) => void; onCancel: () => void; children: React.ReactNode }) {
  return (
    <form onSubmit={onSubmit} encType="multipart/form-data" noValidate className="dz-card mb-6">
      <header className="dz-card__head"> <h2 className="dz-card__title"> <span className="material-icons text-[20px]" aria-hidden="true">{ikon}</span> {baslik} </h2> </header>
      <div className="dz-card__body dz-grid dz-grid--2">{children}</div>
      <div className="dz-form-actions border-t border-surface-200 px-6 py-4">
        <button type="button" onClick={onCancel} className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-surface-200 text-text-secondary hover:bg-surface-100 transition-colors"> İptal </button>
        <button type="submit" disabled={busy} className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-medium transition-colors"> <span className="material-icons text-base" aria-hidden="true">{busy ? "hourglass_empty" : "save"}</span> {busy ? "Kaydediliyor..." : "Kaydet"} </button>
      </div>
    </form>
  );
}

export function KayitPaneli({ arac, kayitlar, today, canEdit }: { arac: Arac; kayitlar: Kayit[]; today: string; canEdit: boolean }) {
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  const [tur, setTur] = useState("");
  const [silinecek, setSilinecek] = useState<number | null>(null);
  const [filtre, setFiltre] = useState("");
  const { busy, gonder, err, inv } = useGonder(`/api/vehicles/${arac.id}/logs`, "Kayıt eklendi.", () => { setAcik(false); setTur(""); });
  const vadeli = ["inspection", "emission", "insurance", "casco"].includes(tur);
  const gor = filtre ? kayitlar.filter((k) => k.type === filtre) : kayitlar;
  async function sil() {
    const id = silinecek; setSilinecek(null);
    const r = await fetch(`/api/vehicles/${arac.id}/logs/${id}`, { method: "DELETE", headers: { Accept: "application/json" } });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { toast.success(j.message || "Kayıt silindi."); router.refresh(); } else toast.error(j.message || "Silme işlemi sırasında bir hata oluştu");
  }
  return (
    <div>
      <Baslik arac={arac} ust="Muayene, emisyon, sigorta ve kasko kayıtları" ikon="receipt_long" dugme={canEdit && !acik ? yeniBtn("Yeni Kayıt Ekle", () => setAcik(true)) : undefined} />
      {acik && (
        <FormKart baslik="Yeni Kayıt" ikon="add_task" busy={busy} onSubmit={gonder} onCancel={() => setAcik(false)}>
          <div className="dz-field"> <label className="dz-label dz-label--required" htmlFor="log_type">Kayıt Türü</label> <select id="log_type" name="type" required value={tur} onChange={(e) => setTur(e.target.value)} className={"dz-select" + inv("type")}> <option value="">Seçiniz...</option> {TURLER.map(([v, l]) => <option key={v} value={v}>{l}</option>)} </select>{err("type")} </div>
          <div className="dz-field"> <label className="dz-label dz-label--required" htmlFor="log_date">Tarih</label> <DateInput id="log_date" name="date" required max={today} defaultValue={today} className={"dz-input" + inv("date")} />{err("date")} </div>
          <div className="dz-field"> <label className={`dz-label${vadeli ? " dz-label--required" : ""}`} htmlFor="log_valid">Geçerlilik Bitişi</label> <DateInput id="log_valid" name="valid_until" className={"dz-input" + inv("valid_until")} /> <span className="dz-hint">Muayene, emisyon, sigorta ve kaskoda aracın vadesi bu tarihe güncellenir.</span>{err("valid_until")} </div>
          <div className="dz-field"> <label className="dz-label" htmlFor="log_cost">Tutar (₺)</label> <input id="log_cost" name="cost" type="text" inputMode="decimal" autoComplete="off" className={"dz-input" + inv("cost")} />{err("cost")} </div>
          <div className="dz-field dz-span-full"> <label className="dz-label" htmlFor="log_file">Belge</label> <input id="log_file" name="file" type="file" accept=".pdf,.jpg,.jpeg,.png" className={"dz-file" + inv("file")} /> <span className="dz-hint">PDF / JPG / PNG — max 10MB</span>{err("file")} </div>
          <div className="dz-field dz-span-full"> <label className="dz-label" htmlFor="log_notes">Açıklama</label> <textarea id="log_notes" name="notes" rows={3} autoComplete="off" className="dz-textarea" /> </div>
        </FormKart>
      )}
      <div className="bg-surface-0 shadow rounded-lg px-4 md:px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-8">
        <div className="relative min-w-[200px]">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 material-icons text-gray-500 dark:text-gray-400 text-base">filter_list</span>
          <select aria-label="Kayıt türüne göre süz" value={filtre} onChange={(e) => setFiltre(e.target.value)} className="w-full pl-10 pr-4 py-2 text-sm bg-surface-0 border border-surface-200 rounded-md focus:ring-2 focus:ring-blue-500 appearance-none text-text-primary"> <option value="">Tüm Kayıtlar</option> {TURLER.map(([v, l]) => <option key={v} value={v}>{l}</option>)} </select>
        </div>
        <div className="text-sm text-text-secondary font-medium"> Toplam <span className="text-blue-600 font-bold dark:text-blue-400">{gor.length}</span> kayıt bulundu </div>
      </div>
      <div className="pb-12">
        <div className="dz-timeline">
          {gor.map((k) => (
            <article key={k.id} className="dz-timeline__item">
              <span className={`dz-timeline__dot dz-timeline__dot--${k.valid_until && k.valid_until < today ? "bad" : "ok"}`} />
              <div className="dz-card group">
                <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-3 border-b border-surface-200">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="material-icons text-[20px] text-text-muted shrink-0" aria-hidden="true">{IKON[k.type] ?? "notes"}</span>
                    <div className="min-w-0"> <div className="text-sm font-semibold text-text-primary sm:truncate">{k.type_label}</div> <div className="text-xs text-text-muted whitespace-nowrap">{tr(k.date)}</div> </div>
                  </div>
                  <div className="flex items-center gap-1 sm:gap-2 shrink-0 self-end sm:self-auto">
                    {k.cost != null && <span className="text-xs font-semibold text-text-secondary">{para(k.cost)}</span>}
                    {canEdit && <button onClick={() => setSilinecek(k.id)} title="Kaydı sil" className="dm-eylem text-text-muted hover:text-red-600 rounded transition-colors dark:hover:text-red-400"> <span className="material-icons text-[18px]" aria-hidden="true">delete_outline</span> </button>}
                  </div>
                </div>
                {k.notes && <div className="px-4 py-3 text-sm text-text-secondary leading-relaxed">{k.notes}</div>}
                <div className={`px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${k.notes ? "border-t border-surface-200" : ""}`}>
                  <div className="flex items-center gap-2 min-w-0"> <span className="w-7 h-7 rounded-full bg-brand-50 dark:bg-brand-900/30 text-brand-700 flex items-center justify-center text-[11px] font-semibold shrink-0 dark:text-brand-300"> {(k.user || "B").charAt(0).toUpperCase()} </span> <span className="text-xs text-text-secondary truncate"> {k.user || "Belirtilmedi"} </span> </div>
                  <div className="flex items-center gap-2">
                    {k.valid_until && <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-amber-50 text-amber-700 text-[11px] font-medium dark:bg-amber-900/30 dark:text-amber-200"> <span className="material-icons text-[13px]" aria-hidden="true">event</span> Geçerlilik: {tr(k.valid_until)} </span>}
                    {k.file_url && <a href={k.file_url} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-brand-700 bg-brand-50 dark:bg-brand-900/30 rounded-lg hover:bg-brand-100 transition-colors dark:text-brand-300"> <span className="material-icons text-[15px]" aria-hidden="true">attachment</span> Belge </a>}
                  </div>
                </div>
              </div>
            </article>
          ))}
          {gor.length === 0 && (
            <div className="text-center py-16 px-4">
              <div className="w-20 h-20 bg-blue-50 dark:bg-blue-900/20 rounded-full flex items-center justify-center mx-auto mb-4"> <span className="material-icons text-4xl text-blue-500 dark:text-blue-400" aria-hidden="true">receipt_long</span> </div>
              <h3 className="text-lg font-bold text-text-primary mb-1">Henüz Kayıt Yok</h3>
              <p className="text-text-muted max-w-md mx-auto text-sm"> Bu araç için ilk <strong>muayene</strong>, <strong>emisyon</strong>, <strong>sigorta</strong> veya <strong>kasko</strong> kaydını buradan ekleyebilirsiniz. </p>
              {canEdit && <button type="button" onClick={() => setAcik(true)} className="inline-flex items-center gap-1.5 mt-5 bg-brand-600 hover:bg-brand-700 text-white px-4 py-2.5 rounded-lg text-sm font-medium shadow-sm"> <span className="material-icons text-[18px]" aria-hidden="true">add_circle</span> İlk Kaydı Ekle </button>}
            </div>
          )}
        </div>
      </div>
      <AlertDialog open={silinecek !== null} tone="danger" title="Kaydı Sil" text="Bu kaydı silmek istediğinizden emin misiniz? Bu işlem geri alınamaz." ok="Sil" cancel="İptal" onOk={sil} onCancel={() => setSilinecek(null)} />
    </div>
  );
}

export function YakitPaneli({ arac, yakitlar, today, canEdit }: { arac: Arac; yakitlar: Yakit[]; today: string; canEdit: boolean }) {
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  const [silinecek, setSilinecek] = useState<number | null>(null);
  const { busy, gonder, err, inv } = useGonder(`/api/vehicles/${arac.id}/fuel`, "Yakıt kaydı eklendi.", () => setAcik(false));
  const toplam = yakitlar.reduce((a, f) => a + f.total, 0), litre = yakitlar.reduce((a, f) => a + f.liters, 0);
  async function sil() {
    const id = silinecek; setSilinecek(null);
    const r = await fetch(`/api/vehicles/${arac.id}/fuel/${id}`, { method: "DELETE", headers: { Accept: "application/json" } });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { toast.success(j.message || "Yakıt kaydı silindi."); router.refresh(); } else toast.error(j.message || "Silme işlemi sırasında bir hata oluştu");
  }
  const stat = (l: string, v: string, ic: string, kutu: string) => (
    <div className="bg-surface-0 p-3 sm:p-5 shadow rounded-lg border border-surface-200">
      <div className="flex flex-col sm:flex-row items-center max-sm:text-center gap-2 sm:gap-4">
        <div className={`w-10 h-10 shrink-0 rounded-full ${kutu} flex items-center justify-center`}> <span className="material-icons text-xl" aria-hidden="true">{ic}</span> </div>
        <div> <p className="text-[10px] sm:text-xs font-semibold text-gray-500 uppercase tracking-wider dark:text-gray-400">{l}</p> <p className="text-xs sm:text-lg font-bold text-text-primary whitespace-nowrap">{v}</p> </div>
      </div>
    </div>
  );
  return (
    <div>
      <Baslik arac={arac} ust="Yakıt kayıtları" ikon="local_gas_station" dugme={canEdit && !acik ? yeniBtn("Yakıt Ekle", () => setAcik(true)) : undefined} />
      <div className="grid grid-cols-3 gap-2 sm:gap-6 mb-6">
        {stat("Toplam Tutar", para(toplam), "payments", "bg-brand-50 dark:bg-brand-900/30 text-blue-600 dark:text-blue-400")}
        {stat("Toplam Litre", litre.toLocaleString("tr-TR", { maximumFractionDigits: 2 }) + " L", "local_gas_station", "bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-300")}
        {stat("Kayıt", String(yakitlar.length), "receipt_long", "bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-200")}
      </div>
      {acik && (
        <FormKart baslik="Yakıt Kaydı" ikon="local_gas_station" busy={busy} onSubmit={gonder} onCancel={() => setAcik(false)}>
          <div className="dz-field"> <label className="dz-label dz-label--required" htmlFor="fuel_date">Tarih</label> <DateInput id="fuel_date" name="date" required max={today} defaultValue={today} className={"dz-input" + inv("date")} />{err("date")} </div>
          <div className="dz-field"> <label className="dz-label" htmlFor="fuel_km">Kilometre</label> <input id="fuel_km" name="odometer" type="number" min={0} inputMode="numeric" autoComplete="off" className={"dz-input" + inv("odometer")} />{err("odometer")} </div>
          <div className="dz-field"> <label className="dz-label dz-label--required" htmlFor="fuel_l">Litre</label> <input id="fuel_l" name="liters" type="text" inputMode="decimal" autoComplete="off" required className={"dz-input" + inv("liters")} />{err("liters")} </div>
          <div className="dz-field"> <label className="dz-label dz-label--required" htmlFor="fuel_p">Birim Fiyat (₺)</label> <input id="fuel_p" name="unit_price" type="text" inputMode="decimal" autoComplete="off" required className={"dz-input" + inv("unit_price")} />{err("unit_price")} </div>
        </FormKart>
      )}
      <div className="bg-surface-0 shadow rounded-lg overflow-hidden">
        {yakitlar.length === 0 ? (
          <div className="px-6 py-12 text-center"> <i className="material-icons text-5xl text-gray-400" aria-hidden="true">local_gas_station</i> <h3 className="mt-2 text-sm font-medium text-text-primary">Yakıt kaydı yok</h3> </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#bfc5ce] dark:divide-gray-700">
              <thead className="bg-surface-100"><tr>{["Tarih", "Litre", "Birim Fiyat", "Tutar", "Kilometre", "Ekleyen"].map((h) => <th key={h} className="px-6 py-3 text-left text-[11px] font-semibold text-gray-600 dark:text-gray-300 uppercase">{h}</th>)}<th className="px-6 py-3" /></tr></thead>
              <tbody className="bg-surface-0 divide-y divide-[#bfc5ce] dark:divide-gray-700 text-[13px]">
                {yakitlar.map((f) => (
                  <tr key={f.id} className="hover:bg-surface-100/50 transition-colors">
                    <td className="px-6 py-2">{tr(f.date)}</td>
                    <td className="px-6 py-2">{f.liters.toLocaleString("tr-TR")} L</td>
                    <td className="px-6 py-2">{para(f.unit_price)}</td>
                    <td className="px-6 py-2 font-semibold text-text-primary">{para(f.total)}</td>
                    <td className="px-6 py-2">{f.odometer != null ? `${f.odometer.toLocaleString("tr-TR")} km` : "-"}</td>
                    <td className="px-6 py-2 text-text-secondary">{f.user || "-"}</td>
                    <td className="px-6 py-2 text-right">{canEdit && <button onClick={() => setSilinecek(f.id)} title="Kaydı sil" className="text-text-muted hover:text-red-600 dark:hover:text-red-400"> <span className="material-icons text-[18px]" aria-hidden="true">delete_outline</span> </button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <AlertDialog open={silinecek !== null} tone="danger" title="Kaydı Sil" text="Bu yakıt kaydını silmek istediğinizden emin misiniz? Bu işlem geri alınamaz." ok="Sil" cancel="İptal" onOk={sil} onCancel={() => setSilinecek(null)} />
    </div>
  );
}
