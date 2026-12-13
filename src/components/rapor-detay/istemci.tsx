"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTekKur } from "@/components/vanilla/tek-kur";
import { VanillaKureseller } from "@/components/vanilla/kureseller";
import { SendModal } from "@/app/(app)/admin/work-orders/wo-bulk";
import { raporDetayKur } from "./betik";

/** Orijinal satır içi betikler (PDF Yenile, Taslaktan çek) + toastr/confirmAsync küreselleri */
export function RaporBetik({ id, onayli, imzali }: { id: number; onayli: boolean; imzali: boolean }) {
  const ref = useTekKur<HTMLSpanElement>(() => {
    raporDetayKur(id, onayli, imzali);
    // Orijinaldeki onclick="regenerateReportPdf()" / onclick="taslaktanCek()" karşılığı
    document.querySelectorAll<HTMLElement>("[data-onclick]").forEach((b) => b.addEventListener("click", () => (window as unknown as Record<string, () => void>)[b.dataset.onclick!]?.()));
  });
  return <><span ref={ref} hidden /><VanillaKureseller /></>;
}

/** Orijinal "Kopyala" düğmesi: panoya yazar, simge 1,5 sn "check" olur */
export function KopyalaDugme({ url }: { url: string }) {
  const [tamam, setTamam] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  return (
    <button type="button" aria-label="Bağlantıyı kopyala" title="Kopyala"
      onClick={() => navigator.clipboard.writeText(url).then(() => { setTamam(true); clearTimeout(t.current); t.current = setTimeout(() => setTamam(false), 1500); })}
      className="p-2 rounded-lg bg-surface-0 border border-surface-200 text-text-muted hover:text-brand-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
      {tamam ? <i className="material-icons text-sm">check</i> : <i className="material-icons text-sm" aria-hidden="true">content_copy</i>}
    </button>
  );
}

/** Orijinal "Müşteriye Gönderim" kartı; gönderim penceresi uygulamanın rapor gönderim bileşeni */
export function GonderimKutusu({ id, no, sonGonderim, gonderilebilir, tamam }: { id: number; no: string; sonGonderim: string | null; gonderilebilir: boolean; tamam: boolean }) {
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  return (
    <div className="bg-surface-0 border border-surface-200 shadow-sm rounded p-5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="text-crm font-semibold text-text-primary flex items-center gap-2"> <i className="material-icons text-base text-success-700" aria-hidden="true">send</i> Müşteriye Gönderim </h3>
        {sonGonderim
          ? <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-success-50 text-success-700">Gönderildi</span>
          : <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-surface-100 text-text-muted">Hiç gönderilmedi</span>}
      </div>
      {sonGonderim && <p className="text-xs text-text-muted mb-3"> Son gönderim: {sonGonderim} · {no} </p>}
      <button type="button" data-rapor-gonder={id} disabled={!gonderilebilir} onClick={() => setAcik(true)}
        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-success-700 dark:bg-green-700 hover:opacity-90 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
        <span className="material-icons text-base" aria-hidden="true">send</span> Müşteriye Gönder
      </button>
      {!tamam && <p className="text-xs text-text-muted mt-2">Yalnız onaylanmış rapor gönderilebilir.</p>}
      {acik && <SendModal reports ids={[id]} title="Müşteriye Gönder" onClose={(ok) => { setAcik(false); if (ok) router.refresh(); }} />}
    </div>
  );
}
