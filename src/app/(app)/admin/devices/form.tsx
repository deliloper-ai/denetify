"use client";

/* Orijinal /admin/devices/create, /{id}/edit ve /{id}/save-as formu (deviceForm) birebir React karşılığı.
   Gönderim orijinal gibi multipart FormData ile /api/devices (yeni) veya /api/devices/{id} (güncelleme). */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { taslakSil } from "@/components/shell/form-autosave";
import type { CihazJson } from "@/lib/devices";
import { DateInput } from "@/components/ui/flatpickr";

type Mod = "create" | "edit" | "save-as";
type Sec = { id: number; name: string };
type Grup = { key: number; title: string; questions: string };
const TIP = [["maintenance", "Bakım", "build", "Son Bakım Tarihi"], ["verification", "Ara Doğrulama", "verified", "Son Doğrulama Tarihi"], ["calibration", "Kalibrasyon", "precision_manufacturing", "Son Kalibrasyon Tarihi"]] as const;
const BIRIM: Record<string, string> = { day: "days", week: "weeks", month: "months", year: "years", days: "days", weeks: "weeks", months: "months", years: "years" };
const UNITS: [string, [string, string][]][] = [
  ["Uzunluk / Boyut", [["mm", "mm (milimetre)"], ["cm", "cm (santimetre)"], ["m", "m (metre)"], ["km", "km (kilometre)"], ["µm", "µm (mikrometre)"], ["inch", "inch (inç)"]]],
  ["Basınç", [["bar", "bar"], ["mbar", "mbar"], ["Pa", "Pa (pascal)"], ["kPa", "kPa"], ["MPa", "MPa"], ["psi", "psi"], ["atm", "atm"], ["mmHg", "mmHg"]]],
  ["Sıcaklık", [["°C", "°C (santigrat)"], ["°F", "°F (fahrenhayt)"], ["K", "K (kelvin)"]]],
  ["Kütle / Ağırlık", [["mg", "mg"], ["g", "g (gram)"], ["kg", "kg"], ["ton", "ton"]]],
  ["Kuvvet / Tork", [["N", "N (newton)"], ["kN", "kN"], ["Nm", "Nm (newton-metre)"], ["kgf", "kgf"]]],
  ["Elektrik", [["V", "V (volt)"], ["mV", "mV"], ["kV", "kV"], ["A", "A (amper)"], ["mA", "mA"], ["Ω", "Ω (ohm)"], ["kΩ", "kΩ"], ["MΩ", "MΩ"], ["W", "W (watt)"], ["kW", "kW"], ["Hz", "Hz (hertz)"], ["kHz", "kHz"]]],
  ["Hacim / Debi", [["mL", "mL"], ["L", "L (litre)"], ["m³", "m³"], ["L/dk", "L/dk"], ["m³/h", "m³/h"]]],
  ["Diğer", [["rpm", "rpm (devir/dk)"], ["°", "° (açı / derece)"], ["%", "% (yüzde)"], ["%RH", "%RH (bağıl nem)"], ["ppm", "ppm"], ["lux", "lux"], ["dB", "dB (desibel)"], ["s", "s (saniye)"], ["dk", "dk (dakika)"]]],
];
const statusColors: Record<string, string> = { active: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200", inactive: "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200", maintenance: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200" };
const statusLabels: Record<string, string> = { active: "Aktif", inactive: "Pasif", maintenance: "Bakımda" };
const usageColors: Record<string, string> = { field: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200", intermediate_verification: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200" };
const usageLabels: Record<string, string> = { field: "Saha", intermediate_verification: "Ara Doğrulama" };
const geriBtn = "inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-surface-200 text-text-secondary hover:bg-surface-100 transition-colors";
let gk = 0;

