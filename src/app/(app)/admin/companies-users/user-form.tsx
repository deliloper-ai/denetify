"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { TagMultiSelect, type TagItem } from "@/components/ui/tag-ms";
import { bicimle } from "@/lib/telefon";
import { DateInput } from "@/components/ui/flatpickr";
import type { UFResult, UFUser } from "@/lib/user-form";
import { companySearch, referrerSearch, submitCompanyUserForm } from "./actions";

type Em = { _id: string; id: number | null; email: string; type: string; is_primary: boolean };
type Ref = { id: number; name: string; is_staff: boolean; company_name?: string | null };
const inp = "w-full h-10 px-3 text-crm bg-surface-0 text-text-primary border border-surface-200 rounded focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600";
const lbl = "block text-caption font-medium text-text-secondary mb-1";
const sec = "bg-surface-0 border border-surface-200 rounded shadow-sm p-5";
const h2 = "text-crm font-semibold text-text-primary flex items-center gap-2";
const Ic = ({ n }: { n: string }) => <span aria-hidden="true" className="material-icons text-brand-600 dark:text-brand-400 text-[20px]">{n}</span>;
const Req = () => <><span className="text-danger-700 dark:text-red-400" aria-hidden="true">*</span><span className="sr-only"> (zorunlu)</span></>;
const rid = () => "e" + Math.random();
const LABELS: Record<string, string> = { name: "Ad Soyad", phone: "Telefon", role_id: "Rol", company_id: "Firma", password: "Şifre", password_confirmation: "Şifre Tekrar", current_password: "Mevcut parolanız", avatar: "Avatar", is_active: "Durum", tc_number: "TC Kimlik No", registration_number: "Kayıt No", hire_date: "İşe Giriş Tarihi", "data_json.tc_number": "TC Kimlik No", _general: "Genel" };
const fieldLabel = (k: string) => LABELS[k] ?? (k.startsWith("emails.") ? "E-posta" : k.startsWith("department_ids") ? "Departman" : k);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** Personel formu (formType "user") için sunucu uçları */
export type StaffFormApi = {
  submit: (id: number | null, fd: FormData) => Promise<UFResult>;
  departments: (q: string, n: number) => Promise<TagItem[]>;
  roles: { id: number; name: string }[];
  isSelf: boolean; hassasGorebilir: boolean;
};

