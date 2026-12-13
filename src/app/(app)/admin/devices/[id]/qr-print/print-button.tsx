"use client";

export function PrintButton() {
  return <button onClick={() => window.print()} className="inline-flex items-center px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-lg transition-colors text-sm font-medium"> <span className="material-icons text-base mr-2" aria-hidden="true">print</span> Yazdır </button>;
}
