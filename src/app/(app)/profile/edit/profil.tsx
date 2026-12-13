"use client";
import { hataGoster, hataTemizle } from "@/lib/istemci/form-hata";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { bicimle } from "@/lib/telefon";

/* Orijinal /profile/edit → profileEdit() (Alpine) ile aynı DOM, sınıf, metin ve davranış. */
export type ProfilVeri = { ad: string; eposta: string; telefon: string; unvan: string; rol: string | null; tur: string; bolumler: string[]; sonGiris: string; ikiAdim: boolean; ikiAdimKapatabilir: boolean; imza: boolean };
type Sekme = "profile" | "password" | "security";
const BOS6 = ["", "", "", "", "", ""];

/* Orijinal duzlemFormHata (form-errors.js) ile aynı işaretleme:
   alan → .is-invalid + data-dz-hata + aria-invalid + aria-describedby; mesaj → p#dz-err-N.dz-field-error.
   Mesaj, alan .relative kutu ya da çoklu-giriş satırı içindeyse o kutudan sonra, değilse alandan sonra eklenir. */
const Spin = () => <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24"> <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle> <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path> </svg>;
const KALEM = "m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10";
const HsIkon = ({ d, cls }: { d: string; cls: string }) => <svg className={"h-4 w-4 shrink-0" + cls} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"> <path d={d}></path></svg>;
const GOZ = "absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 dark:text-gray-400";
const KAYDET = "inline-flex items-center gap-1.5 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 transition-colors text-sm";

