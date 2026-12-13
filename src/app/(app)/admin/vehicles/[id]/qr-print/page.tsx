import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { appUrl } from "@/lib/mail";
import { qrSvg } from "@/lib/qr-svg";
import { aracGetir } from "@/lib/vehicles";
import { PrintButton } from "@/app/(app)/admin/devices/[id]/qr-print/print-button";

export const metadata = { title: "Araç QR Yazdırma" };

/** Cihaz QR Yazdırma sayfasıyla aynı düzen (orijinalde araç kaydı olmadan görülemiyor) */
export default async function Page({ params }: PageProps<"/admin/vehicles/[id]/qr-print">) {
  const user = await requirePerm("vehicles.view");
  const v = await aracGetir(user, Number((await params).id));
  if (!v) notFound();
  const url = `${appUrl((await headers()).get("host"))}/vehicles/scan/${v.scan_token}`;
  const marka = [v.brand, v.model].filter(Boolean).join(" ");
  return (
    <div className="space-y-6 print:space-y-0">
      <div className="print:hidden">
        <div className="bg-surface-0 shadow rounded-lg p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-text-primary flex items-center"> <i className="material-icons mr-2 text-[40px] leading-none text-brand-600 dark:text-brand-400" aria-hidden="true">qr_code_2</i> Araç QR Kodu </h1>
              <p className="text-text-secondary mt-1"> <strong>{v.plate_number}</strong> {marka && <>— {marka}</>} </p>
            </div>
            <div className="flex items-center gap-2">
              <PrintButton />
              <a href={`/admin/vehicles/${v.id}`} className="inline-flex items-center px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors text-sm font-medium"> <span className="material-icons text-base mr-2" aria-hidden="true">arrow_back</span> Geri Dön </a>
            </div>
          </div>
          <div className="mt-4 p-3 bg-brand-50 dark:bg-brand-900/30 border border-brand-500/30 rounded-lg flex items-start gap-2 text-sm text-brand-700 dark:text-brand-300">
            <span className="material-icons text-base mt-0.5 shrink-0" aria-hidden="true">info</span>
            <p>QR kodu yazdırarak araca yapıştırın. Tarandığında araç bilgileri ve vade durumları içeren bir sayfa açılır.</p>
          </div>
        </div>
      </div>
      <div>
        <div className="bg-white print:bg-white p-8 mx-auto shadow rounded-lg print:shadow-none print:rounded-none print:p-0 max-w-[380px] dark:bg-gray-800 dark:print:bg-gray-800">
          <div className="text-center">
            <div id="qrcode" className="inline-block bg-white p-2 border border-gray-400 rounded print:border-0 print:p-0 dark:bg-gray-800" dangerouslySetInnerHTML={{ __html: qrSvg(url) }} />
            <div className="mt-4 print:mt-2">
              <div className="text-xl font-black text-gray-900 print:text-2xl dark:text-gray-100">{v.plate_number}</div>
              {marka && <div className="text-sm text-gray-600 mt-1 print:hidden dark:text-gray-300">{marka}</div>}
            </div>
            <div className="mt-4 text-[10px] text-gray-500 dark:text-gray-600 break-all print:hidden">{url}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
