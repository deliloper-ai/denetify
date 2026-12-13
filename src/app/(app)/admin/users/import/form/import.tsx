"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import type { ImportResult } from "@/lib/staff-import";

type Res = { success: boolean; message: string; data?: ImportResult };

/** Orijinal userImportExport() — Excel İçe Aktar kartı */
export function StaffImport({ submit }: { submit: (fd: FormData) => Promise<Res> }) {
  const [busy, setBusy] = useState(false);
  const [sablonIniyor, setSablonIniyor] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [canImport, setCanImport] = useState(false);
  const [ask, setAsk] = useState(false);

  const dosyaSecildi = (e: React.ChangeEvent<HTMLInputElement>) => { setImportFile(e.target.files?.[0] ?? null); setResult(null); setCanImport(false); };
  const indirSablon = async () => {
    setSablonIniyor(true);
    try {
      const res = await fetch("/api/users/import-template");
      if (!res.ok) throw new Error("İndirme başarısız.");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = "personel-iceaktar-sablon.xlsx"; document.body.appendChild(a); a.click(); a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) { toast.error((e as Error).message || "İndirme hatası."); } finally { setSablonIniyor(false); }
  };
  const gonder = async (dryRun: boolean) => {
    if (!importFile) return;
    setBusy(true); setResult(null); setCanImport(false);
    const fd = new FormData(); fd.append("file", importFile); if (dryRun) fd.append("dry_run", "1");
    try {
      const json = await submit(fd);
      setResult(json.data ?? { dry_run: false, errors: [json.message || "İçe aktarma yapılamadı."], skipped: 0 });
      if (json.success && json.data) {
        setCanImport(dryRun && (json.data.would_create ?? 0) > 0);
        if (!dryRun) toast.success(json.message || "İçe aktarma tamam.");
      }
    } catch { toast.error("Yükleme hatası."); } finally { setBusy(false); }
  };
  const n = result?.would_create ?? 0;

  return (
    <div className="bg-surface-0 border border-surface-200 rounded shadow-sm p-6">
      <h2 className="text-h3 font-semibold text-text-primary flex items-center gap-2"><i className="material-icons text-brand-600 dark:text-brand-400" aria-hidden="true">upload</i> Excel İçe Aktar</h2>
      <p className="text-crm text-text-muted mt-1">Excel (.xlsx) dosyasından toplu personel oluştur. En fazla 200 satır. Önce &quot;Önizle&quot; ile kontrol edin; önizleme hiçbir şey kaydetmez.</p>
      <div className="mt-3 text-caption bg-surface-50 border border-surface-200 rounded p-3">
        <strong className="block mb-1">Excel Sütunları:</strong>
        <div><span className="font-mono text-red-500 dark:text-red-400">Ad Soyad</span> — zorunlu</div>
        <div><span className="font-mono text-red-500 dark:text-red-400">E-posta</span> — zorunlu, geçerli ve kayıtlı olmayan e-posta</div>
        <div><span className="font-mono">Telefon</span> — opsiyonel</div>
        <div><span className="font-mono">Ünvan</span> — opsiyonel</div>
        <div><span className="font-mono">Rol</span> — <strong>zorunlu</strong>, listeden seçilir (yalnız atayabildiğiniz roller)</div>
        <div><span className="font-mono">Departman, Departman 2, Departman 3</span> — opsiyonel, <strong>listeden seçilir</strong> (aktif departmanlar; departman görme yetkiniz gerekir)</div>
        <div><span className="font-mono">Aktif mi</span> — opsiyonel, <strong>listeden seçilir</strong> (Evet / Hayır; boş = Evet)</div>
        <div><span className="font-mono">TC Kimlik No, Meslek / Unvan, Bakanlık Kayıt No, Diploma No</span> — opsiyonel, yazı</div>
        <div><span className="font-mono">Diploma Tarihi, İşe Giriş Tarihi</span> — opsiyonel, tarih (örn. 2015-06-30 ya da 30.06.2015; işe giriş bugünden ileri olamaz)</div>
        <div className="mt-1 text-text-muted">Sütunlar &quot;Yeni Personel&quot; formuyla aynıdır. Şifre, profil fotoğrafı ve ek e-postalar Excel ile yüklenmez. Eski 5 sütunlu şablon da çalışır.</div>
        <div className="mt-1 text-warning-700">Şifreler rastgele atanır. Personel &quot;Şifremi unuttum&quot; ile giriş yapar.</div>
      </div>
      <button type="button" onClick={indirSablon} disabled={sablonIniyor} className="mt-3 inline-flex items-center gap-2 border border-surface-200 bg-surface-0 hover:bg-surface-50 disabled:opacity-50 text-text-primary px-4 py-2 rounded text-crm font-medium">
        <i className="material-icons text-[18px]" aria-hidden="true">file_download</i> Excel Şablonu İndir
      </button>
      <div className="mt-3">
        <input type="file" data-field="file" accept=".xlsx,.csv" onChange={dosyaSecildi} className="w-full text-crm bg-surface-0 text-text-primary border border-surface-200 rounded p-2 focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600" />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => gonder(true)} disabled={!importFile || busy} className="inline-flex items-center gap-2 border border-brand-600 text-brand-600 dark:text-brand-400 hover:bg-surface-50 disabled:opacity-50 px-4 py-2 rounded text-crm font-medium">
          {!busy && <i className="material-icons text-[18px]" aria-hidden="true">fact_check</i>}
          {busy && <i className="material-icons text-[18px] animate-spin" aria-hidden="true">autorenew</i>} Önizle
        </button>
        <button type="button" onClick={() => setAsk(true)} disabled={!canImport || busy} className="inline-flex items-center gap-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white px-4 py-2 rounded text-crm font-medium">
          <i className="material-icons text-[18px]" aria-hidden="true">cloud_upload</i> İçe Aktar
        </button>
      </div>
      {result && (
        <div className="mt-4 text-caption bg-surface-50 border border-surface-200 rounded p-3 space-y-1">
          {result.dry_run && <div className="font-semibold text-text-primary">Önizleme (henüz kaydedilmedi)</div>}
          {result.dry_run && <div>Eklenecek: <strong>{result.would_create ?? 0}</strong></div>}
          {!result.dry_run && <div>Oluşturulan: <strong>{result.created ?? 0}</strong></div>}
          <div>Atlanan / hatalı: <strong>{result.skipped ?? 0}</strong></div>
          {(result.errors ?? []).map((err) => <div key={err} className="text-danger-700">{err}</div>)}
        </div>
      )}
      <AlertDialog open={ask} tone="warning" title="İçe aktarılsın mı?" text={`${n} personel oluşturulacak. Devam etmek istiyor musunuz?`} ok="İçe Aktar" cancel="İptal"
        onOk={() => { setAsk(false); void gonder(false); }} onCancel={() => setAsk(false)} />
    </div>
  );
}