/** Orijinal resources/js/pages/users-form.js — userForm() (firma yetkilisi) */
export function CompanyUserForm({ mode, user, avatarUrl, preCompany, cancelUrl, staff }: { mode: "create" | "edit"; user: UFUser | null; avatarUrl: string | null; preCompany: { id: number; name: string } | null; cancelUrl: string; staff?: StaffFormApi }) {
  const router = useRouter();
  const isUser = !!staff;
  const [roleId, setRoleId] = useState(user?.role_id ? String(user.role_id) : "");
  const [depts, setDepts] = useState<TagItem[]>(user?.departments ?? []);
  const [ek, setEk] = useState({ tc_number: user?.tc_number ?? "", occupation: user?.occupation ?? "", ministry_registration_number: user?.ministry_registration_number ?? "", diploma_number: user?.diploma_number ?? "", diploma_date: String(user?.diploma_date ?? "").slice(0, 10), hire_date: String(user?.hire_date ?? "").slice(0, 10) });
  const setE = (k: keyof typeof ek, v: string) => setEk((o) => ({ ...o, [k]: v }));
  const [curPass, setCurPass] = useState("");
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [active, setActive] = useState(user ? user.is_active : true);
  const [welcome, setWelcome] = useState(true);
  const [emails, setEmails] = useState<Em[]>(() => user?.emails.length ? user.emails.map((e) => ({ _id: rid(), id: e.id ?? null, email: e.email, type: e.type || "primary", is_primary: e.is_primary }))
    : [{ _id: rid(), id: null, email: "", type: "primary", is_primary: true }]);
  const [companies, setCompanies] = useState<TagItem[]>(user?.companies.length ? user.companies : preCompany ? [preCompany] : []);
  const [refSrc, setRefSrc] = useState<"official" | "staff">(user?.referrer?.is_staff ? "staff" : "official");
  const [referrer, setReferrer] = useState<Ref | null>(user?.referrer ?? null);
  const [refQ, setRefQ] = useState("");
  const [refRes, setRefRes] = useState<Ref[]>([]);
  const [pass, setPass] = useState(""), [pass2, setPass2] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(avatarUrl);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [ask, setAsk] = useState<{ from: string; to: string } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const refTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [initialEmails] = useState(() => [user?.email, ...(user?.emails ?? []).map((e) => e.email)].filter(Boolean).map((e) => String(e).trim().toLowerCase()));
  const initialPrimary = (user?.email ?? "").trim().toLowerCase();

  // Yeni kayıtta rastgele 12 karakterlik şifre üretilip gösterilir
  const generatePin = () => {
    const h = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789", r = new Uint32Array(12);
    crypto.getRandomValues(r);
    const p = Array.from(r, (n) => h[n % h.length]).join("");
    setPass(p); setPass2(p);
  };
  useEffect(() => { if (mode !== "edit") queueMicrotask(() => { generatePin(); setShowPass(true); }); }, [mode]);

  const strength = (() => { const p = pass; let s = 0; if (p.length >= 8) s++; if (p.length >= 12) s++; if ((/[A-Z]/.test(p) && /[a-z]/.test(p)) || /\d/.test(p)) s++; if (/[^\w\s]/.test(p) || p.length >= 12) s++; return s; })();
  const sColor = ["", "bg-red-500", "bg-orange-500", "bg-yellow-500", "bg-green-500"][strength] || "bg-gray-200 dark:bg-gray-600";
  const sText = ["", "text-red-600 dark:text-red-400", "text-orange-600 dark:text-orange-400", "text-yellow-700 dark:text-yellow-400", "text-green-700 dark:text-green-400"][strength] || "text-gray-500 dark:text-gray-400";
  const sLabel = ["Çok zayıf", "Zayıf", "Orta", "İyi", "Güçlü"][strength] || "";
  const initials = (() => { const n = name.trim(); if (!n) return "?"; const p = n.split(/\s+/); return ((p[0]?.[0] || "") + (p.slice(-1)[0]?.[0] || "")).toLocaleUpperCase("tr"); })();
  const primaryEmail = () => emails.find((e) => e.is_primary)?.email || emails[0]?.email || "";
  const filled = emails.filter((e) => e.email.trim());
  const emailChanged = filled.some((e) => !initialEmails.includes(e.email.trim().toLowerCase())) || (filled.length > 0 && (filled.find((e) => e.is_primary) || filled[0]).email.trim().toLowerCase() !== initialPrimary);
  const emailKey = (em: Em) => { if (!em.email.trim()) return undefined; let n = 0; for (const e of emails) { if (e === em) break; if (e.email.trim()) n++; } return `emails.${n}.email`; };
  const err = (k?: string) => (k ? errors[k] : undefined);
  const cls = (base: string, k?: string) => (err(k) ? `${base} is-invalid` : base);
  const msg = (k?: string) => (err(k) ? <p className="dz-field-error text-xs mt-1" aria-live="polite">{err(k)}</p> : null);

  const fetchRefs = async (n: number, q: string, src = refSrc) => {
    try { setRefRes(await referrerSearch(src === "staff", q, n, user?.id)); }
    catch { setRefRes([]); toast.error("Kişi listesi alınamadı; yetkinizi kontrol edin ya da sayfayı yenileyin."); }
  };
  const setSource = (s: "official" | "staff") => { if (refSrc === s) return; setRefSrc(s); setReferrer(null); setRefQ(""); setRefRes([]); fetchRefs(5, "", s); };
  const onAvatar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    if (f.size > 2 * 1024 * 1024) { toast.error("Profil fotoğrafı en fazla 2 MB olabilir."); return; }
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { toast.error("Profil fotoğrafı JPG, PNG veya WebP olmalıdır."); return; }
    setAvatarFile(f); setRemoveAvatar(false);
    const r = new FileReader(); r.onload = (ev) => setAvatarPreview(String(ev.target?.result)); r.readAsDataURL(f);
  };

  const applyErrors = (j: { errors?: Record<string, string[]>; message?: string }, status: number) => {
    const e: Record<string, string> = {};
    Object.entries(j.errors ?? {}).forEach(([k, v]) => { e[k] = Array.isArray(v) ? v[0] : String(v); });
    if (!Object.keys(e).length) e._general = j.message || "Kaydedilemedi.";
    setErrors(e);
    if (status === 422) toast.error("Lütfen işaretli alanları düzeltin."); else toast.error(j.message || "Kaydedilemedi.");
    // ilk işaretli alana odaklan
    setTimeout(() => root.current?.querySelector<HTMLElement>(".is-invalid input, input.is-invalid, .is-invalid")?.focus?.(), 50);
  };

  const submit = async (confirmed = false) => {
    if (mode === "edit" && emailChanged && !confirmed) {
      setAsk({ from: initialPrimary || "-", to: ((filled.find((e) => e.is_primary) || filled[0] || { email: "" }).email || "").trim() || "-" }); return;
    }
    setErrors({});
    if (!isUser && mode === "edit" && companies.length === 0) { applyErrors({ errors: { company_id: ["En az bir firma seçilmelidir."] } }, 422); return; }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("name", name.trim()); fd.append("phone", phone || ""); fd.append("is_active", active ? "1" : "0");
      if (isUser) {
        fd.append("is_staff", "1");
        depts.forEach((d, i) => fd.append(`department_ids[${i}]`, String(d.id)));
        if (depts.length === 0) fd.append("department_ids_bos", "1");
        if (staff.hassasGorebilir !== false) {
          if (ek.tc_number) fd.append("data_json[tc_number]", ek.tc_number);
          if (ek.diploma_number) fd.append("data_json[diploma_number]", ek.diploma_number);
          if (ek.diploma_date) fd.append("data_json[diploma_date]", ek.diploma_date);
        }
        fd.append("data_json[occupation]", ek.occupation || "");
        if (ek.ministry_registration_number) { fd.append("data_json[ministry_registration_number]", ek.ministry_registration_number); fd.append("registration_number", ek.ministry_registration_number); }
        if (ek.hire_date) fd.append("hire_date", ek.hire_date);
        fd.append("role_id", roleId || "");
        if (mode === "edit" && staff.isSelf && emailChanged) fd.append("current_password", curPass);
      } else {
        fd.append("is_staff", "0"); fd.append("referred_by_user_id", referrer ? String(referrer.id) : "");
        const ana = companies.find((c) => String(c.id) === String(user?.company_id)) || companies[0];
        if (ana) fd.append("company_id", String(ana.id));
        companies.forEach((c) => fd.append("company_ids[]", String(c.id)));
      }
      if (mode === "create") fd.append("send_welcome_email", welcome ? "1" : "0");
      if (pass) { fd.append("password", pass); fd.append("password_confirmation", pass2); }
      filled.forEach((e, i) => { if (e.id) fd.append(`emails[${i}][id]`, String(e.id)); fd.append(`emails[${i}][email]`, e.email.trim()); fd.append(`emails[${i}][type]`, e.type || "primary"); fd.append(`emails[${i}][is_primary]`, e.is_primary ? "1" : "0"); });
      if (avatarFile) fd.append("avatar", avatarFile);
      if (removeAvatar) fd.append("remove_avatar", "1");
      const j = await (isUser ? staff.submit : submitCompanyUserForm)(mode === "edit" ? user!.id : null, fd);
      if (!j.success) { applyErrors(j, j.status ?? 422); return; }
      sessionStorage.setItem(mode === "edit" ? "user_updated_success" : "user_created_success", j.message || (mode === "edit" ? "Güncellendi." : "Oluşturuldu."));
      router.push(cancelUrl);
    } catch (e) { toast.error(e instanceof TypeError ? "Sunucuya ulaşılamadı; bağlantınızı kontrol edip yeniden deneyin." : "Sunucu hatası: " + ((e as Error)?.message || "bilinmiyor")); }
    finally { setSaving(false); }
  };

  const errCount = Object.keys(errors).length;
  const anaFirma = companies.find((c) => String(c.id) === String(user?.company_id)) || companies[0];

  return (
    <div ref={root} data-form-hata="kendi" className="space-y-4">
      <div className={sec}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-h2 font-semibold text-text-primary flex items-center">
              <i aria-hidden="true" className="material-icons mr-2 text-[36px] leading-none text-brand-600 dark:text-brand-400">{mode === "edit" ? "edit" : "person_add"}</i>
              {isUser ? (mode === "edit" ? "Personel Düzenle" : "Yeni Personel") : mode === "edit" ? "Firma Yetkilisi Düzenle" : "Yeni Firma Yetkilisi"}
            </h1>
            <p className="text-crm text-text-muted mt-1">{mode === "edit" ? "Mevcut bilgileri düzenleyin. Şifre alanı opsiyonel — boş bırakırsanız değişmez." : "Zorunlu alanları doldurun ve kaydedin."}</p>
          </div>
          <Link href={cancelUrl} className="inline-flex items-center px-3 py-2 bg-surface-100 hover:bg-surface-200 text-text-secondary rounded text-crm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
            <span className="material-icons text-base mr-1.5" aria-hidden="true">arrow_back</span> Vazgeç
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-4">
          <section className={sec}>
            <h2 className={`${h2} mb-4`}><Ic n="badge" /> Temel Bilgiler</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="md:col-span-2">
                <label htmlFor="uf-name" className={lbl}>Ad Soyad<Req /></label>
                <input id="uf-name" autoComplete="off" type="text" required maxLength={120} data-field="name" value={name} onChange={(e) => setName(e.target.value)} className={cls(inp, "name")} placeholder="ör. Ahmet Yılmaz" />
                {msg("name")}
              </div>
              <div>
                <label htmlFor="uf-phone" className={lbl}>Telefon</label>
                <input id="uf-phone" autoComplete="off" inputMode="tel" type="tel" maxLength={20} data-field="phone" value={phone} onChange={(e) => setPhone(bicimle(e.target.value))} className={cls(inp, "phone")} placeholder="0555 123 00 02" />
                {msg("phone")}
              </div>
              {isUser ? (
                <div className="flex items-center gap-3 md:pt-6">
                  <label className="inline-flex items-center cursor-pointer">
                    <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} disabled={staff.isSelf && mode === "edit"} data-field="is_active" className="sr-only peer" aria-label="Aktif" />
                    <div className="relative w-11 h-6 bg-gray-300 dark:bg-gray-600 peer-checked:bg-green-500 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-600 peer-focus-visible:ring-offset-2 rounded-full transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-5" />
                    <span className="ml-3 text-crm text-text-secondary">{active ? "Aktif" : "Pasif"}</span>
                  </label>
                  {mode === "create" && (
                    <label className="inline-flex items-center gap-2 text-caption text-text-muted cursor-pointer">
                      <input type="checkbox" checked={welcome} onChange={(e) => setWelcome(e.target.checked)} className="rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600" /> Hoş geldin e-postası gönder
                    </label>
                  )}
                  {msg("is_active")}
                </div>
              ) : (
              <div className="md:col-span-2 rounded border border-surface-200 bg-surface-50 p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span id="uf-panel-label" className="text-crm font-medium text-text-primary">Panel erişimi</span>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${active ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" : "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"}`}>
                      <span className="material-icons text-[14px]" aria-hidden="true">{active ? "lock_open" : "lock"}</span><span>{active ? "Açık" : "Kapalı"}</span>
                    </span>
                  </div>
                  <button type="button" role="switch" id="uf-panel-switch" data-field="is_active" aria-labelledby="uf-panel-label" aria-describedby="uf-panel-help" aria-checked={active} onClick={() => setActive(!active)}
                    className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 ${active ? "bg-green-500" : "bg-gray-300 dark:bg-gray-600"}`}>
                    <span className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform dark:bg-white ${active ? "translate-x-5" : "translate-x-0.5"}`} />
                  </button>
                </div>
                <p id="uf-panel-help" className="mt-2 text-caption text-text-muted">Kapatırsanız bu kişi firma paneline giremez; rapor/teklif e-postalarını yine alır.</p>
                {mode === "create" && active && (
                  <label className="mt-2 inline-flex items-center gap-2 text-caption text-text-muted cursor-pointer">
                    <input type="checkbox" checked={welcome} onChange={(e) => setWelcome(e.target.checked)} className="rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600" /> Hoş geldin e-postası gönder
                  </label>
                )}
              </div>
              )}
            </div>
          </section>

          <section className={sec}>
            <div className="flex items-center justify-between mb-3">
              <h2 className={h2}><Ic n="alternate_email" /> E-posta Adresleri <span className="text-danger-700 text-base dark:text-red-400" aria-hidden="true">*</span><span className="sr-only"> (zorunlu)</span></h2>
              <button type="button" onClick={() => setEmails([...emails, { _id: rid(), id: null, email: "", type: "work", is_primary: false }])} className="text-caption text-brand-600 dark:text-brand-400 hover:underline inline-flex items-center gap-1 py-2 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
                <span className="material-icons text-[16px]" aria-hidden="true">add</span>E-posta Ekle
              </button>
            </div>
            <p className="text-caption text-text-muted mb-3">Birden fazla e-posta ekleyebilir, ana iletişim adresini seçebilirsiniz.</p>
            <div className="space-y-2" data-field="emails">
              {emails.map((em) => {
                const k = emailKey(em);
                return (
                  <div key={em._id}>
                    <div className={`flex flex-col sm:flex-row gap-2 items-stretch sm:items-center p-2 border border-surface-200 rounded${em.is_primary ? " bg-brand-50 dark:bg-brand-900/30 border-brand-500/30" : ""}`}>
                      <label className="inline-flex items-center gap-1 text-caption cursor-pointer shrink-0">
                        <input type="radio" name="primary_email" checked={em.is_primary} onChange={() => setEmails(emails.map((e) => ({ ...e, is_primary: e._id === em._id })))} className="text-brand-600 dark:text-brand-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600" />
                        <span className="text-text-secondary">Ana</span>
                      </label>
                      <input aria-label="E-posta adresi" autoComplete="off" autoCapitalize="none" spellCheck={false} type="email" required maxLength={120} data-field={k} value={em.email}
                        onChange={(e) => setEmails(emails.map((x) => (x._id === em._id ? { ...x, email: e.target.value } : x)))} className={cls("w-full sm:w-auto sm:flex-1 min-w-0 h-10 px-3 text-crm bg-surface-0 text-text-primary border border-surface-200 rounded focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600", k)} placeholder="ornek@firma.com" />
                      <select aria-label="E-posta türü" value={em.type} onChange={(e) => setEmails(emails.map((x) => (x._id === em._id ? { ...x, type: e.target.value } : x)))} className="w-full sm:w-auto h-10 px-3 text-caption bg-surface-0 text-text-primary border border-surface-200 rounded focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600 shrink-0">
                        <option value="primary">Ana</option><option value="work">İş</option><option value="personal">Kişisel</option><option value="billing">Faturalama</option>
                      </select>
                      <button type="button" aria-label="E-posta satırını kaldır" disabled={emails.length === 1} onClick={() => {
                        if (emails.length === 1) return;
                        const next = emails.filter((e) => e._id !== em._id);
                        if (em.is_primary && next[0]) next[0] = { ...next[0], is_primary: true };
                        setEmails(next);
                      }} className="text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 rounded p-1 disabled:opacity-40 shrink-0 self-end sm:self-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
                        <span className="material-icons text-[18px]" aria-hidden="true">close</span>
                      </button>
                    </div>
                    {msg(k)}
                  </div>
                );
              })}
              {msg("emails")}
            </div>
            {isUser && mode === "edit" && staff.isSelf && emailChanged && (
              <div className="mt-3">
                <label htmlFor="uf-current-password" className={lbl}>Mevcut parolanız<Req /></label>
                <input id="uf-current-password" type="password" autoComplete="current-password" data-field="current_password" value={curPass} onChange={(e) => setCurPass(e.target.value)} className={cls(inp, "current_password")} />
                {msg("current_password")}
                <p className="text-caption text-text-muted mt-1">Kendi e-posta adresinizi değiştirmek için mevcut parolanızı girin.</p>
              </div>
            )}
          </section>

          {isUser ? (<>
          <section className={sec}>
            <h2 className={`${h2} mb-3`}><Ic n="work" /> Rol &amp; Birimler</h2>
            <div className="grid grid-cols-1 gap-3">
              <div>
                <label htmlFor="uf-role" className={lbl}>Rol</label>
                <select id="uf-role" value={roleId} onChange={(e) => setRoleId(e.target.value)} data-field="role_id" className={cls(inp, "role_id")}>
                  <option value="">— Seçiniz —</option>
                  {staff.roles.map((r) => <option key={r.id} value={String(r.id)}>{r.name}</option>)}
                </select>
                {msg("role_id")}
              </div>
              <div>
                <span id="uf-departments-label" className={lbl}>Departman</span>
                <TagMultiSelect value={depts} onChange={setDepts} fetcher={(q, n) => staff.departments(q, n)} placeholder="Departman ara veya seç..." labelledBy="uf-departments-label" dataField="department_ids" invalid={!!err("department_ids")} />
                {msg("department_ids")}
                <p className="text-caption text-text-muted mt-1">Aramak için yazın. Birden fazla departman seçebilirsiniz.</p>
              </div>
            </div>
          </section>
          </>) : (<>
          <section className={sec}>
            <h2 className={`${h2} mb-3`}><Ic n="business" /> Firma</h2>
            <div>
              <span id="uf-companies-label" className={lbl}>Bağlı Olduğu Firmalar<Req /></span>
              <TagMultiSelect value={companies} onChange={setCompanies} fetcher={(q, n) => companySearch(q, n)} placeholder="Firma ara veya seç..." subField="phone" labelledBy="uf-companies-label" dataField="company_id" invalid={!!err("company_id")} />
              {msg("company_id")}
              <p className="text-caption text-text-muted mt-1">
                Aramak için yazın. Birden fazla firma seçebilirsiniz.{" "}
                {companies.length > 1 && <span>Ana firma: <strong>{anaFirma?.name}</strong></span>}
              </p>
            </div>
          </section>

          <section className={sec}>
            <h2 className={`${h2} mb-3`}><Ic n="handshake" /> Referans</h2>
            <label htmlFor="uf-referrer" className={lbl}>Bu Kişiyi Kim Getirdi?</label>
            <div className="inline-flex rounded border border-surface-200 overflow-hidden mb-2">
              <button type="button" onClick={() => setSource("official")} aria-pressed={refSrc === "official"} className={`px-3 h-9 text-caption font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600 ${refSrc === "official" ? "bg-brand-600 text-white" : "bg-surface-0 text-text-secondary hover:bg-surface-100"}`}>Firma Yetkilisi</button>
              <button type="button" onClick={() => setSource("staff")} aria-pressed={refSrc === "staff"} className={`px-3 h-9 text-caption font-medium border-l border-surface-200 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600 ${refSrc === "staff" ? "bg-brand-600 text-white" : "bg-surface-0 text-text-secondary hover:bg-surface-100"}`}>Personel</button>
            </div>
            <div className="relative">
              <input id="uf-referrer" autoComplete="off" type="text" data-field="referred_by_user_id" value={refQ}
                onChange={(e) => { const v = e.target.value; setRefQ(v); clearTimeout(refTimer.current); refTimer.current = setTimeout(() => fetchRefs(20, v), 300); }}
                onFocus={() => { setRefQ(""); fetchRefs(5, ""); }}
                placeholder={referrer ? referrer.name : refSrc === "staff" ? "Personel ara…" : "Firma yetkilisi ara…"} className={cls(inp, "referred_by_user_id")} />
              {referrer && (
                <button type="button" aria-label="Referans seçimini kaldır" onClick={() => { setReferrer(null); setRefQ(""); setRefRes([]); }} className="absolute right-0 top-0 w-10 h-10 inline-flex items-center justify-center text-text-muted hover:text-danger-700 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
                  <span className="material-icons text-[18px]" aria-hidden="true">close</span>
                </button>
              )}
            </div>
            {msg("referred_by_user_id")}
            {referrer && (
              <div className="mt-1 inline-flex items-center gap-2 px-2 py-1 bg-brand-50 dark:bg-brand-900/30 rounded text-caption text-brand-700 dark:text-brand-200">
                <span className="material-icons text-[14px]" aria-hidden="true">{referrer.is_staff ? "badge" : "person"}</span>
                <span>{referrer.name}</span><span className="text-text-muted">{referrer.is_staff ? "· Personel" : "· Firma Yetkilisi"}</span>
              </div>
            )}
            {refRes.length > 0 && (
              <div className="mt-1 max-h-48 overflow-y-auto border border-surface-200 rounded bg-surface-0 shadow">
                {refRes.map((u) => (
                  <button key={u.id} type="button" onClick={() => { setReferrer(u); setRefQ(""); setRefRes([]); }} className="w-full text-left px-3 py-1.5 text-crm text-text-primary hover:bg-surface-100 flex items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600">
                    <span className="material-icons text-[14px] text-brand-600 dark:text-brand-400">{u.is_staff ? "badge" : "person"}</span>
                    <span>{u.name}</span>{u.company_name && <span className="text-text-muted text-caption">{"· " + u.company_name}</span>}
                  </button>
                ))}
              </div>
            )}
            <p className="text-caption text-text-muted mt-2">İsteğe bağlı. Raporlamada &quot;kimi kim getirdi&quot; bu alandan çıkar.</p>
          </section>
          </>)}

          <section className={sec}>
            <h2 className={`${h2} mb-3`}><Ic n="lock" /> Şifre {mode !== "edit" && <Req />}</h2>
            {mode === "edit" && <p className="text-caption text-warning-700 mb-3 p-2 bg-warning-50 rounded inline-flex items-center gap-1"><span className="material-icons text-[14px]" aria-hidden="true">info</span> Şifreyi değiştirmek istiyorsanız doldurun; boş bırakırsanız mevcut şifre korunur.</p>}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="uf-password" className="block text-caption font-medium text-text-secondary">Şifre {mode !== "edit" && <Req />}</label>
                  {mode !== "edit" && <button type="button" onClick={() => { generatePin(); setShowPass(true); }} title="Yeni rastgele şifre üret" className="inline-flex items-center gap-1 text-caption font-medium text-brand-600 dark:text-brand-400 hover:text-brand-700 py-1.5 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
                    <span className="material-icons text-[14px]" aria-hidden="true">autorenew</span> Yeniden Üret
                  </button>}
                </div>
                <div className="relative">
                  <input id="uf-password" type={showPass ? "text" : "password"} value={pass} onChange={(e) => setPass(e.target.value)} minLength={8} autoComplete="new-password" data-field="password" className={cls(`${inp} pr-10`, "password")} placeholder="En az 8 karakter" />
                  <button type="button" aria-label={showPass ? "Şifreyi gizle" : "Şifreyi göster"} onClick={() => setShowPass(!showPass)} className="absolute right-0 top-0 w-10 h-10 inline-flex items-center justify-center text-text-muted hover:text-text-secondary rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
                    <span className="material-icons text-[18px]" aria-hidden="true">{showPass ? "visibility_off" : "visibility"}</span>
                  </button>
                </div>
                {msg("password")}
                {pass && (
                  <div className="mt-1">
                    <div className="flex gap-1 h-1">{[1, 2, 3, 4].map((n) => <div key={n} className={`flex-1 rounded ${strength >= n ? sColor : "bg-surface-200"}`} />)}</div>
                    <p className={`text-caption mt-1 ${sText}`} aria-live="polite">{sLabel}</p>
                  </div>
                )}
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="uf-password-confirm" className="block text-caption font-medium text-text-secondary">Şifre Tekrar {mode !== "edit" && <Req />}</label>
                  {mode !== "edit" && <span className="invisible text-caption py-1.5" aria-hidden="true">.</span>}
                </div>
                <input id="uf-password-confirm" type={showPass ? "text" : "password"} value={pass2} onChange={(e) => setPass2(e.target.value)} minLength={8} autoComplete="new-password" data-field="password_confirmation"
                  aria-invalid={pass2 && pass !== pass2 ? true : false} className={cls(`${inp}${pass2 && pass !== pass2 ? " border-danger-500" : ""}`, "password_confirmation")} />
                {pass2 && pass !== pass2 && <p role="alert" className="text-caption text-danger-700 mt-1">Şifreler eşleşmiyor</p>}
                {msg("password_confirmation")}
              </div>
            </div>
          </section>
          {isUser && (
          <section className={sec}>
            <h2 className={`${h2} mb-3`}><Ic n="description" /> Ek Bilgiler <span className="text-caption font-normal text-text-muted">(opsiyonel)</span></h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {staff.hassasGorebilir && (
                <div>
                  <label htmlFor="uf-tc" className={lbl}>TC Kimlik No</label>
                  <input id="uf-tc" inputMode="numeric" type="text" maxLength={11} data-field="data_json.tc_number" value={ek.tc_number} onChange={(e) => setE("tc_number", e.target.value)} className={cls(inp, "data_json.tc_number")} />
                  {msg("data_json.tc_number")}
                </div>
              )}
              <div>
                <label htmlFor="uf-occupation" className={lbl}>Meslek / Unvan</label>
                <input id="uf-occupation" autoComplete="off" type="text" maxLength={150} data-field="data_json.occupation" placeholder="Örn: Makine Mühendisi" value={ek.occupation} onChange={(e) => setE("occupation", e.target.value)} className={cls(inp, "data_json.occupation")} />
                {msg("data_json.occupation")}
              </div>
              <div>
                <label htmlFor="uf-ministry" className={lbl}>Bakanlık Kayıt No</label>
                <input id="uf-ministry" autoComplete="off" type="text" maxLength={100} data-field="registration_number" value={ek.ministry_registration_number} onChange={(e) => setE("ministry_registration_number", e.target.value)} className={cls(inp, "registration_number")} />
                {msg("registration_number")}
              </div>
              {staff.hassasGorebilir && (<>
                <div>
                  <label htmlFor="uf-diploma-no" className={lbl}>Diploma No</label>
                  <input id="uf-diploma-no" autoComplete="off" type="text" maxLength={100} data-field="data_json.diploma_number" value={ek.diploma_number} onChange={(e) => setE("diploma_number", e.target.value)} className={cls(inp, "data_json.diploma_number")} />
                  {msg("data_json.diploma_number")}
                </div>
                <div>
                  <label htmlFor="uf-diploma-date" className={lbl}>Diploma Tarihi</label>
                  <DateInput id="uf-diploma-date" ariaLabel="Diploma Tarihi" value={ek.diploma_date} onChange={(v) => setE("diploma_date", v)} className={cls(inp, "data_json.diploma_date")} />
                  {msg("data_json.diploma_date")}
                </div>
              </>)}
              <div>
                <label htmlFor="uf-hire-date" className={lbl}>İşe Giriş Tarihi</label>
                <DateInput id="uf-hire-date" ariaLabel="İşe Giriş Tarihi" max={today()} value={ek.hire_date} onChange={(v) => setE("hire_date", v)} className={cls(inp, "hire_date")} />
                {msg("hire_date")}
              </div>
            </div>
            <p className="text-caption text-text-muted mt-2 flex items-center gap-1">
              <span className="material-icons text-[14px]" aria-hidden="true">info</span>
              Meslek, Bakanlık Kayıt No ve Diploma bilgileri rapor PDF&apos;inde müfettiş/onaylayan imza bloğunda görünür.
            </p>
          </section>
          )}
        </div>

        <div className="space-y-4 lg:sticky lg:top-4 self-start">
          <section className={sec}>
            <h2 className={`${h2} mb-3`}><Ic n="face" /> Profil Fotoğrafı</h2>
            <div className="flex flex-col items-center gap-3">
              <div className="relative" data-field-wrapper="">
                <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-surface-200 flex items-center justify-center bg-gradient-to-br from-brand-500 to-brand-700 shadow-lg">
                  {avatarPreview ? <img src={avatarPreview} alt="" className="w-full h-full object-cover" /> : <span className="text-white text-4xl font-bold">{initials}</span>}
                </div>
                <label className="absolute bottom-0 right-0 bg-brand-600 hover:bg-brand-700 text-white rounded-full w-8 h-8 flex items-center justify-center cursor-pointer shadow-lg focus-within:ring-2 focus-within:ring-brand-600 focus-within:ring-offset-2">
                  <input type="file" aria-label="Profil fotoğrafı seç" accept="image/jpeg,image/png,image/webp" onChange={onAvatar} className="sr-only" data-field="avatar" />
                  <span className="material-icons text-[18px]" aria-hidden="true">photo_camera</span>
                </label>
              </div>
              {avatarPreview && <button type="button" onClick={() => { setAvatarFile(null); setAvatarPreview(null); setRemoveAvatar(true); }} className="text-caption text-danger-700 hover:underline rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">Fotoğrafı kaldır</button>}
              {msg("avatar")}
              <p className="text-caption text-text-muted text-center">JPG, PNG, WebP — maks. 2 MB</p>
            </div>
          </section>
          <section className={sec}>
            <h2 className={`${h2} mb-3`}><Ic n="summarize" /> Özet</h2>
            <dl className="space-y-2 text-crm">
              <div className="flex justify-between gap-2"><dt className="text-text-muted">Ad Soyad</dt><dd className="text-text-primary font-medium text-right truncate">{name || "—"}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-text-muted">Ana E-posta</dt><dd className="text-text-primary text-right truncate text-caption">{primaryEmail() || "—"}</dd></div>
              {isUser ? (<>
                <div className="flex justify-between gap-2"><dt className="text-text-muted">Rol</dt><dd className="text-text-primary text-right text-caption min-w-0 truncate">{staff.roles.find((r) => String(r.id) === roleId)?.name || "—"}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-text-muted">Departman</dt><dd className="text-text-primary text-right">{depts.length + " adet"}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-text-muted">Durum</dt><dd className="text-right"><span className={`inline-flex px-2 py-0.5 rounded-full text-caption font-medium ${active ? "bg-success-50 text-success-700" : "bg-surface-100 text-text-muted"}`}>{active ? "Aktif" : "Pasif"}</span></dd></div>
              </>) : (<>
              <div className="flex justify-between gap-2"><dt className="text-text-muted">Firma</dt><dd className="text-text-primary text-right text-caption truncate">{companies.map((c) => c.name).join(", ") || "—"}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-text-muted">Panel erişimi</dt><dd className="text-right"><span className={`inline-flex px-2 py-0.5 rounded-full text-caption font-medium ${active ? "bg-success-50 text-success-700" : "bg-surface-100 text-text-muted"}`}>{active ? "Açık" : "Kapalı"}</span></dd></div>
              </>)}
            </dl>
          </section>
        </div>
      </div>

      {errCount > 0 && (
        <div role="alert" className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded p-4">
          <div className="flex items-start gap-3">
            <span className="material-icons text-red-600 dark:text-red-400 text-[22px] shrink-0" aria-hidden="true">error_outline</span>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-semibold text-red-800 dark:text-red-300">Form gönderilemedi</h3>
              <ul className="mt-2 text-sm text-red-700 dark:text-red-200 list-disc list-inside space-y-0.5">
                {Object.entries(errors).map(([f, m]) => <li key={f}><span className="font-medium">{fieldLabel(f) + ": "}</span><span>{m}</span></li>)}
              </ul>
            </div>
          </div>
        </div>
      )}

      <div className="sticky bottom-4 bg-surface-0/95 backdrop-blur border border-surface-200 rounded shadow-lg px-4 py-3 flex items-center justify-between gap-3 dz-adm-z-30">
        <div className="text-caption text-text-muted">
          {errCount > 0 && <span className="text-danger-700 inline-flex items-center gap-1"><span className="material-icons text-[14px]">error</span><span>{`${errCount} alan kontrol edilmeli`}</span></span>}
        </div>
        <div className="flex gap-2">
          <Link href={cancelUrl} className="px-4 py-2 border border-surface-200 rounded text-crm text-text-secondary hover:bg-surface-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">İptal</Link>
          <button type="button" onClick={() => submit()} disabled={saving} className="px-5 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white rounded text-crm font-medium inline-flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2">
            <span className={`material-icons text-[18px]${saving ? " animate-spin" : ""}`} aria-hidden="true">{saving ? "autorenew" : mode === "edit" ? "save" : "person_add"}</span>
            <span>{saving ? "Kaydediliyor…" : mode === "edit" ? "Değişiklikleri Kaydet" : isUser ? "Personeli Oluştur" : "Firma Yetkilisini Oluştur"}</span>
          </button>
        </div>
      </div>
      <AlertDialog open={!!ask} tone="warning" title="E-posta adresi değişiyor" text={ask ? `${ask.from} → ${ask.to}. Bu değişikliği siz mi yaptınız? Değilse Vazgeç deyip e-postayı düzeltin.` : ""} ok="Evet, kaydet" cancel="Vazgeç"
        onOk={() => { setAsk(null); submit(true); }} onCancel={() => setAsk(null)} />
    </div>
  );
}
