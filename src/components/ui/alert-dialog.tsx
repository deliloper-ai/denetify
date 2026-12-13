"use client";

import { createPortal } from "react-dom";

/** Orijinal DÜZLEM uyarı/onay penceresi (yuvarlak ikon, kalın başlık, iki büyük düğme) */
export function AlertDialog({ open, tone = "warning", title, text, ok, cancel = "İptal", onOk, onCancel, busy, long }: {
  long?: boolean; open: boolean; tone?: "warning" | "danger" | "info" | "success"; title: string; text?: React.ReactNode; ok: string; cancel?: string;
  onOk: () => void; onCancel: () => void; busy?: boolean;
}) {
  if (!open || typeof document === "undefined") return null;
  // Orijinal global-confirm (window.confirmDialog) tür eşlemesi
  const t = {
    danger: ["bg-red-100 dark:bg-red-900/30", "text-red-600 dark:text-red-400", "warning", "bg-red-600 hover:bg-red-700"],
    warning: ["bg-yellow-100 dark:bg-yellow-900/30", "text-yellow-600 dark:text-yellow-400", "error_outline", "bg-yellow-600 hover:bg-yellow-700"],
    info: ["bg-blue-100 dark:bg-blue-900/30", "text-blue-600 dark:text-blue-400", "info", "bg-blue-600 hover:bg-blue-700"],
    success: ["bg-green-100 dark:bg-green-900/30", "text-green-600 dark:text-green-400", "check_circle", "bg-green-600 hover:bg-green-700"],
  }[tone];
  return createPortal(
    <div id="global-confirm-modal" className="fixed inset-0 z-[9999]">
      <div id="confirm-backdrop" className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity opacity-100" onClick={() => !busy && onCancel()} />
      <div className="fixed inset-0 flex p-4 overflow-y-auto overscroll-contain" onClick={() => !busy && onCancel()}>
        <div id="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message" className="relative m-auto bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-md w-full transform transition-all scale-100 opacity-100" onClick={(e) => e.stopPropagation()}>
          <div className="pt-8 pb-4 flex justify-center"><div id="confirm-icon" className={`w-16 h-16 rounded-full flex items-center justify-center ${t[0]}`}><span className={`material-icons text-4xl ${t[1]}`} aria-hidden="true">{t[2]}</span></div></div>
          <div className="px-6 pb-6 text-center">
            <h3 id="confirm-title" className="text-xl font-bold text-gray-900 dark:text-white mb-2 break-words">{title}</h3>
            {text && <p id="confirm-message" className={long ? "text-gray-600 dark:text-gray-400 break-words whitespace-pre-line text-left max-h-64 overflow-y-auto" : "text-gray-600 dark:text-gray-400 break-words"}>{text}</p>}
          </div>
          <div className="px-6 pb-6 flex gap-3">
            <button type="button" id="confirm-ok-btn" disabled={busy} onClick={onOk} className={`flex-1 px-4 py-3 text-white rounded-xl font-medium transition-colors disabled:opacity-60 ${t[3]}`}>{busy ? "İşleniyor…" : ok}</button>
            <button type="button" id="confirm-cancel-btn" autoFocus disabled={busy} onClick={onCancel} className="flex-1 px-4 py-3 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-xl font-medium transition-colors">{cancel}</button>
          </div>
        </div>
      </div>
    </div>, document.body);
}
