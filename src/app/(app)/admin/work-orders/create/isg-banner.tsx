import type { IsgKisayol } from "../../isg-katip/preset";

const ikon = "material-icons text-[14px] align-middle text-indigo-500 dark:text-indigo-400";
const uyari = "inline-flex items-center px-1.5 py-0 ml-1 rounded text-[10px] bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200";

/** Orijinal iş emri oluşturma: "İSG Katip Sözleşmesinden İş Emri" bilgi kartı (?isg_contract_id=). */
export function IsgBanner({ k }: { k: IsgKisayol }) {
  // orijinalde kapsayıcı space-y-6 içinde; bizde başlık ile form arası boşluk mb-6 ile
  return (
    <div className="mb-6">
      <div className="bg-gradient-to-r from-indigo-50 to-blue-50 dark:from-indigo-900/30 dark:to-blue-900/30 border border-indigo-200 dark:border-indigo-800 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-indigo-600 text-white flex items-center justify-center"> <i className="material-icons text-[22px]" aria-hidden="true">smart_toy</i> </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-indigo-900 dark:text-indigo-200"> İSG Katip Sözleşmesinden İş Emri </h3>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-mono bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-200"> #{k.contractNo} </span>
            </div>
            <div className="mt-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-1 text-[12.5px] text-indigo-800 dark:text-indigo-200">
              {k.personnelName && (
                <div> <i className={ikon} aria-hidden="true">person</i> <span className="font-medium">Personel:</span> <span>{k.personnelName}</span>{" "}
                  {k.personnelTc && <span className="font-mono text-[11px] text-indigo-500 dark:text-indigo-400">({k.personnelTc})</span>}{" "}
                  {!k.personnel && <span className={uyari}>Sistemde bulunamadı</span>} </div>
              )}
              <div> <i className={ikon} aria-hidden="true">business</i> <span className="font-medium">Firma:</span> <span>{k.company?.name ?? k.companyTitle}</span>{" "}
                {!k.company && <span className={uyari}>Manuel seçin</span>} </div>
              {(k.start || k.end) && (
                <div> <i className={ikon} aria-hidden="true">event</i> <span className="font-medium">Geçerlilik:</span> <span>{k.start ?? "-"} → {k.end ?? "-"}</span> </div>
              )}
            </div>
            {k.equipment.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {k.equipment.map((e) => (
                  <span key={e} className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] bg-white dark:bg-gray-800 border border-indigo-200 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300"> <i className="material-icons text-[12px]" aria-hidden="true">build</i>{e} </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
