"use client";

/* Orijinal /admin/devices/{id}/maintenance/create ve /{rid}/edit (recordForm).
   Davranış orijinal scriptin birebir karşılığı (updateVerificationMode, recomputeVerification, sonucAyarla, removeFile, submit);
   form gövdesinin markup'ı orijinalde periyotlu cihaz olmadan görülemediği için script id'lerinden ve dz-* sisteminden kuruldu. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { DateInput } from "@/components/ui/flatpickr";
import type { CihazJson, KayitJson } from "@/lib/devices";

const ETIKET: Record<string, string> = { maintenance: "Bakım", verification: "Ara Doğrulama", calibration: "Kalibrasyon" };
const BOS_DOSYA = "PDF / JPG / PNG / Word — max 10MB";
type Satir = { nominal: string; measured: string; reference: string };
type Kontrol = { title: string; items: { question: string; ok: boolean }[] };

export function RecordForm({ device, personel, referans, kayit, ilkTip, today }: {
  device: CihazJson; personel: { id: number; name: string }[]; referans: { id: number; name: string; serial: string | null }[];
  kayit: KayitJson | null; ilkTip: string; today: string;
}) {
  const router = useRouter();
  const vc = device.verification_criteria;
  const vHasCriteria = !!vc && vc.acceptance != null && (vc.points ?? []).length > 0;
  const vHasQuestions = !!vc && (vc.question_groups ?? []).length > 0;
  const programlar = device.schedules.filter((s) => s.is_active);
  const vd = (kayit?.verification_data ?? null) as { points?: Satir[]; checks?: Kontrol[] } | null;

  const [tip, setTip] = useState<string>(kayit?.record_type ?? (programlar.some((s) => s.type === ilkTip) ? ilkTip : programlar.length === 1 ? programlar[0].type : ""));
  const [yapanTip, setYapanTip] = useState(kayit?.performed_by_company && !kayit.performed_by ? "external" : "internal");
  const [yapan, setYapan] = useState(kayit?.performed_by ? String(kayit.performed_by.id) : "");
  const [firma, setFirma] = useState(kayit?.performed_by_company ?? "");
  const [durum, setDurum] = useState(kayit?.status ?? "suitable");
  const [dosya, setDosya] = useState(kayit?.view_url ? "Mevcut belge" : BOS_DOSYA);
  const [kaldir, setKaldir] = useState("0");
  const [satirlar, setSatirlar] = useState<Satir[]>(() => (vc?.points ?? []).map((p, i) => ({ nominal: String(p), measured: vd?.points?.[i]?.measured ?? "", reference: vd?.points?.[i]?.reference ?? "" })));
  const [kontroller, setKontroller] = useState<Kontrol[]>(() => (vc?.question_groups ?? []).map((g, gi) => ({ title: g.title, items: g.questions.map((q, qi) => ({ question: q, ok: vd?.checks?.[gi]?.items?.[qi]?.ok ?? true })) })));
  const [refCihaz, setRefCihaz] = useState(kayit?.reference_device_id ? String(kayit.reference_device_id) : "");
  const [gonderiyor, setGonderiyor] = useState(false);
  const [yardim, setYardim] = useState<string | null>(null);
  const dosyaRef = useRef<HTMLInputElement>(null);

  const aktif = tip === "verification" && yapanTip === "internal";
  const hasAny = vHasCriteria || vHasQuestions;
  // recomputeVerification
  const acc = vc?.acceptance != null ? Number(vc.acceptance) : 0;
  const hesap = satirlar.map((s) => {
    if (s.measured === "" || s.reference === "" || isNaN(Number(s.measured)) || isNaN(Number(s.reference))) return null;
    const diff = Number(s.measured) - Number(s.reference);
    return { diff, ok: acc > 0 ? Math.abs(diff) <= acc : false };
  });
  const dolu = hesap.filter((h) => h !== null);
  const tamam = dolu.length, hatali = dolu.filter((h) => !h.ok).length, maxDiff = Math.max(0, ...dolu.map((h) => Math.abs(h.diff)));
  const soruHata = vHasQuestions ? kontroller.reduce((n, g) => n + g.items.filter((x) => !x.ok).length, 0) : 0;
  const eksik = vHasCriteria && satirlar.length > 0 && tamam < satirlar.length;
  const genel = eksik ? { t: `Eksik (${tamam}/${satirlar.length})`, c: "text-amber-700 dark:text-amber-400", s: null }
    : hatali + soruHata === 0 ? { t: "UYGUN", c: "text-green-700 dark:text-green-400", s: "suitable" }
    : { t: vHasCriteria ? "KAL. GEREKLİ" : "UYGUN DEĞİL", c: "text-red-700 dark:text-red-400", s: "unsuitable" };
  const otomatik = aktif && hasAny && genel.s ? genel.s : null;
  useEffect(() => { if (otomatik) queueMicrotask(() => setDurum(otomatik)); }, [otomatik]);

  async function gonder(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (gonderiyor) return;
    setGonderiyor(true);
    const fd = new FormData(e.currentTarget);
    fd.append("device_id", String(device.id));
    if ((fd.get("performer_type") || "internal") !== "internal") fd.delete("performed_by"); else fd.delete("performed_by_company");
    fd.delete("performer_type");
    const dur = () => setGonderiyor(false);
    if (aktif && hasAny) {
      const vData: Record<string, unknown> = {};
      if (vHasCriteria) {
        if (!refCihaz) { toast.error("Lütfen referans cihazı seçin."); return dur(); }
        if (satirlar.some((p) => p.measured === "" || p.reference === "")) { toast.error('Tüm ölçüm noktaları için "ölçülen" ve "referans" değerlerini girin.'); return dur(); }
        vData.points = satirlar;
      } else fd.delete("reference_device_id");
      if (vHasQuestions) vData.checks = kontroller;
      fd.set("verification_data", JSON.stringify(vData));
    } else { fd.delete("reference_device_id"); fd.delete("verification_data"); }
    if (kayit) fd.append("_method", "PUT");
    try {
      const res = await fetch(kayit ? `/api/device-maintenance-records/${kayit.id}` : "/api/device-maintenance-records", { method: "POST", headers: { Accept: "application/json" }, body: fd });
      if (!res.ok) {
        const err = await res.json();
        if (err.errors) { const f = Object.values(err.errors)[0]; throw new Error(Array.isArray(f) ? f[0] : String(f)); }
        throw new Error(err.message || "Kayıt başarısız.");
      }
      sessionStorage.setItem("dz_bekleyen_toast", kayit ? "Kayıt güncellendi." : "Kayıt başarıyla oluşturuldu.");
      router.push(`/admin/devices/${device.id}/maintenance`);
      router.refresh();
    } catch (x) { toast.error("Hata: " + (x as Error).message); dur(); }
  }

  const sonucSecenek = [["suitable", "Uygun", "check_circle", "text-green-600"], ["minor", "Minör", "warning", "text-yellow-600"], ["unsuitable", "Uygun Değil", "cancel", "text-red-600"]] as const;

  return (
    <div>
      <div className="bg-surface-0 shadow rounded-lg p-6 mb-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-lg bg-blue-600 flex items-center justify-center text-white"> <span className="material-icons text-2xl" aria-hidden="true">{kayit ? "edit_note" : "add_task"}</span> </div>
          <div>
            <h1 className="text-xl font-bold text-text-primary">{kayit ? "İşlem Kaydını Düzenle" : "Yeni İşlem Kaydı"}</h1>
            <p className="text-text-secondary text-sm"> <strong>{device.name}</strong> {(device.manufacturer || device.model) && <>— {device.manufacturer} {device.model}</>} {device.serial_number && <span className="text-gray-500 dark:text-gray-400 text-xs">· SN: {device.serial_number}</span>} </p>
          </div>
        </div>
      </div>
      {programlar.length === 0 ? (
        <div className="bg-surface-0 shadow rounded-lg p-12 text-center">
          <div className="w-20 h-20 bg-amber-50 dark:bg-amber-900/20 rounded-full flex items-center justify-center mx-auto mb-4"> <span className="material-icons text-4xl text-amber-700 dark:text-amber-400" aria-hidden="true">event_busy</span> </div>
          <h2 className="text-lg font-bold text-text-primary">Önce periyot tanımlanmalı</h2>
          <p className="text-text-muted text-sm mt-2 max-w-md mx-auto"> Bu cihaz için henüz <strong>bakım / ara doğrulama / kalibrasyon</strong> periyodu tanımlanmamış. Periyot eklemeden işlem kaydı oluşturamazsınız. </p>
          <Link href={`/admin/devices/${device.id}/edit`} className="inline-flex items-center gap-1.5 mt-5 bg-brand-600 hover:bg-brand-700 text-white px-4 py-2.5 rounded-lg text-sm font-medium"> <span className="material-icons text-[18px]" aria-hidden="true">add_circle</span> Önce Periyot Ekle </Link>
        </div>
      ) : (
        <form id="recordForm" onSubmit={gonder} encType="multipart/form-data" className="space-y-6" noValidate>
          <section className="dz-card">
            <header className="dz-card__head"> <h2 className="dz-card__title"> <span className="material-icons text-[20px]" aria-hidden="true">event_note</span> İşlem Bilgileri </h2> </header>
            <div className="dz-card__body dz-grid dz-grid--2">
              <div className="dz-field">
                <label className="dz-label dz-label--required" htmlFor="scheduleSelect">İşlem Türü</label>
                <select id="scheduleSelect" name="schedule_id" required className="dz-select" value={tip} onChange={(e) => { setTip(e.target.value); setYardim("İşlemin yapıldığı gün (sonraki vade otomatik hesaplanır)"); }}>
                  {programlar.length > 1 && <option value="">Seçiniz...</option>}
                  {programlar.map((s) => <option key={s.type} value={s.id} data-type={s.type}>{ETIKET[s.type]}{s.next_date ? ` (vade: ${s.next_date.split("-").reverse().join(".")})` : ""}</option>)}
                </select>
              </div>
              <div className="dz-field">
                <label className="dz-label dz-label--required" htmlFor="performed_date">İşlem Tarihi</label>
                <DateInput id="performed_date" name="performed_date" required max={today} defaultValue={kayit?.performed_date ?? today} className="dz-input" />
                <span id="dateHelper" className="dz-hint">{yardim ?? "İşlemin yapıldığı gün"}</span>
              </div>
              <div className="dz-field dz-span-full">
                <span className="dz-label">İşlemi Yapan</span>
                <div className="flex flex-wrap gap-4">
                  <label className="dz-check"> <input type="radio" name="performer_type" value="internal" checked={yapanTip === "internal"} onChange={() => { setYapanTip("internal"); setFirma(""); }} /> <span className="dz-check-text">Firma içi personel</span> </label>
                  <label className="dz-check"> <input type="radio" name="performer_type" value="external" checked={yapanTip === "external"} onChange={() => { setYapanTip("external"); setYapan(""); }} /> <span className="dz-check-text">Dış firma / laboratuvar</span> </label>
                </div>
                <select id="performerSelect" name="performed_by" aria-label="İşlemi yapan personel" className={`dz-select${yapanTip === "internal" ? "" : " hidden"}`} value={yapan} onChange={(e) => setYapan(e.target.value)}>
                  <option value="">Personel seçiniz...</option>
                  {personel.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <input id="performerCompany" name="performed_by_company" type="text" autoComplete="off" aria-label="Dış firma / laboratuvar adı" placeholder="Firma / laboratuvar adı" className={`dz-input${yapanTip === "external" ? "" : " hidden"}`} value={firma} onChange={(e) => setFirma(e.target.value)} />
              </div>
              <div id="statusField" className={`dz-field dz-span-full${aktif && hasAny ? " hidden" : ""}`}>
                <span className="dz-label">Sonuç</span>
                <input type="hidden" id="statusSelect" name="status" value={durum} />
                <div className="flex flex-wrap gap-4">
                  {sonucSecenek.map(([v, l, ic, renk]) => (
                    <label key={v} className="dz-check"> <input type="radio" name="status_choice" value={v} checked={durum === v} onChange={() => setDurum(v)} /> <span className={`material-icons text-[18px] ${renk}`} aria-hidden="true">{ic}</span> <span className="dz-check-text">{l}</span> </label>
                  ))}
                </div>
              </div>
            </div>
          </section>
          {aktif && hasAny && (
            <section id="verificationSection" className="dz-card">
              <header className="dz-card__head"> <div> <h2 className="dz-card__title"> <span className="material-icons text-[20px] text-purple-600" aria-hidden="true">rule</span> Ara Doğrulama </h2> <p className="dz-card__desc">{vHasCriteria ? `Kabul kriteri ±${vc?.acceptance}${vc?.unit ? " " + vc.unit : ""}` : "Kontrol soruları"}</p> </div> </header>
              <div className="dz-card__body space-y-4">
                {vHasCriteria && <>
                  <div className="dz-field">
                    <label className="dz-label dz-label--required" htmlFor="referenceDeviceSelect">Referans Cihaz</label>
                    <select id="referenceDeviceSelect" name="reference_device_id" className="dz-select" value={refCihaz} onChange={(e) => setRefCihaz(e.target.value)}>
                      <option value="">Seçiniz...</option>
                      {referans.map((r) => <option key={r.id} value={r.id}>{r.name}{r.serial ? ` (${r.serial})` : ""}</option>)}
                    </select>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead><tr className="text-left text-xs text-text-muted"><th className="py-2 pr-3">Nominal{vc?.unit ? ` (${vc.unit})` : ""}</th><th className="py-2 pr-3">Ölçülen</th><th className="py-2 pr-3">Referans</th><th className="py-2 pr-3">Fark</th><th className="py-2">Sonuç</th></tr></thead>
                      <tbody>
                        {satirlar.map((s, i) => (
                          <tr key={i} data-vrow="" className="border-t border-surface-200">
                            <td data-vnominal="" className="py-2 pr-3 font-medium text-text-primary">{s.nominal}</td>
                            <td className="py-2 pr-3"><input data-vmeasured="" type="number" step="any" inputMode="decimal" className="dz-input" value={s.measured} onChange={(e) => setSatirlar(satirlar.map((x, j) => (j === i ? { ...x, measured: e.target.value } : x)))} /></td>
                            <td className="py-2 pr-3"><input data-vreference="" type="number" step="any" inputMode="decimal" className="dz-input" value={s.reference} onChange={(e) => setSatirlar(satirlar.map((x, j) => (j === i ? { ...x, reference: e.target.value } : x)))} /></td>
                            <td data-vdiff="" className="py-2 pr-3 tabular-nums">{hesap[i] ? (hesap[i]!.diff > 0 ? "+" : "") + hesap[i]!.diff.toFixed(2) : "—"}</td>
                            <td data-vresult="" className="py-2">{!hesap[i] ? <span className="text-text-muted">—</span> : hesap[i]!.ok
                              ? <span className="inline-flex items-center gap-0.5 text-green-700 dark:text-green-400 font-medium"><span className="material-icons text-[16px]" aria-hidden="true">check_circle</span>Uygun</span>
                              : <span className="inline-flex items-center gap-0.5 text-red-700 dark:text-red-400 font-medium"><span className="material-icons text-[16px]" aria-hidden="true">cancel</span>Uygun değil</span>}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-sm text-text-secondary">En büyük sapma: <strong id="vMaxDiff">{tamam ? maxDiff.toFixed(2) : "—"}</strong></p>
                </>}
                {vHasQuestions && (
                  <div id="vQuestionGroups" className="space-y-3">
                    {kontroller.map((g, gi) => (
                      <div key={gi} data-vgroup="" data-vgroup-title={g.title} className="border border-surface-200 rounded-lg p-3">
                        <h3 className="text-sm font-semibold text-text-primary mb-2">{g.title}</h3>
                        {g.items.map((it, qi) => (
                          <label key={qi} className="flex items-center justify-between gap-3 py-1.5 border-t border-surface-200 first:border-0">
                            <span className="text-sm text-text-secondary">{it.question}</span>
                            <span className="flex items-center gap-2">
                              <span data-vcheck-label="" className={`text-xs font-semibold w-20 text-right ${it.ok ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"}`}>{it.ok ? "Uygun" : "Uygun değil"}</span>
                              <input type="checkbox" data-vcheck="" data-question={it.question} checked={it.ok} onChange={(e) => setKontroller(kontroller.map((x, a) => (a === gi ? { ...x, items: x.items.map((y, b) => (b === qi ? { ...y, ok: e.target.checked } : y)) } : x)))} />
                            </span>
                          </label>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-surface-200 pt-3"> <span className="text-sm font-medium text-text-secondary">Genel Sonuç</span> <span id="vOverall" className={`text-lg font-bold ${genel.c}`}>{genel.t}</span> </div>
              </div>
            </section>
          )}
          <section className="dz-card">
            <header className="dz-card__head"> <h2 className="dz-card__title"> <span className="material-icons text-[20px]" aria-hidden="true">attach_file</span> Belge ve Açıklama </h2> </header>
            <div className="dz-card__body space-y-4">
              <div className="dz-field">
                <label className="dz-label" htmlFor="attachmentFile">Belge / Sertifika</label>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-surface-200 text-text-secondary hover:bg-surface-100 cursor-pointer transition-colors"> <span className="material-icons text-base" aria-hidden="true">upload_file</span> Dosya Seç
                    <input ref={dosyaRef} type="file" id="attachmentFile" name="attachment" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; if (f.size > 10 * 1024 * 1024) { toast.error("Dosya boyutu 10MB'dan büyük olamaz."); e.target.value = ""; return; } setDosya(f.name); setKaldir("0"); }} />
                  </label>
                  <span id="fileName" className="text-sm text-text-muted truncate">{dosya}</span>
                  <button type="button" id="removeFileBtn" onClick={() => { if (dosyaRef.current) dosyaRef.current.value = ""; setDosya(BOS_DOSYA); setKaldir("1"); }} className={`text-red-600 hover:text-red-700 dark:text-red-400${dosya === BOS_DOSYA ? " hidden" : ""}`} title="Dosyayı kaldır"> <span className="material-icons text-[18px]" aria-hidden="true">close</span> </button>
                  <input type="hidden" id="removeAttachment" name="remove_attachment" value={kaldir} />
                </div>
              </div>
              <div className="dz-field">
                <label className="dz-label" htmlFor="description">Açıklama</label>
                <textarea id="description" name="description" rows={3} autoComplete="off" className="dz-textarea" placeholder="Yapılan işlem hakkında notlar..." defaultValue={kayit?.description ?? ""} />
              </div>
            </div>
          </section>
          <div className="dz-card dz-form-actions">
            <Link href={`/admin/devices/${device.id}/maintenance`} className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-surface-200 text-text-secondary hover:bg-surface-100 transition-colors"> İptal </Link>
            <button type="submit" disabled={gonderiyor} className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-medium transition-colors">
              {gonderiyor ? <><span className="material-icons text-base animate-spin" aria-hidden="true">refresh</span> Kaydediliyor...</> : <> <span className="material-icons text-base" aria-hidden="true">save</span> {kayit ? "Güncelle" : "Kaydet"} </>}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
