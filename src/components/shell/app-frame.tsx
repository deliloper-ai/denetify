"use client";

import { TaklitSeridi } from "./taklit-seridi";
import { startTransition, useEffect, useRef, useState } from "react";
import type { ZilBildirim } from "@/lib/bildirim";
import { BildirimZili } from "./bildirim-zili";
import { Kirinti, KirintiSaglayici } from "./kirinti";
import Link from "next/link";
import type { NavGroup } from "@/lib/nav";
import { Sidebar } from "./sidebar";
import { CommandPalette } from "./command-palette";

type Props = {
  nav: NavGroup[];
  tenantName: string;
  user: { name: string; email: string | null; roleName: string | null };
  unread: number;
  bildirimler: ZilBildirim[];
  badges: { reports: number };
  impersonating: { yonetici: string | null; bitis: number } | null;
  logoutAction: () => Promise<void>;
  endImpersonationAction: () => Promise<void>;
  children: React.ReactNode;
};

export function AppFrame({ nav, tenantName, user, unread, bildirimler, badges, impersonating, logoutAction, endImpersonationAction, children }: Props) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const profilKok = useRef<HTMLDivElement>(null);
  const profil = useRef<HTMLButtonElement>(null);
  const bas = user.name ? user.name.charAt(0).toUpperCase() : "U";
  // Orijinal panel sayfalarında <body class="bg-gray-50 dark:bg-[#0b1120]">
  useEffect(() => {
    const k = ["bg-gray-50", "dark:bg-[#0b1120]"];
    document.body.classList.add(...k);
    return () => document.body.classList.remove(...k);
  }, []);
  useEffect(() => {
    if (!menuOpen) return;
    const disari = (e: MouseEvent) => { if (profilKok.current && !profilKok.current.contains(e.target as Node)) setMenuOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setMenuOpen(false); profil.current?.focus(); } };
    document.addEventListener("click", disari); window.addEventListener("keydown", esc);
    return () => { document.removeEventListener("click", disari); window.removeEventListener("keydown", esc); };
  }, [menuOpen]);

  const toggleTheme = () => {
    const dark = document.documentElement.classList.toggle("dark");
    localStorage.setItem("theme", dark ? "dark" : "light");
  };

  return (
    <KirintiSaglayici>{(kirintiAdi) => (
    <>
    <a href="#icerik" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-md focus:bg-white focus:text-blue-700 dark:focus:bg-gray-800 dark:focus:text-blue-300 focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-blue-500">İçeriğe atla</a>
    {impersonating && <TaklitSeridi ad={user.name} yonetici={impersonating.yonetici} bitis={impersonating.bitis} cikis={endImpersonationAction} />}
    <div className="min-h-screen flex">
      <Sidebar nav={nav} user={user} badges={badges} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center space-x-4 min-w-0">
              <button type="button" onClick={() => setMobileOpen(true)} aria-label="Menüyü aç" className="lg:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] p-2 rounded-md text-gray-500 hover:text-gray-700 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
              </button>
              <Kirinti ad={kirintiAdi} />
            </div>
            <div className="flex items-center space-x-1 sm:space-x-4 flex-shrink-0">
              <button type="button" onClick={() => setPaletteOpen(true)} title="Hızlı arama (Ctrl+K)" className="hidden md:inline-flex whitespace-nowrap flex-shrink-0 items-center gap-2 px-3 py-1.5 text-sm text-gray-500 bg-gray-50 hover:bg-gray-100 rounded-md border border-gray-200 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
                <span className="material-icons text-[16px]">search</span><span>Hızlı ara...</span>
                <kbd className="hidden lg:inline-flex items-center justify-center min-w-[20px] h-5 px-1 ml-1 bg-white border border-gray-300 rounded text-[10px] font-mono text-gray-500">Ctrl K</kbd>
              </button>
              <button type="button" onClick={() => setPaletteOpen(true)} aria-label="Hızlı ara (Ctrl+K)" className="md:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] p-2 rounded-md text-gray-500 hover:text-gray-700 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"><span className="material-icons text-[20px]">search</span></button>
              <button type="button" onClick={toggleTheme} title="Koyu temaya geç" className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] p-2 rounded-md text-gray-500 hover:text-gray-700 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500">
                <svg className="w-5 h-5 hidden dark:block" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                <svg className="w-5 h-5 dark:hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>
              </button>
              <BildirimZili ilk={bildirimler} ilkSayi={unread} />
              <div ref={profilKok} className="relative">
                <button ref={profil} onClick={() => setMenuOpen((v) => !v)} type="button" aria-label="Kullanıcı menüsü" aria-haspopup="true" aria-expanded={menuOpen ? "true" : "false"} className="flex items-center space-x-3 min-h-[44px] p-2 rounded-md text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500">
                  <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center"> <span className="text-white text-sm font-medium">{bas}</span> </div>
                  <div className="hidden md:block text-left"> <p className="text-sm font-medium text-gray-900 dark:text-white truncate max-w-[16rem]">{user.name || "Kullanıcı"}</p> <p className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-[16rem]">{user.roleName || "Üye"}</p> </div>
                  <svg className={`w-4 h-4 text-gray-500 dark:text-gray-400${menuOpen ? " rotate-180" : ""}`} aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24"> <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path> </svg>
                </button>
                <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-gray-800 rounded-lg shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none z-50" style={menuOpen ? undefined : { display: "none" }}>
                  <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700"> <div className="flex items-center space-x-3"> <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center"> <span className="text-white text-lg font-medium">{bas}</span> </div>
                    <div className="flex-1 min-w-0"> <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{user.name || "Kullanıcı"}</p> <p className="text-sm text-gray-500 dark:text-gray-400 truncate">{user.email || ""}</p> <div className="flex items-center mt-1"> <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${user.roleName ? "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200" : "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200"}`}>{user.roleName || "Üye"}</span> </div> </div> </div> </div>
                  <div className="py-1">
                    <Link href="/profile/edit" onClick={() => setMenuOpen(false)} className="flex items-center min-h-[44px] px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-white"> <svg className="mr-3 w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"> <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path> </svg> Profil Ayarları </Link>
                    <Link href="/help" onClick={() => setMenuOpen(false)} className="flex items-center min-h-[44px] px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-white"> <svg className="mr-3 w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"> <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path> </svg> Yardım &amp; Destek </Link>
                    <div className="border-t border-gray-200 dark:border-gray-700 my-1"></div>
                    <button onClick={() => { setMenuOpen(false); startTransition(() => logoutAction()); }} className="w-full flex items-center min-h-[44px] px-4 py-2 text-sm text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-900 dark:hover:text-red-300"> <svg className="mr-3 w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"> <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path> </svg> Çıkış Yap </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </header>
        <main id="icerik" tabIndex={-1} className="mb-5 flex-1 overflow-y-auto bg-gray-50 dark:bg-[#0b1120] focus:outline-none"><div className="py-6"><div className="mx-auto px-4 sm:px-6 lg:px-8"><div className="mb-4" />{children}</div></div></main>
      </div>
      <CommandPalette nav={nav} open={paletteOpen} setOpen={setPaletteOpen} />
    </div>
    </>
    )}</KirintiSaglayici>
  );
}
