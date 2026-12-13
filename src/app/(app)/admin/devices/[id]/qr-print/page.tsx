import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { cihazGetir } from "@/lib/devices";
import { appUrl } from "@/lib/mail";
import { qrSvg } from "@/lib/qr-svg";
import { PrintButton } from "./print-button";

export const metadata = { title: "Cihaz QR Yazdırma" };

export default async function Page({ params }: PageProps<"/admin/devices/[id]/qr-print">) {
  const user = await requirePerm("devices.view");
  const d = await cihazGetir(user, Number((await params).id));
  if (!d) notFound();
  const url = `${appUrl((await headers()).get("host"))}/devices/scan/${d.scan_token}`;
  return (
    <div className="space-y-6 print:space-y-0">
      <div className="print:hidden">
        <div className="bg-surface-0 shadow rounded-lg p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-text-primary flex items-center"> <i className="material-icons mr-2 text-[40px] leading-none text-brand-600 dark:text-brand-400" aria-hidden="true">qr_code_2</i> Cihaz QR Kodu </h1>
              <p className="text-text-secondary mt-1"> <strong>{d.name}</strong> {(d.manufacturer || d.model) && <>— {d.manufacturer} {d.model}</>} {d.serial_number && <span className="text-gray-500 dark:text-gray-400">· SN: {d.serial_number}</span>} </p>
            </div>
            <div className="flex items-center gap-2">
              <PrintButton />
              <a href={`/admin/devices/${d.id}`} className="inline-flex items-center px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors text-sm font-medium"> <span className="material-icons text-base mr-2" aria-hidden="true">arrow_back</span> Geri Dön </a>
            </div>
          </div>
          <div className="mt-4 p-3 bg-brand-50 dark:bg-brand-900/30 border border-brand-500/30 rounded-lg flex items-start gap-2 text-sm text-brand-700 dark:text-brand-300">
            <span className="material-icons text-base mt-0.5 shrink-0" aria-hidden="true">info</span>
            <p>QR kodu yazdırarak cihaza yapıştırın. Tarandığında cihaz bilgileri ve hızlı eylemler içeren bir sayfa açılır.</p>
          </div>
        </div>
      </div>
      <div>
        <div className="bg-white print:bg-white p-8 mx-auto shadow rounded-lg print:shadow-none print:rounded-none print:p-0 max-w-[380px] dark:bg-gray-800 dark:print:bg-gray-800">
          <div className="text-center">
            <div id="qrcode" className="inline-block bg-white p-2 border border-gray-400 rounded print:border-0 print:p-0 dark:bg-gray-800" dangerouslySetInnerHTML={{ __html: qrSvg(url) }} />
            <div className="mt-4 print:mt-2">
              <div className="text-xl font-black text-gray-900 print:text-2xl dark:text-gray-100">{d.name}</div>
              {(d.manufacturer || d.model) && <div className="text-sm text-gray-600 mt-1 print:hidden dark:text-gray-300">{[d.manufacturer, d.model].filter(Boolean).join(" ")}</div>}
              {d.serial_number && <div className="text-xs text-gray-500 dark:text-gray-600 mt-0.5 font-mono print:hidden">SN: {d.serial_number}</div>}
            </div>
            <div className="mt-4 text-[10px] text-gray-500 dark:text-gray-600 break-all print:hidden">{url}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
