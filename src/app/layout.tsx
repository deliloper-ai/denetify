import type { Metadata } from "next";
import { Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import "./globals.css";


export const metadata: Metadata = {
  title: { default: "Denetify", template: "%s | Denetify" },
  description: "Periyodik kontrol ve muayene yönetim platformu",
  // Orijinal panel sayfalarındaki simge bağlantısı
  icons: { icon: [{ url: "/icons/favicon-64.png", type: "image/png", sizes: "64x64" }] },
};

/** Orijinal panel kabuğu: oturum çerezle; sayfa betikleri localStorage 'token' okur → '__cookie_auth__' işareti döner (yazma yok sayılır). */
const tokenScript = `(function(){var KEY='token',SENTINEL='__cookie_auth__';try{var p=window.Storage.prototype,g=p.getItem,s=p.setItem,d=p.removeItem;p.getItem=function(k){if(this===window.localStorage&&k===KEY)return SENTINEL;return g.call(this,k)};p.setItem=function(k,v){if(this===window.localStorage&&k===KEY)return;return s.call(this,k,v)};d.call(window.localStorage,KEY)}catch(e){}})();`;

/** Tema tercihi yüklenmeden önce uygulanır (yanıp sönmeyi önler) */
const themeScript = `try{var t=localStorage.getItem('theme');if(t==='dark')document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" suppressHydrationWarning className="h-full antialiased">
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: tokenScript }} />
        {/* Orijinalin her sayfada yüklediği ekran stilleri (screens.css) — birebir görünüm için aynen */}
        <link rel="stylesheet" href="/build/assets/screens-BYfhi0e6.css" precedence="dz-screens" />
      </head>
      <body className="min-h-full">{children}<Suspense><Toaster /></Suspense></body>
    </html>
  );
}