export function ProfilDuzenle({ v }: { v: ProfilVeri }) {
  const [loading, setLoading] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [twoFactorLoading, setTwoFactorLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<Sekme>("profile");
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(v.ikiAdim);
  const [disable2faOpen, setDisable2faOpen] = useState(false);
  const [disable2fa, setDisable2fa] = useState({ current_password: "", code: "" });
  const [twoFactorSecret, setTwoFactorSecret] = useState<string | null>(null);
  const [twoFactorQrSvg, setTwoFactorQrSvg] = useState<string | null>(null);
  const [twoFactorOtpAuthUrl, setTwoFactorOtpAuthUrl] = useState<string | null>(null);
  const [otpDigits, setOtpDigits] = useState<string[]>(BOS6);
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [form, setForm] = useState({ name: v.ad, email: v.eposta, phone: v.telefon, job_title: v.unvan });
  const [originalEmail, setOriginalEmail] = useState(v.eposta);
  const [profilePassword, setProfilePassword] = useState("");
  const [passwordForm, setPasswordForm] = useState({ current_password: "", new_password: "", new_password_confirmation: "", diger_oturumlari_kapat: true });
  const profilForm = useRef<HTMLFormElement>(null);
  const sifreForm = useRef<HTMLFormElement>(null);
  const otpAlani = useRef<HTMLDivElement>(null);
  const kapatForm = useRef<HTMLFormElement>(null);
  const twoFactorCode = otpDigits.join("");
  const emailChanged = (form.email || "").trim().toLowerCase() !== (originalEmail || "").trim().toLowerCase();
  const odakla = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus());
  const hemen = (id: string) => document.getElementById(id)?.focus();

  useEffect(() => { const h = window.location.hash.replace("#", ""); if (h === "password" || h === "security") queueMicrotask(() => setActiveTab(h)); }, []);
  const switchTab = (t: Sekme) => { setActiveTab(t); history.replaceState(null, "", t === "profile" ? window.location.pathname : "#" + t); };

  const initials = (() => { if (!form.name) return "?"; const n = form.name.trim().split(/\s+/); return n.length >= 2 ? (n[0][0] + n[n.length - 1][0]).toUpperCase() : form.name.substring(0, 2).toUpperCase(); })();
  const passwordStrength = useMemo(() => {
    const p = passwordForm.new_password || ""; if (!p) return { score: 0, label: "", color: "", textColor: "" };
    let score = 0; if (p.length >= 8) score++; if (p.length >= 12) score++; if (p.length >= 16) score++; if (/[A-Z]/.test(p) && /[a-z]/.test(p)) score++; if (/\d/.test(p)) score++; if (/[^A-Za-z0-9]/.test(p)) score++;
    const map = [{ label: "Kısa", color: "bg-red-400", textColor: "text-red-500 dark:text-red-400" }, { label: "Kısa", color: "bg-red-400", textColor: "text-red-500 dark:text-red-400" }, { label: "Zayıf", color: "bg-orange-500", textColor: "text-orange-600 dark:text-orange-400" }, { label: "Orta", color: "bg-yellow-500", textColor: "text-yellow-600 dark:text-yellow-400" }, { label: "İyi", color: "bg-blue-500", textColor: "text-blue-600 dark:text-blue-400" }, { label: "Güçlü", color: "bg-green-500", textColor: "text-green-600 dark:text-green-400" }, { label: "Çok güçlü", color: "bg-emerald-600", textColor: "text-emerald-700 dark:text-emerald-300" }];
    const s = Math.min(score, 6); return { score: s, ...map[s] };
  }, [passwordForm.new_password]);
  const passwordsMatch = !passwordForm.new_password || !passwordForm.new_password_confirmation ? null : passwordForm.new_password === passwordForm.new_password_confirmation;

  const istek = async (url: string, method: string, body?: unknown) => {
    const r = await fetch(url, { method, headers: { "Content-Type": "application/json", Accept: "application/json", "X-No-Loading": "1" }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { r, d: await r.json() };
  };

  const updateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (emailChanged && !profilePassword) { toast.error("E-posta adresinizi değiştirmek için mevcut parolanızı girmelisiniz."); return; }
    setLoading(true); hataTemizle(profilForm.current);
    try {
      const g: Record<string, string> = { ...form }; if (emailChanged) g.current_password = profilePassword;
      const { r, d } = await istek("/api/profile/update", "PUT", g);
      if (d.success) { toast.success(d.message || "Profil bilgileriniz güncellendi."); setOriginalEmail(form.email); setProfilePassword(""); }
      else if (r.status === 422 && d.errors && Object.keys(d.errors).length) { hataGoster(profilForm.current, d.errors); toast.error("Lütfen işaretli alanları düzeltin."); }
      else toast.error(d.message || "Bir hata oluştu");
    } catch (err) { console.error("Profile update error:", err); toast.error("Profil güncellenirken bir hata oluştu"); }
    finally { setLoading(false); }
  };

  const updatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordForm.new_password !== passwordForm.new_password_confirmation) { toast.error("Yeni şifreler eşleşmiyor"); return; }
    if (passwordForm.new_password.length < 8) { toast.error("Yeni şifre en az 8 karakter olmalıdır"); return; }
    setPasswordLoading(true); hataTemizle(sifreForm.current);
    try {
      const { r, d } = await istek("/api/profile/update-password", "PUT", passwordForm);
      if (d.success) { toast.success(d.message || "Şifreniz başarıyla güncellendi"); setPasswordForm({ current_password: "", new_password: "", new_password_confirmation: "", diger_oturumlari_kapat: true }); setShowCurrentPwd(false); setShowNewPwd(false); setShowConfirmPwd(false); }
      else if (r.status === 422) { if (d.errors) { hataGoster(sifreForm.current, d.errors); toast.error("Lütfen işaretli alanları düzeltin."); } else hataGoster(sifreForm.current, { current_password: [d.message || "Mevcut şifre yanlış"] }); }
      else toast.error(d.message || "Bir hata oluştu");
    } catch (err) { console.error("Password update error:", err); toast.error("Şifre güncellenirken bir hata oluştu"); }
    finally { setPasswordLoading(false); }
  };

  const setupTwoFactor = async () => {
    setTwoFactorLoading(true);
    try {
      const { d } = await istek("/api/profile/2fa/setup", "POST");
      if (d.success) {
        const url = d?.data?.otpauth_url || null; setTwoFactorOtpAuthUrl(url); setTwoFactorQrSvg(d?.data?.qr_svg || null);
        const m = url ? /[?&]secret=([^&]+)/i.exec(url) : null; setTwoFactorSecret(m ? decodeURIComponent(m[1]) : null);
        setOtpDigits(BOS6); toast.success(d.message || "2FA anahtarı oluşturuldu"); odakla("otp-0");
      } else toast.error(d.message || "2FA kurulumu başarısız oldu");
    } catch (err) { console.error("2FA setup error:", err); toast.error("2FA kurulumu sırasında bir hata oluştu"); }
    finally { setTwoFactorLoading(false); }
  };

  const verifyTwoFactor = async (rakamlar = otpDigits) => {
    if (!twoFactorOtpAuthUrl) { toast.error("Önce 2FA kurulumunu başlatın"); return; }
    const code = rakamlar.join("");
    if (!/^\d{6}$/.test(code)) { toast.error("Lütfen 6 haneli doğrulama kodu girin"); return; }
    setTwoFactorLoading(true);
    try {
      const { r, d } = await istek("/api/profile/2fa/verify", "POST", { code });
      if (d.success) { hataTemizle(otpAlani.current); setTwoFactorEnabled(true); setTwoFactorSecret(null); setTwoFactorQrSvg(null); setTwoFactorOtpAuthUrl(null); setOtpDigits(BOS6); toast.success(d.message || "İki adımlı doğrulama etkinleştirildi."); }
      else {
        toast.error(d.message || "Doğrulama başarısız. Kodu kontrol edip tekrar deneyin.");
        if (r.status === 422) { hataTemizle(otpAlani.current); hataGoster(otpAlani.current, d.errors || { code: [d.message || "Doğrulama kodu geçersiz."] }, false); }
        setOtpDigits(BOS6); odakla("otp-0");
      }
    } catch (err) { console.error("2FA verify error:", err); toast.error("Doğrulama sırasında bir hata oluştu"); }
    finally { setTwoFactorLoading(false); }
  };

  const resetDisable = () => { setDisable2fa({ current_password: "", code: "" }); hataTemizle(kapatForm.current); };
  const confirmDisableTwoFactor = () => { if (!v.ikiAdimKapatabilir) return; resetDisable(); setDisable2faOpen(true); odakla("disable-2fa-password"); };
  const closeDisableTwoFactor = () => { if (twoFactorLoading) return; resetDisable(); setDisable2faOpen(false); };
  const disableTwoFactor = async (e: React.FormEvent) => {
    e.preventDefault(); if (twoFactorLoading) return;
    const g = { current_password: disable2fa.current_password, code: String(disable2fa.code || "").replace(/\D/g, "") };
    hataTemizle(kapatForm.current);
    if (!g.current_password || !/^\d{6}$/.test(g.code)) {
      const h: Record<string, string[]> = {}; if (!g.current_password) h.current_password = ["Mevcut şifre zorunludur."]; if (!/^\d{6}$/.test(g.code)) h.code = ["Doğrulama kodu 6 haneli olmalıdır."];
      hataGoster(kapatForm.current, h); return;
    }
    setTwoFactorLoading(true);
    try {
      const { r, d } = await istek("/api/profile/2fa", "DELETE", g);
      if (d.success) { resetDisable(); setDisable2faOpen(false); setTwoFactorEnabled(false); setTwoFactorSecret(null); setTwoFactorQrSvg(null); setTwoFactorOtpAuthUrl(null); setOtpDigits(BOS6); toast.success(d.message || "İki adımlı doğrulama kapatıldı."); }
      else if (r.status === 422) {
        setDisable2fa({ current_password: "", code: "" });
        let h = d.errors as Record<string, string[]> | undefined;
        if (!h) { const m = String(d.message || "İşlem başarısız"), k = m.toLocaleLowerCase("tr"); h = k.includes("şifre") || k.includes("parola") ? { current_password: [m] } : k.includes("kod") ? { code: [m] } : { _form: [m] }; }
        hataGoster(kapatForm.current, h, false); odakla("disable-2fa-password");
      } else if (r.status === 429) { setDisable2fa({ current_password: "", code: "" }); toast.error("Çok fazla deneme yaptınız. Lütfen bir dakika bekleyip tekrar deneyin."); }
      else { resetDisable(); setDisable2faOpen(false); toast.error(d.message || "İşlem başarısız"); }
    } catch { console.error("2FA disable error"); resetDisable(); toast.error("İşlem sırasında bir hata oluştu"); }
    finally { setTwoFactorLoading(false); }
  };
  const copyTwoFactorSecret = async () => { if (!twoFactorSecret) return; try { await navigator.clipboard.writeText(twoFactorSecret); toast.success("Anahtar kopyalandı"); } catch { toast.error("Kopyalanamadı"); } };
  const cancelTwoFactor = () => { hataTemizle(otpAlani.current); setTwoFactorSecret(null); setTwoFactorQrSvg(null); setTwoFactorOtpAuthUrl(null); setOtpDigits(BOS6); };

  const otpInput = (i: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/\D/g, ""); const yeni = otpDigits.slice(); yeni[i] = val ? val[val.length - 1] : ""; setOtpDigits(yeni);
    if (yeni[i] && i < 5) hemen(`otp-${i + 1}`);
    if (yeni.join("").length === 6) queueMicrotask(() => verifyTwoFactor(yeni));
  };
  const otpKeydown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") { const yeni = otpDigits.slice(); if (!yeni[i] && i > 0) { yeni[i - 1] = ""; hemen(`otp-${i - 1}`); } else yeni[i] = ""; setOtpDigits(yeni); }
    else if (e.key === "ArrowLeft" && i > 0) hemen(`otp-${i - 1}`);
    else if (e.key === "ArrowRight" && i < 5) hemen(`otp-${i + 1}`);
  };
  const otpPaste = (e: React.ClipboardEvent) => {
    e.preventDefault(); const t = e.clipboardData.getData("text").replace(/\D/g, "").substring(0, 6); if (!t) return;
    const yeni = t.split("").concat(BOS6).slice(0, 6); setOtpDigits(yeni); hemen(`otp-${Math.min(t.length, 5)}`);
    if (yeni.join("").length === 6) queueMicrotask(() => verifyTwoFactor(yeni));
  };

  const sekmeBtn = (k: Sekme, ikon: string, baslik: React.ReactNode, alt: string, ek = "") => (
    <button type="button" onClick={() => switchTab(k)} aria-current={activeTab === k ? "true" : "false"} className={`flex items-start gap-3 p-3 border rounded-lg text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500${ek} ${activeTab === k ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20 ring-2 ring-blue-500/20" : "border-gray-200 dark:border-slate-500 bg-white dark:bg-gray-800 hover:border-gray-300 dark:hover:border-gray-600"}`}>
      <i aria-hidden="true" className={`material-icons text-[24px] ${activeTab === k ? "text-blue-600 dark:text-blue-400" : "text-gray-500 dark:text-gray-400"}`}>{ikon}</i>
      <div className="flex-1 min-w-0"> {baslik} <div className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">{alt}</div> </div>
    </button>
  );
  const sifreGoz = (acik: boolean, set: (b: boolean) => void, baslik?: boolean) => (
    <button type="button" onClick={() => set(!acik)} className={GOZ} title={baslik ? (acik ? "Gizle" : "Göster") : undefined} aria-label={acik ? "Şifreyi gizle" : "Şifreyi göster"}> <i aria-hidden="true" className="material-icons text-[18px]">{acik ? "visibility_off" : "visibility"}</i> </button>
  );
  const gizle = (b: boolean) => (b ? undefined : { display: "none" as const });

  return (
    <div className="dz-profil space-y-5">
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-5"> <div className="flex items-start gap-3"> <i aria-hidden="true" className="material-icons text-[36px] text-blue-600 dark:text-blue-400 leading-none">manage_accounts</i> <div> <h1 className="text-xl font-bold text-gray-900 dark:text-white">Profilim</h1> <p className="text-sm text-gray-600 dark:text-gray-400 mt-1"> Kişisel bilgilerinizi, şifrenizi ve güvenlik ayarlarınızı buradan yönetebilirsiniz. </p> </div> </div> </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {sekmeBtn("profile", "person", <div className={`text-sm font-semibold ${activeTab === "profile" ? "text-blue-700 dark:text-blue-300" : "text-gray-900 dark:text-white"}`}> Profil Bilgileri </div>, "Ad, e-posta, telefon")}
            {sekmeBtn("password", "lock", <div className={`text-sm font-semibold ${activeTab === "password" ? "text-blue-700 dark:text-blue-300" : "text-gray-900 dark:text-white"}`}> Şifre Değiştir </div>, "Yeni bir şifre belirleyin")}
            {sekmeBtn("security", "verified_user", <div className={`text-sm font-semibold flex items-center gap-1.5 ${activeTab === "security" ? "text-blue-700 dark:text-blue-300" : "text-gray-900 dark:text-white"}`}> Güvenlik <span className="inline-flex items-center justify-center w-2 h-2 rounded-full bg-green-500" title="İki adımlı doğrulama aktif" role="img" aria-label="İki adımlı doğrulama aktif" style={gizle(twoFactorEnabled)}></span> </div>, "İki adımlı doğrulama", " relative")}
          </div>

          {/* Profil Bilgileri */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-5" style={gizle(activeTab === "profile")}>
            <div className="flex items-start gap-2 mb-5 pb-4 border-b border-gray-100 dark:border-gray-600"> <i aria-hidden="true" className="material-icons text-[20px] text-blue-600 dark:text-blue-400">person_outline</i> <div> <h2 className="text-base font-semibold text-gray-900 dark:text-white">Profil Bilgileri</h2> <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">İletişim bilgileriniz; sistem yöneticisi ile aynı bilgi paylaşılır.</p> </div> </div>
            <form ref={profilForm} onSubmit={updateProfile} className="space-y-4">
              <fieldset className="border-0 p-0 m-0 min-w-0"> <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="dz-field"> <label htmlFor="name" className="dz-label dz-label--required">Ad Soyad</label> <input autoComplete="name" type="text" id="name" data-field="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required className="dz-input" /> </div>
                <div className="dz-field"> <label htmlFor="email" className="dz-label dz-label--required">E-posta</label> <input autoCapitalize="none" spellCheck={false} type="email" id="email" data-field="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required className="dz-input" /> </div>
                <div className="dz-field" style={gizle(emailChanged)}> <label htmlFor="profile_current_password" className="dz-label dz-label--required">Mevcut Parola</label> <input type="password" id="profile_current_password" data-field="current_password" value={profilePassword} onChange={(e) => setProfilePassword(e.target.value)} autoComplete="current-password" required={emailChanged} className="dz-input" placeholder="E-postayı değiştirmek için" /> <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">E-posta adresini değiştirmek için mevcut parolanızı girin.</p> </div>
                <div className="dz-field"> <label htmlFor="phone" className="dz-label">Telefon</label> <input autoComplete="tel" inputMode="tel" type="tel" id="phone" data-field="phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: bicimle(e.target.value) })} maxLength={20} placeholder="0555 123 00 02" className="dz-input" /> </div>
                <div className="dz-field"> <label htmlFor="job_title" className="dz-label">Ünvan</label> <input type="text" id="job_title" data-field="job_title" value={form.job_title} onChange={(e) => setForm({ ...form, job_title: e.target.value })} placeholder="Örn: Saha Mühendisi" className="dz-input" /> </div>
              </div> </fieldset>
              <div className="bg-gray-50 dark:bg-gray-700/40 rounded-lg p-3 border border-gray-100 dark:border-gray-600"> <p className="text-[11px] uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold mb-2 flex items-center gap-1"> <i aria-hidden="true" className="material-icons text-[14px]">lock</i> Yönetici tarafından atanan bilgiler </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm"> <div className="sm:col-span-2"> <p className="text-[11px] text-gray-500 dark:text-gray-400">Departmanlar</p> <div className="mt-1 flex flex-wrap gap-1">
                  {v.bolumler.length ? v.bolumler.map((b) => <span key={b} className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300"> {b} </span>).flatMap((x, i) => (i ? [" ", x] : [x])) : <span className="text-xs text-gray-500 dark:text-gray-400">—</span>}
                </div> </div> </div>
                <p className="text-xs text-gray-600 dark:text-gray-400 mt-2">Bu alanlar değiştirilemez — değişiklik için yöneticinizle iletişime geçin.</p> </div>
              <div className="flex justify-end pt-2"> <button type="submit" disabled={loading} className={KAYDET}> {loading ? <Spin /> : <i aria-hidden="true" className="material-icons text-[16px]">save</i>} <span>{loading ? "Kaydediliyor..." : "Değişiklikleri Kaydet"}</span> </button> </div>
            </form>
          </div>
          <div style={gizle(activeTab === "profile")}> <section aria-labelledby="ws-kart-baslik" className="bg-white dark:bg-gray-800 shadow rounded-lg p-4 sm:p-5"> <div className="flex flex-wrap items-center gap-4">
            <div className="h-11 w-11 shrink-0 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shadow-sm" aria-hidden="true"> <HsIkon d={KALEM} cls=" h-5 w-5" /> </div>
            <div className="min-w-0 flex-1"> <h2 id="ws-kart-baslik" className="text-base font-semibold text-gray-900 dark:text-white"> Islak imza <span className="text-xs font-normal text-gray-500 dark:text-gray-400">(isteğe bağlı)</span> </h2> <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
              {v.imza ? <span className="ws-rozet-yesil inline-flex items-center gap-1 px-2 py-1 rounded-full"> <HsIkon d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" cls=" h-3.5 w-3.5" /> İmza kayıtlı </span>
                : <span className="ws-rozet-gri inline-flex items-center gap-1 px-2 py-1 rounded-full"> <HsIkon d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z" cls=" h-3.5 w-3.5" /> İmza yok </span>}
            </div> </div>
            <a href="/profile/signature" className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg shadow-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-500 text-sm"> <HsIkon d={KALEM} cls="" /> {v.imza ? "İmzayı düzenle" : "İmza ekle"} </a>
          </div> </section> </div>

          {/* Şifre Değiştir */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-5" style={gizle(activeTab === "password")}>
            <div className="flex items-start gap-2 mb-5 pb-4 border-b border-gray-100 dark:border-gray-600"> <i aria-hidden="true" className="material-icons text-[20px] text-blue-600 dark:text-blue-400">lock</i> <div> <h2 className="text-base font-semibold text-gray-900 dark:text-white">Şifre Değiştir</h2> <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Güvenliğiniz için her 6 ayda bir şifrenizi yenilemenizi öneririz.</p> </div> </div>
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3 mb-5"> <p className="text-xs text-blue-800 dark:text-blue-300 flex items-start gap-2"> <i aria-hidden="true" className="material-icons text-[16px] mt-0.5">lightbulb</i> <span> <strong>Şifre kuralı:</strong> en az 8 karakter, en az bir harf ve bir rakam; çok yaygın şifreler kabul edilmez. Şifrenizi değiştirdiğinizde diğer cihazlardaki açık oturumlarınız kapanır. </span> </p> </div>
            <form ref={sifreForm} onSubmit={updatePassword} className="space-y-4">
              <div className="dz-field"> <label htmlFor="current_password" className="dz-label dz-label--required">Mevcut Şifre</label> <div className="relative"> <input type={showCurrentPwd ? "text" : "password"} id="current_password" data-field="current_password" value={passwordForm.current_password} onChange={(e) => setPasswordForm({ ...passwordForm, current_password: e.target.value })} required autoComplete="current-password" className="dz-input pr-10" /> {sifreGoz(showCurrentPwd, setShowCurrentPwd, true)} </div> </div>
              <div className="dz-field"> <label htmlFor="new_password" className="dz-label dz-label--required">Yeni Şifre</label> <div className="relative"> <input type={showNewPwd ? "text" : "password"} id="new_password" data-field="new_password" value={passwordForm.new_password} onChange={(e) => setPasswordForm({ ...passwordForm, new_password: e.target.value })} required minLength={8} autoComplete="new-password" className="dz-input pr-10" /> {sifreGoz(showNewPwd, setShowNewPwd)} </div>
                <div className="mt-2" style={gizle(passwordForm.new_password.length > 0)}> <div className="flex items-center gap-2"> <div className="flex-1 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden flex gap-0.5">
                  <template></template>{[1, 2, 3, 4, 5].map((i) => <div key={i} className={`flex-1 transition-colors ${i <= passwordStrength.score ? passwordStrength.color : "bg-transparent"}`}></div>)}
                </div> <span className={`text-xs font-medium ${passwordStrength.textColor}`} aria-live="polite">{passwordStrength.label}</span> </div> </div>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400" style={gizle(passwordForm.new_password.length === 0)}>En az 8 karakter olmalıdır.</p> </div>
              <div className="dz-field"> <label htmlFor="new_password_confirmation" className="dz-label dz-label--required">Yeni Şifre (Tekrar)</label> <div className="relative"> <input type={showConfirmPwd ? "text" : "password"} id="new_password_confirmation" data-field="new_password_confirmation" value={passwordForm.new_password_confirmation} onChange={(e) => setPasswordForm({ ...passwordForm, new_password_confirmation: e.target.value })} required autoComplete="new-password" className={`dz-input pr-10 ${passwordsMatch === false ? "border-red-400 dark:border-red-600" : passwordsMatch === true ? "border-green-400 dark:border-green-600" : ""}`} /> {sifreGoz(showConfirmPwd, setShowConfirmPwd)} </div>
                <p role="status" className="mt-1 text-xs text-red-600 dark:text-red-400 flex items-center gap-1" style={gizle(passwordsMatch === false)}> <i aria-hidden="true" className="material-icons text-[14px]">error_outline</i> Şifreler eşleşmiyor </p>
                <p role="status" className="mt-1 text-xs text-green-600 dark:text-green-400 flex items-center gap-1" style={gizle(passwordsMatch === true)}> <i aria-hidden="true" className="material-icons text-[14px]">check_circle</i> Şifreler eşleşiyor </p> </div>
              <div> <label htmlFor="diger_oturumlari_kapat" className="flex items-start gap-2 cursor-pointer"> <input type="checkbox" id="diger_oturumlari_kapat" checked={passwordForm.diger_oturumlari_kapat} onChange={(e) => setPasswordForm({ ...passwordForm, diger_oturumlari_kapat: e.target.checked })} className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700" /> <span className="text-sm text-gray-700 dark:text-gray-300">Diğer cihazlardaki oturumları kapat <span className="block text-xs text-gray-500 dark:text-gray-400">Bu cihazda açık kalırsınız. Hesabınızın başkasının eline geçtiğinden şüpheleniyorsanız işaretli bırakın.</span> </span> </label> </div>
              <div className="flex justify-end pt-2"> <button type="submit" disabled={passwordLoading || passwordsMatch === false || passwordForm.new_password.length < 8} className={KAYDET + " disabled:cursor-not-allowed"}> {passwordLoading ? <Spin /> : <i aria-hidden="true" className="material-icons text-[16px]">lock_reset</i>} <span>{passwordLoading ? "Güncelleniyor..." : "Şifreyi Güncelle"}</span> </button> </div>
            </form>
          </div>

          {/* Güvenlik */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-5" style={gizle(activeTab === "security")}>
            <div className="flex items-start gap-2 mb-5 pb-4 border-b border-gray-100 dark:border-gray-600"> <i aria-hidden="true" className="material-icons text-[20px] text-blue-600 dark:text-blue-400">verified_user</i> <div> <h2 className="text-base font-semibold text-gray-900 dark:text-white">İki Adımlı Doğrulama</h2> <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Hesabınız için ek bir güvenlik katmanı.</p> </div> </div>
            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4 mb-5"> <p className="text-xs font-semibold text-amber-900 dark:text-amber-200 mb-2 flex items-center gap-1"> <i aria-hidden="true" className="material-icons text-[16px]">info</i> Neden açmalıyım? </p> <ul className="text-xs text-amber-800 dark:text-amber-300 space-y-1 ml-5 list-disc"> <li>Birisi şifrenizi öğrense bile hesabınıza giremez.</li> <li>Her girişte telefonunuzdaki uygulamadan 6 haneli kod istenir.</li> <li>Banka ve e-devlet uygulamalarındaki gibi <strong>kodla giriş</strong>.</li> </ul> </div>
            <div className={`rounded-lg border overflow-hidden ${twoFactorEnabled ? "border-green-200 dark:border-green-800 bg-green-50/50 dark:bg-green-900/10" : "border-gray-200 dark:border-gray-600"}`}>
              <div className="flex items-center justify-between gap-3 px-4 py-3"> <div className="flex items-center gap-3"> <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${twoFactorEnabled ? "bg-green-100 dark:bg-green-900/40" : "bg-gray-100 dark:bg-gray-700"}`}> <i aria-hidden="true" className={`material-icons text-[22px] ${twoFactorEnabled ? "text-green-600 dark:text-green-400" : "text-gray-500 dark:text-gray-400"}`}>{twoFactorEnabled ? "shield" : "shield_outline"}</i> </div>
                <div> <p className="text-sm font-semibold text-gray-900 dark:text-white">{twoFactorEnabled ? "Açık — Hesabınız korumalı" : "Kapalı — Önerilen: Açın"}</p> <p className={`text-[11px] ${twoFactorEnabled ? "text-green-700 dark:text-green-400" : "text-gray-500 dark:text-gray-400"}`}>{twoFactorEnabled ? "Her girişte uygulamanızdan kod istenecek." : "Şu anda yalnızca şifrenizle giriyorsunuz."}</p> </div> </div> </div>
              <div className="px-4 py-4 border-t border-gray-100 dark:border-gray-600 space-y-3" style={gizle(!twoFactorEnabled && !twoFactorOtpAuthUrl)}>
                <p className="text-xs text-gray-600 dark:text-gray-400"> <strong>1. Adım:</strong> Telefonunuza bir doğrulama uygulaması kurun (zaten varsa atlayın): </p>
                <div className="flex flex-wrap gap-2 text-xs">
                  {([["https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2", "android", "Google Authenticator"], ["https://apps.apple.com/app/google-authenticator/id388497605", "phone_iphone", "Authenticator (iOS)"], ["https://www.microsoft.com/security/mobile-authenticator-app", "apps", "Microsoft Authenticator"]] as const).map(([h, ik, t]) => <a key={t} href={h} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 px-3 py-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 border border-gray-300 dark:border-slate-500 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300"> <i aria-hidden="true" className="material-icons text-[14px]">{ik}</i> {t} </a>).flatMap((x, i) => (i ? [" ", x] : [x]))}
                </div>
                <p className="text-xs text-gray-600 dark:text-gray-400 pt-2"> <strong>2. Adım:</strong> Aşağıdaki butona basın, QR kodunu uygulamayla tarayın. </p>
                <button type="button" onClick={setupTwoFactor} disabled={twoFactorLoading} className="inline-flex items-center gap-2 px-5 py-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors disabled:opacity-50"> {twoFactorLoading ? <Spin /> : <i aria-hidden="true" className="material-icons text-[18px]">qr_code_scanner</i>} <span>{twoFactorLoading ? "Hazırlanıyor..." : "Kuruluma Başla"}</span> </button>
              </div>
              <div className="px-4 py-5 border-t border-gray-100 dark:border-gray-600 space-y-5" style={gizle(!twoFactorEnabled && !!twoFactorOtpAuthUrl)}>
                <div className="flex items-center gap-2 text-xs"> <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300 rounded-full font-semibold"> <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] flex items-center justify-center">1</span> QR&apos;yi tarayın </div> <div className="flex-1 h-px bg-gray-200 dark:bg-gray-700"></div>
                  <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-semibold transition-colors ${twoFactorCode.length === 6 ? "bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300" : "bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400"}`}> <span className={`w-4 h-4 rounded-full text-[10px] flex items-center justify-center ${twoFactorCode.length === 6 ? "bg-blue-600 text-white" : "bg-gray-300 dark:bg-gray-600 text-gray-600 dark:text-gray-300"}`}>2</span> Kodu girin </div> </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div className="flex flex-col items-center"> <div className="bg-white p-3 rounded-xl border-2 border-blue-200 dark:border-blue-800 shadow-md dark:bg-gray-800">
                    <div role="img" aria-label="İki adımlı doğrulama QR kodu" className="[&_svg]:block [&_svg]:w-[160px] [&_svg]:h-[160px]" style={gizle(!!twoFactorQrSvg)} dangerouslySetInnerHTML={{ __html: twoFactorQrSvg ?? "" }}></div>
                    <div className="w-[160px] h-[160px] flex items-center justify-center text-gray-300" style={gizle(!twoFactorQrSvg)}> <i aria-hidden="true" className="material-icons text-[64px]">qr_code_2</i> </div> </div>
                    <p className="text-[11px] text-center text-gray-500 dark:text-gray-400 mt-2 max-w-[200px]">Uygulamayı açın → <strong>&quot;+&quot;</strong> → <strong>QR kodu tara</strong>.</p> </div>
                  <div style={gizle(!!twoFactorSecret)}> <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">QR taramazsanız manuel kod:</p> <div className="flex items-center gap-1 mb-2"> <code className="flex-1 px-2 py-1.5 bg-gray-100 dark:bg-gray-700 rounded text-xs text-gray-800 dark:text-gray-200 font-mono break-all tracking-wider">{twoFactorSecret}</code> <button type="button" onClick={copyTwoFactorSecret} title="Kopyala" aria-label="Anahtarı kopyala" className="p-1.5 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400"> <i aria-hidden="true" className="material-icons text-[16px]">content_copy</i> </button> </div> <p className="text-[10px] text-gray-500 dark:text-gray-400">Bu anahtarı kimseyle paylaşmayın.</p> </div>
                </div>
                <div id="otp-alani" ref={otpAlani} role="group" aria-label="6 haneli doğrulama kodu"> <p className="text-xs text-center text-gray-600 dark:text-gray-400 mb-3 font-medium"> Uygulamada görünen <strong>6 haneli kodu</strong> girin: </p>
                  <div className="flex items-center justify-center gap-1.5 sm:gap-2"> <template></template>
                    {otpDigits.map((d, i) => <input key={i} aria-label={"Doğrulama kodu " + (i + 1) + ". hane"} id={"otp-" + i} data-field={i === 0 ? "code" : undefined} type="tel" maxLength={1} pattern="[0-9]" inputMode="numeric" autoComplete={i === 0 ? "one-time-code" : "off"} value={d} onChange={(e) => otpInput(i, e)} onKeyDown={(e) => otpKeydown(i, e)} onPaste={otpPaste} disabled={twoFactorLoading}
                      className={`otp-box w-10 h-12 sm:w-12 sm:h-14 text-center text-xl sm:text-2xl font-bold border-2 rounded-lg shadow-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white disabled:opacity-40 transition-all ${d ? "border-blue-500 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-200" : "border-gray-300 dark:border-slate-500"}`} />)} </div>
                  <p className="text-xs text-center text-gray-600 dark:text-gray-400 mt-2">6 hane girilince otomatik doğrulanır</p> </div>
                <div className="flex items-center justify-center gap-2 pt-1"> <button type="button" onClick={() => verifyTwoFactor()} disabled={twoFactorLoading || twoFactorCode.length < 6} className="inline-flex items-center gap-1.5 px-5 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 bg-green-600 dark:bg-green-700 hover:bg-green-700 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors disabled:opacity-40"> <i aria-hidden="true" className="material-icons text-[16px]">verified</i> <span>{twoFactorLoading ? "Doğrulanıyor..." : "Doğrula ve Aç"}</span> </button> <button type="button" onClick={cancelTwoFactor} disabled={twoFactorLoading} className="inline-flex items-center gap-1 px-4 py-2 border border-gray-300 dark:border-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 text-sm font-medium rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-40"> Vazgeç </button> </div>
              </div>
              <div className="px-4 py-4 border-t border-green-100 dark:border-green-800" style={gizle(twoFactorEnabled)}>
                <div className="bg-white dark:bg-gray-800 rounded-lg p-3 mb-3"> <p className="text-xs text-gray-600 dark:text-gray-400 leading-relaxed"> <i aria-hidden="true" className="material-icons text-[14px] align-text-bottom text-green-600 dark:text-green-400">tips_and_updates</i> <strong>İpucu:</strong> Telefonunuzu kaybederseniz girişi yapamazsınız. Doğrulama uygulamasının yedek/senkronizasyon özelliğini açmanızı öneririz. </p> </div>
                {v.ikiAdimKapatabilir && <button type="button" onClick={confirmDisableTwoFactor} disabled={twoFactorLoading} className="inline-flex items-center gap-1.5 px-4 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 border border-red-300 dark:border-red-700 text-red-600 dark:text-red-400 text-sm font-medium rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-40"> <i aria-hidden="true" className="material-icons text-[16px]">gpp_bad</i> <span>{twoFactorLoading ? "Kapatılıyor..." : "İki Adımlı Doğrulamayı Kapat"}</span> </button>}
                <p className="text-xs text-gray-600 dark:text-gray-400 flex items-start gap-1.5" style={gizle(!v.ikiAdimKapatabilir)}> <i aria-hidden="true" className="material-icons text-[16px] text-amber-600 dark:text-amber-400 shrink-0">lock</i> <span>Güvenlik ayarları gereği iki adımlı doğrulama zorunlu; kendiniz kaldıramazsınız. Telefonunuzu değiştirdiyseniz yöneticinizden sıfırlama isteyin.</span> </p>
              </div>
            </div>
          </div>
        </div>

        {/* Sağ sütun */}
        <div className="lg:col-span-1 space-y-4 lg:sticky lg:top-4 self-start">
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-5 text-center"> <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center mx-auto mb-3 shadow-md"> <span className="text-2xl font-bold text-white">{initials}</span> </div>
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">{form.name}</h3> <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{form.email}</p>
            {v.rol && <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300"> {v.rol} </span>}
            <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-600 space-y-2 text-left">
              <div className="flex items-center gap-2 text-xs text-blue-700 dark:text-blue-400"> <i aria-hidden="true" className="material-icons text-blue-600 dark:text-blue-400 text-[16px]">{v.tur === "company" ? "business" : "verified"}</i> <span>{v.tur === "company" ? "Firma yetkilisi" : "Kurum personeli"}</span> </div>
              <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 pt-2 border-t border-gray-100 dark:border-gray-600 mt-2"> <i aria-hidden="true" className="material-icons text-gray-500 text-[16px] dark:text-gray-400">schedule</i> <span>{`Son giriş: ${v.sonGiris}`}</span> </div>
            </div> </div>
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-4"> <p className="text-[11px] uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold mb-3 flex items-center gap-1"> <i aria-hidden="true" className="material-icons text-[14px]">security</i> Güvenlik Özeti </p>
            <div className="space-y-2.5 text-xs"> <div className="flex items-center justify-between"> <span className="text-gray-700 dark:text-gray-300">Şifre</span> <button type="button" onClick={() => switchTab("password")} className="dz-profil-link focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded text-blue-600 dark:text-blue-400 hover:underline font-medium">Değiştir</button> </div>
              <div className="flex items-center justify-between"> <span className="text-gray-700 dark:text-gray-300">İki Adımlı Doğrulama</span> <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300" style={gizle(twoFactorEnabled)}> <i aria-hidden="true" className="material-icons text-[10px]">check</i> AÇIK </span> <button type="button" onClick={() => switchTab("security")} className="dz-profil-link focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded text-blue-600 dark:text-blue-400 hover:underline font-medium" style={gizle(!twoFactorEnabled)}> Aç </button> </div> </div> </div>
        </div>
      </div>

      <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="disable-2fa-baslik" style={gizle(disable2faOpen)} onKeyDown={(e) => { if (e.key === "Escape") closeDisableTwoFactor(); }}>
        <div className="absolute inset-0 bg-gray-900/60" onClick={closeDisableTwoFactor}></div>
        <form id="disable-2fa-form" ref={kapatForm} onSubmit={disableTwoFactor} autoComplete="off" noValidate className="dz-profil-modal relative w-full max-w-md bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-600 p-5 space-y-4">
          <div> <h3 id="disable-2fa-baslik" className="text-base font-semibold text-gray-900 dark:text-white flex items-center gap-2"> <i aria-hidden="true" className="material-icons text-red-600 dark:text-red-400">gpp_bad</i> İki Adımlı Doğrulamayı Kapat </h3> <p className="mt-2 text-xs text-gray-600 dark:text-gray-400 leading-relaxed"> Bu işlem hesabınızın güvenliğini azaltır: birisi şifrenizi öğrenirse hesabınıza doğrudan girebilir. Devam etmek için mevcut şifrenizi ve doğrulama uygulamasındaki 6 haneli kodu girin. </p> </div>
          <div> <label htmlFor="disable-2fa-password" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Mevcut şifre</label> <input id="disable-2fa-password" data-field="current_password" type="password" value={disable2fa.current_password} onChange={(e) => setDisable2fa({ ...disable2fa, current_password: e.target.value })} autoComplete="current-password" disabled={twoFactorLoading} className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-slate-500 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-red-500 focus:border-red-500" /> </div>
          <div> <label htmlFor="disable-2fa-code" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Doğrulama kodu (6 hane)</label> <input id="disable-2fa-code" data-field="code" type="text" inputMode="numeric" pattern="[0-9]*" value={disable2fa.code} autoComplete="one-time-code" disabled={twoFactorLoading} onChange={(e) => setDisable2fa({ ...disable2fa, code: String(e.target.value).replace(/\D/g, "").slice(0, 6) })} onPaste={(e) => { e.preventDefault(); setDisable2fa({ ...disable2fa, code: e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6) }); }} className="w-full px-3 py-2 text-sm tracking-widest font-mono border border-gray-300 dark:border-slate-500 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-red-500 focus:border-red-500" /> </div>
          <div className="flex items-center justify-end gap-2 pt-1"> <button type="button" onClick={closeDisableTwoFactor} disabled={twoFactorLoading} className="px-4 py-2 border border-gray-300 dark:border-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 text-sm font-medium rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-40"> Vazgeç </button> <button type="submit" disabled={twoFactorLoading} className="inline-flex items-center gap-1.5 px-4 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg disabled:opacity-40"> <span>{twoFactorLoading ? "Kapatılıyor..." : "Evet, Kapat"}</span> </button> </div>
        </form>
      </div>
    </div>
  );
}
