"use client";

/* Orijinal resources/views/errors/* düzeni (layouts/error): ortalanmış kart, renkli simge dairesi, kod, başlık, açıklama, iki düğme. */
export function HataSayfasi({ kod, ikon, ikonRenk, baslik, metin }: { kod: string; ikon: string; ikonRenk: string; baslik: string; metin: string }) {
  return (
    <div className="bg-gray-50 dark:bg-gray-900 transition-colors duration-200 min-h-screen text-base">
      <div className="min-h-screen flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8 text-center">
            <div className={`mx-auto flex items-center justify-center h-24 w-24 rounded-full mb-6 ${ikonRenk}`}>
              <span className="material-icons text-[48px] leading-none" aria-hidden="true">{ikon}</span>
            </div>
            <h1 className="text-6xl font-bold text-gray-900 dark:text-white mb-4">{kod}</h1>
            <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-200 mb-4">{baslik}</h2>
            <p className="text-gray-600 dark:text-gray-400 mb-8">{metin}</p>
            <div className="space-y-3">
              <a href="/auth/login" className="flex items-center justify-center gap-2 w-full px-6 py-3 border border-transparent rounded-lg shadow-sm text-base font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-200">
                <span className="material-icons text-xl" aria-hidden="true">home</span>
                Giriş Ekranına Dön
              </a>
              <button onClick={() => window.history.back()} className="flex items-center justify-center gap-2 w-full px-6 py-3 border border-gray-300 dark:border-gray-600 rounded-lg shadow-sm text-base font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-200">
                <span className="material-icons text-xl" aria-hidden="true">arrow_back</span>
                Geri Dön
              </button>
            </div>
          </div>
          <div className="mt-6 text-center">
            <p className="text-sm text-gray-500 dark:text-gray-400">URL&apos;yi kontrol edin veya ana sayfaya dönün.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
