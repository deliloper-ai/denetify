"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { offerMailInfo, sendOffer } from "./actions";

/**
 * Orijinal #sendEmailModal birebir: başlık + teklif no • firma + "Alıcılar" (select2 tags görünümü) + ek belgeler + İptal/Gönder.
 * Açmak için: window.dispatchEvent(new CustomEvent("offer-send", { detail: { id, no, company } }))
 */
type Detail = { id: number; no: string; company: string };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function SendEmailModal({ onSent }: { onSent?: () => void } = {}) {
  const [d, setD] = useState<Detail | null>(null);
  const [list, setList] = useState<string[]>([]);
  const [sugg, setSugg] = useState<string[]>([]);
  const [att, setAtt] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [term, setTerm] = useState("");
  const [drop, setDrop] = useState(false);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const inp = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    const on = async (e: Event) => {
      const det = (e as CustomEvent<Detail>).detail;
      setD(det); setList([]); setAtt([]); setErr(""); setTerm(""); setLoading(true);
      document.body.style.overflow = "hidden";
      const info = await offerMailInfo(det.id).catch(() => ({ emails: [], attachments: [] }));
      setSugg(info.emails); setList(info.emails); setAtt(info.attachments); setLoading(false);
      setTimeout(() => inp.current?.focus(), 30);
    };
    window.addEventListener("offer-send", on);
    return () => window.removeEventListener("offer-send", on);
  }, []);
  const close = () => { setD(null); setDrop(false); document.body.style.overflow = ""; };
  useEffect(() => {
    if (!d) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { setD(null); setDrop(false); document.body.style.overflow = ""; } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [d]);
  const add = (v: string) => {
    const t = v.trim().toLowerCase();
    if (!t || !EMAIL.test(t)) return;
    setList((l) => (l.includes(t) ? l : [...l, t])); setTerm(""); setErr("");
  };
  const submit = () => {
    if (!d) return;
    if (!list.length) { toast.error("En az bir alıcı e-posta adresi gereklidir."); setErr("En az bir alıcı e-posta adresi gereklidir."); return; }
    start(async () => {
      const fd = new FormData(); fd.set("recipients", list.join(","));
      const r = await sendOffer(d.id, {}, fd).catch(() => ({ error: "Mail gönderilirken bir hata oluştu." }));
      if ("ok" in r && r.ok) { toast.success(r.message ?? "Mail gönderildi."); close(); if (onSent) onSent(); else router.refresh(); }
      else toast.error(("error" in r && r.error) || "Mail gönderilirken bir hata oluştu.");
    });
  };
  if (!d) return null;
  const opts = [...sugg.filter((s) => !list.includes(s) && s.includes(term.toLowerCase())), ...(term && EMAIL.test(term.trim()) && !sugg.includes(term.trim().toLowerCase()) ? [term.trim()] : [])];

  return (
    <div id="sendEmailModal" className="fixed inset-0 bg-gray-600 bg-opacity-50 bg-gray-600/50 overflow-y-auto h-full w-full z-50" role="dialog" aria-modal="true" aria-labelledby="sendEmailModalTitle" aria-hidden="false"
      onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="relative top-20 mx-auto p-5 border border-surface-200 w-11/12 max-w-lg shadow-lg rounded-md bg-surface-0">
        <div className="flex justify-between items-center mb-4">
          <h3 id="sendEmailModalTitle" className="text-lg font-semibold text-text-primary flex items-center gap-2">
            <span className="material-icons text-blue-600 dark:text-blue-400" aria-hidden="true">email</span> Teklif Mail Gönder </h3>
          <button type="button" onClick={close} className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 rounded" aria-label="E-posta gönder penceresini kapat">
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="bg-surface-50 rounded-lg p-3 mb-4">
          <div className="text-sm text-text-secondary"><span className="font-medium" id="sendEmailOfferNumber">{d.no}</span><span className="mx-2">•</span><span id="sendEmailCompanyName">{d.company}</span></div>
        </div>
        <div className="mb-4">
          <label htmlFor="sendEmailRecipients" className="block text-sm font-medium text-text-secondary mb-2"> Alıcılar <span className="text-red-500 dark:text-red-400" aria-hidden="true">*</span><span className="sr-only"> (zorunlu)</span> </label>
          <span className={`select2 select2-container select2-container--default dz-s2${drop ? " select2-container--open" : ""}`} style={{ width: "100%" }}>
            <span className="select2-selection select2-selection--multiple select2-selection--clearable" role="combobox" aria-haspopup="true" aria-expanded={drop} onClick={() => { inp.current?.focus(); setDrop(true); }}>
              {list.length > 0 && <button type="button" className="select2-selection__clear" tabIndex={-1} title="Tüm alıcıları kaldır" aria-label="Tüm alıcıları kaldır" onClick={(e) => { e.stopPropagation(); setList([]); }}><span aria-hidden="true">×</span></button>}
              <ul className="select2-selection__rendered" id="select2-sendEmailRecipients-container">
                {list.map((m) => (
                  <li key={m} className="select2-selection__choice" title={m}>
                    <button type="button" className="select2-selection__choice__remove" tabIndex={-1} title="Bu alıcıyı kaldır" aria-label="Bu alıcıyı kaldır" onClick={(e) => { e.stopPropagation(); setList((l) => l.filter((x) => x !== m)); }}><span aria-hidden="true">×</span></button>
                    <span className="select2-selection__choice__display">{m}</span>
                  </li>
                ))}
              </ul>
              <span className="select2-search select2-search--inline">
                <input ref={inp} id="sendEmailRecipients" className="select2-search__field" type="search" tabIndex={0} autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} aria-label="Alıcı e-posta adresi ara veya yaz"
                  placeholder={list.length ? "" : "E-posta adresi yazın veya seçin..."} value={term} style={{ width: list.length ? `${Math.max(1, term.length + 1) * 0.75}em` : "100%" }}
                  onBlur={() => setTimeout(() => setDrop(false), 150)}
                  onChange={(e) => { setDrop(true); const v = e.target.value; if (/[,\s]$/.test(v)) add(v.slice(0, -1)); else setTerm(v); }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") { e.preventDefault(); add(opts[0] ?? term); }
                    if (e.key === "Backspace" && !term && list.length) setList((l) => l.slice(0, -1));
                  }} />
              </span>
            </span>
            {drop && (
              <span className="select2-dropdown select2-dropdown--below">
                <span className="select2-results">
                  <ul className="select2-results__options" role="listbox">
                    {opts.length ? opts.map((o, i) => (
                      <li key={o} role="option" aria-selected={false} className={`select2-results__option select2-results__option--selectable${i === 0 ? " select2-results__option--highlighted" : ""}`} onMouseDown={(e) => { e.preventDefault(); add(o); }}>{o}</li>
                    )) : <li className="select2-results__option select2-results__message">Sonuç bulunamadı</li>}
                  </ul>
                </span>
              </span>
            )}
          </span>
          {err && <p className="mt-1 text-xs text-red-600 dark:text-red-400" role="alert">{err}</p>}
          <p className="text-xs text-text-muted mt-1">Yeni e-posta adresi yazıp Enter&apos;a basarak ekleyebilirsiniz.</p>
        </div>
        <div id="sendEmailAttachments" className={`${att.length ? "" : "hidden "}bg-surface-50 rounded-lg p-3 mb-4`}>
          <div className="text-sm font-medium text-text-secondary mb-1 flex items-center gap-1"><span className="material-icons text-base" aria-hidden="true">attach_file</span> Bu teklifle şu ek belgeler de gidecek </div>
          <ul id="sendEmailAttachmentList" className="text-xs text-text-muted space-y-1">{att.map((a) => <li key={a}>{a}</li>)}</ul>
        </div>
        <div id="sendEmailLoading" className={`text-center py-2 mb-4${loading ? "" : " hidden"}`}>
          <svg aria-hidden="true" className="animate-spin h-5 w-5 text-blue-600 dark:text-blue-400 mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" /></svg>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">E-posta önerileri yükleniyor...</p>
        </div>
        <div className="flex justify-end space-x-3 pt-4 border-t border-surface-200">
          <button type="button" onClick={close} className="px-4 py-2 border border-surface-200 rounded-md text-sm font-medium text-text-secondary hover:bg-surface-100"> İptal </button>
          <button type="button" onClick={submit} disabled={pending} id="sendEmailSubmitBtn" className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 flex items-center gap-2">
            {pending ? <><svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" /></svg> Gönderiliyor...</>
              : <><span className="material-icons text-base" aria-hidden="true">send</span> Gönder</>}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Detay sayfasındaki "Mail Gönder" düğmesi: aynı modalı açar */
export function SendEmailButton({ id, no, company, className, children }: Detail & { className: string; children: React.ReactNode }) {
  return <button type="button" className={className} onClick={() => window.dispatchEvent(new CustomEvent("offer-send", { detail: { id, no, company } }))}>{children}</button>;
}