/** Orijinal custom-select-wrapper: arama kutusu + açılır sonuç listesi + seçilen rozetler */
function CokluSecim({ tur, secili, setSecili, gizli, hata }: { tur: "department" | "user"; secili: Sec[]; setSecili: (v: Sec[]) => void; gizli: boolean; hata: React.ReactNode }) {
  const dep = tur === "department";
  const [q, setQ] = useState(""), [acik, setAcik] = useState(false), [yukleniyor, setYukleniyor] = useState(false);
  const [liste, setListe] = useState<{ id: number; name: string; email?: string | null; avatar?: string | null }[] | null>(null);
  const [hataV, setHataV] = useState(false);
  const kap = useRef<HTMLDivElement>(null), z = useRef<ReturnType<typeof setTimeout>>(undefined);
  async function yukle(query: string, limit: number) {
    setAcik(true); setYukleniyor(true); setListe([]); setHataV(false);
    try {
      const r = await fetch(`${dep ? "/api/departments" : "/api/departments/users"}?${new URLSearchParams({ search: query, per_page: String(limit) })}`, { headers: { Accept: "application/json" } });
      if (!r.ok) throw new Error();
      const j = await r.json();
      setListe(j.data?.data || j.data || []);
    } catch { setHataV(true); } finally { setYukleniyor(false); }
  }
  useEffect(() => {
    const f = (e: MouseEvent) => { if (!(e.target as Element).closest?.(".custom-select-wrapper")) setAcik(false); };
    document.addEventListener("click", f); return () => document.removeEventListener("click", f);
  }, []);
  const gor = (liste ?? []).filter((x) => !secili.some((s) => s.id === x.id));
  return (
    <div id={dep ? "departmentField" : "userField"} className={`${gizli ? "hidden " : ""}dz-field dz-span-full`}>
      <label className="dz-label" htmlFor={dep ? "department_search" : "user_search"}>
        {dep ? "Departmanlar" : "Personeller"}
        <span className="text-xs text-text-muted font-normal">(birden fazla seçilebilir)</span>
      </label>
      <div className="custom-select-wrapper relative" ref={kap}>
        <input autoComplete="off" type="text" id={dep ? "department_search" : "user_search"} placeholder={dep ? "Departman ara..." : "Personel ara..."} className="dz-input" value={q}
          onClick={(e) => { e.stopPropagation(); if (q.trim() === "" && !acik) yukle("", 3); else setAcik(true); }}
          onChange={(e) => { const v = e.target.value; setQ(v); clearTimeout(z.current); z.current = setTimeout(() => yukle(v.trim(), v.trim() ? 15 : 3), 300); }} />
        <input type="hidden" id={dep ? "assigned_department_id" : "assigned_user_id"} name={dep ? "assigned_department_id" : "assigned_user_id"} value={JSON.stringify(secili.map((s) => s.id))} />
        <div id={dep ? "department_dropdown" : "user_dropdown"} className={`${acik ? "" : "hidden "}absolute z-50 w-full mt-1 bg-surface-0 border border-surface-200 rounded-lg shadow-lg max-h-60 overflow-y-auto`}>
          <div id={dep ? "department_options" : "user_options"} className="py-1">
            {!yukleniyor && hataV && <div className={`px-4 py-2 text-sm text-red-600 dark:text-red-400${dep ? "" : " text-center"}`}>Yükleme hatası</div>}
            {!yukleniyor && !hataV && liste && gor.length === 0 && <div className={`px-4 py-2 text-sm text-gray-500 italic dark:text-gray-400${dep ? "" : " text-center"}`}>Sonuç bulunamadı</div>}
            {!yukleniyor && gor.map((x) => (
              <div key={x.id} onClick={() => { setSecili([...secili, { id: x.id, name: x.name }]); setQ(""); setAcik(false); }}
                className={`px-4 py-2 cursor-pointer ${dep ? "hover:bg-blue-50" : "hover:bg-green-50"} dark:hover:bg-gray-700 transition-colors border-b border-gray-100 dark:border-gray-600 last:border-0 flex items-center gap-3`}>
                {dep
                  ? <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900 flex items-center justify-center text-blue-600 dark:text-blue-300 font-bold text-xs flex-shrink-0"> {x.name.charAt(0).toUpperCase()} </div>
                  : <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-900 border-2 border-white dark:border-gray-800 overflow-hidden flex items-center justify-center text-green-600 dark:text-green-300 font-bold text-xs flex-shrink-0"> {x.avatar ? <img loading="lazy" src={x.avatar} alt="" className="w-full h-full object-cover" /> : x.name.charAt(0).toUpperCase()} </div>}
                <div className="min-w-0">
                  <div className="text-sm font-medium text-text-primary truncate">{x.name}</div>
                  {!dep && <div className="text-[10px] text-gray-500 dark:text-gray-400 truncate">{x.email}</div>}
                </div>
              </div>
            ))}
          </div>
          <div id={dep ? "department_loading" : "user_loading"} className={`${yukleniyor ? "" : "hidden "}px-4 py-2 text-sm text-text-muted text-center`}> <span className="material-icons text-base animate-spin" aria-hidden="true">refresh</span> Yükleniyor... </div>
        </div>
      </div>
      <div id={dep ? "selected_departments" : "selected_users"} className="flex flex-wrap gap-2">
        {secili.map((s) => (
          <span key={s.id} className={`inline-flex items-center px-3 py-1 rounded-full text-sm ${dep ? "bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200" : "bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200"}`}>
            {s.name}
            <button aria-label={dep ? "Departmanı kaldır" : "Kullanıcıyı kaldır"} type="button" onClick={() => { setSecili(secili.filter((x) => x.id !== s.id)); yukle(q, q.trim() ? 15 : 3); }} className={`ml-2 ${dep ? "hover:text-blue-600 dark:hover:text-blue-400" : "hover:text-green-600 dark:hover:text-green-400"}`}> <span className="material-icons text-sm" aria-hidden="true">close</span> </button>
          </span>
        ))}
      </div>
      {hata}
    </div>
  );
}

export function DeviceForm({ mode, device, periyot, today }: { mode: Mod; device?: CihazJson; periyot?: Record<string, { value: number | null; unit: string | null; last: string | null }>; today: string }) {
  const router = useRouter();
  const d = device;
  const [atama, setAtama] = useState(d?.assignment_type ?? "none");
  const [deps, setDeps] = useState<Sec[]>(d?.assigned_departments ?? []);
  const [users, setUsers] = useState<Sec[]>(d?.assigned_users ?? []);
  const [acikP, setAcikP] = useState<Record<string, boolean>>({ maintenance: !!d?.has_maintenance_period, verification: !!d?.has_verification_period, calibration: !!d?.has_calibration_period });
  const vc = d?.verification_criteria;
  const [vcAcik, setVcAcik] = useState(mode === "edit" && !!vc);
  const [gruplar, setGruplar] = useState<Grup[]>(mode === "edit" ? (vc?.question_groups ?? []).map((g) => ({ key: ++gk, title: g.title, questions: g.questions.join("\n") })) : []);
  const [foto, setFoto] = useState<string | null>(mode === "edit" ? d?.photo_url ?? null : null);
  const [gonderiyor, setGonderiyor] = useState(false);
  const [hatalar, setHatalar] = useState<Record<string, string[]>>({});
  const form = useRef<HTMLFormElement>(null);

  const grupJson = () => { const g = gruplar.map((x) => ({ title: x.title.trim(), questions: x.questions.split(/\r?\n/).map((s) => s.trim()).filter(Boolean) })).filter((x) => x.title || x.questions.length); return g.length ? JSON.stringify(g) : ""; };
  const err = (k: string) => (hatalar[k] ? <p className="dz-field-error text-xs mt-1" aria-live="polite">{hatalar[k][0]}</p> : null);
  const inv = (k: string) => (hatalar[k] ? " is-invalid" : "");

  async function gonder(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (gonderiyor) return;
    // Orijinal: kriter alanı kapalıyken içinde dolu alan varsa kriter bölümü açılır
    if (!vcAcik && [...e.currentTarget.querySelectorAll<HTMLInputElement>("#verificationCriteriaBody [name^=verification_]")].some((el) => String(el.value || "").trim() !== "")) setVcAcik(true);
    setGonderiyor(true); setHatalar({});
    const fd = new FormData(e.currentTarget);
    if (mode === "edit") fd.append("_method", "POST");
    try {
      const r = await fetch(mode === "edit" ? `/api/devices/${d!.id}` : "/api/devices", { method: "POST", headers: { Accept: "application/json" }, body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (r.status === 422 && j.errors && Object.keys(j.errors).length) {
          setHatalar(j.errors);
          queueMicrotask(() => form.current?.querySelector(".is-invalid")?.scrollIntoView({ block: "center", behavior: "smooth" }));
        } else toast.error("Hata: " + (j.message || (mode === "edit" ? "Güncelleme başarısız" : "Kayıt başarısız")));
        setGonderiyor(false);
        return;
      }
      taslakSil(form.current);
      if (mode === "edit") { toast.success("Cihaz başarıyla güncellendi!"); router.push(`/admin/devices/${d!.id}`); }
      else if (mode === "save-as") { toast.success("Yeni cihaz başarıyla oluşturuldu!"); router.push(`/admin/devices/${encodeURIComponent(j?.data?.id)}`); }
      else { toast.success("Cihaz başarıyla oluşturuldu!"); router.push("/admin/devices"); }
      router.refresh();
    } catch (x) {
      toast.error(x instanceof TypeError ? "Sunucuya ulaşılamadı; bağlantınızı kontrol edip yeniden deneyin." : "Hata: " + (x as Error).message);
      setGonderiyor(false);
    }
  }

  const baslik = mode === "create"
    ? <h1 className="dz-page-title"> <span className="material-icons" aria-hidden="true">add_circle</span> Yeni Cihaz </h1>
    : <h1 id="deviceName" className="dz-page-title"> <i className="material-icons mr-2 text-[40px] leading-none" aria-hidden="true">{mode === "edit" ? "edit" : "content_copy"}</i> {d!.name} - {mode === "edit" ? "Düzenle" : "Kopyala"} </h1>;
  const rozetler = d && mode !== "create" && (
    <div id="deviceBadges" className="flex items-center gap-2 mt-2">
      <span className={`px-2 py-1 text-xs font-semibold rounded-full ${statusColors[d.status]}`}> {statusLabels[d.status]}{mode === "save-as" ? " (Orijinal)" : ""} </span>
      <span className={`px-2 py-1 text-xs font-semibold rounded-full ${usageColors[d.usage_type]}`}> {usageLabels[d.usage_type]} </span>
      {mode === "save-as" && <span className="px-2 py-1 text-xs font-semibold rounded-full bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200"> Kopyalanacak </span>}
    </div>
  );
  const dolu = mode !== "create";
  const pv = (t: string) => (dolu ? periyot?.[t] : undefined);

  const icerik = (
    <>
      <div className="dz-page-head">
        <div>
          {baslik}
          {mode === "create" && <p className="dz-card__desc">Cihaz bilgilerini ve bakım periyotlarını tanımlayın.</p>}
          {mode === "save-as" && <p className="dz-card__desc">Mevcut cihazın bilgileriyle yeni bir cihaz oluşturun.</p>}
          {rozetler}
        </div>
        <Link href="/admin/devices" className={geriBtn}> <span className="material-icons text-base" aria-hidden="true">arrow_back</span> Geri Dön </Link>
      </div>
      <form id="deviceForm" data-autosave={mode === "create" ? "device-create" : mode === "edit" ? `device-edit-${d!.id}` : undefined} ref={form} onSubmit={gonder} encType="multipart/form-data" className="space-y-6" noValidate>
        <section className="dz-card">
          <header className="dz-card__head"> <h2 className="dz-card__title"> <span className="material-icons text-[20px]" aria-hidden="true">precision_manufacturing</span> Temel Bilgiler </h2> </header>
          <div className="dz-card__body dz-grid dz-grid--2">
            <div className="dz-field dz-span-full"> <label className="dz-label dz-label--required" htmlFor="device_name">Cihaz Adı</label> <input autoComplete="off" type="text" id="device_name" name="name" required placeholder="örn. Dijital Manometre" className={"dz-input" + inv("name")} defaultValue={dolu ? d?.name : ""} />{err("name")} </div>
            <div className="dz-field"> <label className="dz-label dz-label--required" htmlFor="usage_type">Kullanım Tipi</label> <select id="usage_type" name="usage_type" required className={"dz-select" + inv("usage_type")} defaultValue={dolu ? d?.usage_type : "field"}> <option value="field">Saha</option> <option value="intermediate_verification">Ara Doğrulama</option> </select>{err("usage_type")} </div>
            <div className="dz-field"> <label className="dz-label" htmlFor="status">Durum</label> <select id="status" name="status" className={"dz-select" + inv("status")} defaultValue={dolu ? d?.status : "active"}> <option value="active">Aktif</option> <option value="inactive">Pasif</option> <option value="maintenance">Bakımda</option> </select>{err("status")} </div>
            <div className="dz-field"> <label className="dz-label" htmlFor="manufacturer">Üretici / Marka</label> <input autoComplete="off" type="text" id="manufacturer" name="manufacturer" className="dz-input" defaultValue={dolu ? d?.manufacturer ?? "" : ""} /> </div>
            <div className="dz-field"> <label className="dz-label" htmlFor="model">Tip / Model</label> <input autoComplete="off" type="text" id="model" name="model" className="dz-input" defaultValue={dolu ? d?.model ?? "" : ""} /> </div>
            <div className="dz-field dz-span-full"> <label className="dz-label" htmlFor="serial_number">Cihaz Kodu / Seri No</label> <input autoComplete="off" autoCapitalize="characters" type="text" id="serial_number" name="serial_number" className="dz-input" defaultValue={dolu ? d?.serial_number ?? "" : ""} /> <span className="dz-hint">Karekod etiketinde ve raporlarda bu numara görünür.</span> </div>
            <div className="dz-field dz-span-full">
              <label className="dz-label" htmlFor="photoInput">Cihaz Fotoğrafı</label>
              <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" id="photoInput" className={"dz-file" + inv("photo")} onChange={(e) => { const f = e.target.files?.[0]; if (f) { const rd = new FileReader(); rd.onload = (ev) => setFoto(String(ev.target?.result ?? "")); rd.readAsDataURL(f); } }} />
              <span className="dz-hint">JPG veya PNG. Cihaz kartında görünür.</span>{err("photo")}
              <div id="photoPreview" className={foto ? "" : "hidden"}> <img loading="lazy" src={foto || undefined} alt="Önizleme" className="h-32 w-32 object-cover rounded-lg border border-surface-200" /> </div>
            </div>
          </div>
        </section>
        <section className="dz-card">
          <header className="dz-card__head"> <div> <h2 className="dz-card__title"> <span className="material-icons text-[20px]" aria-hidden="true">assignment_ind</span> Zimmet </h2> <p className="dz-card__desc">Cihazı kimlerin kullanabileceğini belirler.</p> </div> </header>
          <div className="dz-card__body dz-grid dz-grid--2">
            <div className="dz-field"> <label className="dz-label" htmlFor="assignmentType">Zimmet Türü</label> <select name="assignment_type" id="assignmentType" className="dz-select" value={atama} onChange={(e) => setAtama(e.target.value as typeof atama)}> <option value="none">Herkese Açık</option> <option value="department">Departman Bazlı</option> <option value="user">Personel Bazlı</option> </select> </div>
            <CokluSecim tur="department" secili={deps} setSecili={setDeps} gizli={atama !== "department"} hata={err("assigned_department_id")} />
            <CokluSecim tur="user" secili={users} setSecili={setUsers} gizli={atama !== "user"} hata={err("assigned_user_id")} />
          </div>
        </section>
        <section className="dz-card">
          <header className="dz-card__head"> <div> <h2 className="dz-card__title"> <span className="material-icons text-[20px]" aria-hidden="true">event_repeat</span> Periyot Ayarları </h2> <p className="dz-card__desc"> Vade tarihi <strong>son yapılış tarihi + periyot</strong> olarak sunucuda hesaplanır. </p> </div> </header>
          <div className="dz-card__body space-y-3">
            {TIP.map(([t, l, ic, sonL]) => (
              <div key={t} className="rounded-lg border border-surface-200 overflow-hidden">
                <label className="dz-check w-full px-4 py-3 bg-surface-50">
                  <input type="checkbox" name={`has_${t}_period`} id={`${t}Check`} className="periyot-anahtar" data-tip={t} checked={!!acikP[t]} onChange={(e) => setAcikP({ ...acikP, [t]: e.target.checked })} />
                  <span className="material-icons text-[18px] text-text-muted" aria-hidden="true">{ic}</span> <span className="dz-check-text">{l}</span>
                </label>
                <div id={`${t}Fields`} className={`${acikP[t] ? "" : "hidden "}dz-grid dz-grid--3 px-4 pb-4 pt-4 border-t border-surface-200`}>
                  <div className="dz-field"> <label className="dz-label" htmlFor={`${t}_period_value`}>Periyot</label> <input autoComplete="off" type="number" id={`${t}_period_value`} name={`${t}_period_value`} min={1} max={36500} defaultValue={pv(t)?.value ?? ""} inputMode="numeric" placeholder="örn. 12" className={"dz-input" + inv(`${t}_period_value`)} />{err(`${t}_period_value`)} </div>
                  <div className="dz-field"> <label className="dz-label" htmlFor={`${t}_period_unit`}>Birim</label> <select id={`${t}_period_unit`} name={`${t}_period_unit`} className="dz-select" defaultValue={BIRIM[pv(t)?.unit ?? "days"] ?? "days"}> <option value="days">Gün</option> <option value="weeks">Hafta</option> <option value="months">Ay</option> <option value="years">Yıl</option> </select> </div>
                  <div className="dz-field"> <label className="dz-label" htmlFor={`last_${t}_date`}>{sonL}</label> <DateInput id={`last_${t}_date`} name={`last_${t}_date`} max={today} defaultValue={pv(t)?.last ?? ""} className={"dz-input" + inv(`last_${t}_date`)} />{err(`last_${t}_date`)} </div>
                </div>
              </div>
            ))}
          </div>
        </section>
        {mode !== "save-as" && (
          <div className="bg-surface-0 rounded-lg shadow-sm">
            <button type="button" onClick={() => setVcAcik(!vcAcik)} className="w-full flex items-center justify-between p-6 text-left">
              <div className="flex items-center gap-3">
                <span className="material-icons text-purple-600 dark:text-purple-400" aria-hidden="true">rule</span>
                <div> <h2 className="text-lg font-semibold text-text-primary">Ara Doğrulama Kriterleri</h2> <p className="text-xs text-text-muted">Opsiyonel — cihazın iç (ara) doğrulaması için kabul kriteri, birim ve ölçüm noktaları.</p> </div>
              </div>
              <span id="vcChevron" className="material-icons text-text-muted transition-transform duration-200" style={vcAcik ? { transform: "rotate(180deg)" } : undefined}>expand_more</span>
            </button>
            <div id="verificationCriteriaBody" className={`${vcAcik ? "" : "hidden "}px-6 pb-6 pt-2 space-y-4 border-t border-surface-200`}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-text-secondary mb-2">Kabul Kriteri (mutlak ±)</label>
                  <div className="relative"> <span className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted text-sm">±</span> <input autoComplete="off" inputMode="decimal" type="number" step="any" min={0} name="verification_acceptance" data-field="verification_criteria.acceptance" placeholder="0.52" defaultValue={mode === "edit" && vc?.acceptance != null ? String(vc.acceptance) : ""} className={"w-full pl-8 pr-3 py-2 border border-surface-200 rounded-lg focus:ring-2 focus:ring-brand-600 bg-surface-0 text-text-primary" + inv("verification_acceptance")} /> </div>
                  {err("verification_acceptance")}
                  <p className="mt-1 text-[11px] text-text-muted">Ölçümün izin verilen sapma toleransı. Ondalık için nokta kullanın (örn. 0.52).</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-text-secondary mb-2">Birim</label>
                  <select name="verification_unit" data-field="verification_criteria.unit" defaultValue={mode === "edit" ? vc?.unit ?? "" : ""} className="w-full px-3 py-2 border border-surface-200 rounded-lg focus:ring-2 focus:ring-brand-600 bg-surface-0 text-text-primary">
                    <option value="">Seçiniz...</option>
                    {UNITS.map(([g, o]) => <optgroup key={g} label={g}>{o.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</optgroup>)}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="verification_points" className="block text-sm font-medium text-text-secondary mb-2">Ölçüm Noktaları</label>
                <input id="verification_points" autoComplete="off" type="text" name="verification_points" data-field="verification_criteria.points" placeholder="Örn: 4, 8, 12, 16, 20" defaultValue={mode === "edit" ? (vc?.points ?? []).join(", ") : ""} className="w-full px-3 py-2 border border-surface-200 rounded-lg focus:ring-2 focus:ring-brand-600 bg-surface-0 text-text-primary" />
                <p className="mt-1 text-[11px] text-text-muted">İstediğiniz kadar nokta girin; virgül veya boşlukla ayırın. Ondalık için nokta kullanın.</p>
              </div>
              <div className="border-t border-surface-200 pt-4">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="text-sm font-semibold text-text-primary">Ara Doğrulama Soruları <span className="text-text-muted font-normal">(opsiyonel)</span></h3>
                  <button type="button" onClick={() => setGruplar([...gruplar, { key: ++gk, title: "", questions: "" }])} className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400"> <span className="material-icons text-[16px]" aria-hidden="true">add</span> Bölüm Ekle </button>
                </div>
                <p className="text-[11px] text-text-muted mb-3">Birden çok bölüm ekleyebilirsiniz (örn. Görsel Kontrol, Fonksiyon Testi). Her bölümün kendi başlığı ve soruları olur; kayıtta her soru ✓ / ✗ işaretlenir, sertifikaya yansır.</p>
                <div id="questionGroups" className="space-y-3">
                  {gruplar.map((g) => (
                    <div key={g.key} className="qgroup border border-surface-200 rounded-lg p-3 bg-surface-50/40">
                      <div className="flex items-center gap-2 mb-2">
                        <input autoComplete="off" type="text" data-qg-title="" placeholder="Bölüm başlığı (örn. Görsel Kontrol)" value={g.title} onChange={(e) => setGruplar(gruplar.map((x) => (x.key === g.key ? { ...x, title: e.target.value } : x)))} className="flex-1 px-3 py-1.5 text-sm font-medium border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600" />
                        <button type="button" data-qg-remove="" onClick={() => setGruplar(gruplar.filter((x) => x.key !== g.key))} className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md dark:text-red-400" title="Bölümü sil"> <span className="material-icons text-[18px]" aria-hidden="true">delete_outline</span> </button>
                      </div>
                      <textarea autoComplete="off" data-qg-questions="" rows={3} placeholder={"Her satıra bir soru:\nGövde/yüzeyde hasar var mı?\nEtiketler okunabilir mi?"} value={g.questions} onChange={(e) => setGruplar(gruplar.map((x) => (x.key === g.key ? { ...x, questions: e.target.value } : x)))} className="w-full px-3 py-2 text-sm border border-surface-200 rounded-md bg-surface-0 text-text-primary resize-y" />
                    </div>
                  ))}
                </div>
                <p id="questionGroupsEmpty" className={`${gruplar.length ? "hidden " : ""}text-[11px] text-text-muted italic`}>Henüz bölüm yok — &quot;Bölüm Ekle&quot; ile başlayın.</p>
                <input type="hidden" name="verification_question_groups" data-field="verification_criteria.question_groups" id="verificationQuestionGroups" value={grupJson()} />
              </div>
            </div>
          </div>
        )}
        <section className="dz-card">
          <header className="dz-card__head"> <h2 className="dz-card__title"> <span className="material-icons text-[20px]" aria-hidden="true">notes</span> Notlar </h2> </header>
          <div className="dz-card__body"> <div className="dz-field">
            {mode === "save-as"
              ? <textarea autoComplete="off" name="notes" rows={4} className="dz-textarea" placeholder="Cihaz hakkında notlar..." defaultValue={d?.notes ?? ""} />
              : <textarea autoComplete="off" id="device_notes" aria-label="Notlar" name="notes" rows={4} className="dz-textarea" placeholder="Cihaz hakkında notlar..." defaultValue={dolu ? d?.notes ?? "" : ""} />}
          </div> </div>
        </section>
        <div className="dz-card dz-form-actions">
          <Link href="/admin/devices" className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-surface-200 text-text-secondary hover:bg-surface-100 transition-colors"> İptal </Link>
          {mode === "edit" && <button type="button" id="duplicateBtn" onClick={() => router.push(`/admin/devices/${d!.id}/save-as`)} className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-surface-200 text-text-secondary hover:bg-surface-100 transition-colors"> <span className="material-icons text-base" aria-hidden="true">content_copy</span> Farklı Kaydet </button>}
          <button type="submit" disabled={gonderiyor} className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-medium transition-colors">
            {gonderiyor
              ? <><span className={`material-icons text-base mr-2 animate-spin`} aria-hidden="true">{mode === "save-as" ? "refresh" : "hourglass_empty"}</span>{mode === "edit" ? "Güncelleniyor..." : "Kaydediliyor..."}</>
              : <> <span className="material-icons text-base" aria-hidden="true">save</span> {mode === "edit" ? "Değişiklikleri Kaydet" : mode === "save-as" ? "Yeni Cihaz Olarak Kaydet" : "Kaydet"} </>}
          </button>
        </div>
      </form>
    </>
  );
  /* Orijinal: yeni cihazda başlık ve form doğrudan space-y-6 içinde; düzenle/kopyala sayfasında gizli #loading + #content-container */
  return mode === "create"
    ? <div className="space-y-6">{icerik}</div>
    : <div className="space-y-6"><div id="loading" className="hidden" /><div id="content-container"><div className="space-y-6">{icerik}</div></div></div>;
}
