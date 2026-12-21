"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CalendarDays,
  Cloud,
  CloudOff,
  HardDrive,
  Heart,
  Plus,
  RefreshCw,
  Settings,
  ShoppingBasket,
} from "lucide-react";
import { useApp } from "./AppProvider";
import { KitchenTimerBar } from "./KitchenTimerBar";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { storageMode, isOnline, pendingSyncCount, uncheckedShoppingCount } =
    useApp();

  if (pathname === "/login" || pathname.startsWith("/del")) {
    return <main className="min-h-dvh bg-[#FAF7F2]">{children}</main>;
  }

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/" || pathname.startsWith("/opskrift/");
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[#FAF7F2]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 safe-top bg-[#FAF7F2]/90 backdrop-blur-md border-b border-[#E8DFD3]/80 print:hidden">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 group focus:outline-none"
          >
            <span className="h-10 w-10 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] flex items-center justify-center shadow-xs overflow-hidden shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/icons/icon-192.png"
                alt="Mine Opskrifter"
                className="h-10 w-10 object-cover"
              />
            </span>
            <div className="flex flex-col">
              <span className="font-editorial text-xl sm:text-2xl font-semibold tracking-tight text-[#26211D] leading-none">
                Mine Opskrifter
              </span>
              <span className="text-[11px] text-[#6E6359] tracking-wide mt-0.5">
                På vores måde · by Sincity
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/indstillinger"
              title={
                !isOnline
                  ? "Offline – bruger gemt kopi på enheden"
                  : pendingSyncCount > 0
                    ? `${pendingSyncCount} ændringer afventer synkronisering`
                    : storageMode === "supabase"
                      ? "Live sky-synkronisering aktiv"
                      : "Lokal lagring på denne enhed"
              }
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
                !isOnline
                  ? "bg-[#FBF4E5] text-[#8A6121] border-[#EBD8AF]"
                  : pendingSyncCount > 0
                    ? "bg-[#F7EAE4] text-[#C25E3E] border-[#F0D1C7]"
                    : storageMode === "supabase"
                      ? "bg-[#ECF2EC] text-[#4A6248] border-[#D3E0D2]"
                      : "bg-[#F3ECE2] text-[#6E6359] border-[#E8DFD3] hover:bg-[#EAE0D3]"
              }`}
            >
              {!isOnline ? (
                <>
                  <CloudOff className="w-3.5 h-3.5" />
                  <span>Offline</span>
                </>
              ) : pendingSyncCount > 0 ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span className="hidden sm:inline">Synkroniserer</span>
                </>
              ) : storageMode === "supabase" ? (
                <>
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#5A7358] opacity-60" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[#5A7358]" />
                  </span>
                  <Cloud className="w-3.5 h-3.5 hidden sm:block" />
                  <span className="hidden sm:inline">Live-synk</span>
                </>
              ) : (
                <>
                  <HardDrive className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Lokal</span>
                </>
              )}
            </Link>

            <Link
              href="/indstillinger"
              aria-label="Indstillinger"
              className={`h-10 w-10 rounded-full flex items-center justify-center border transition-colors ${
                pathname === "/indstillinger"
                  ? "bg-[#26211D] text-[#FAF7F2] border-[#26211D]"
                  : "bg-white text-[#6E6359] border-[#E8DFD3] hover:text-[#26211D] hover:border-[#D4C7B7]"
              }`}
            >
              <Settings className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full mx-auto max-w-6xl px-4 sm:px-6 pt-5 pb-28 sm:pb-32">
        {children}
      </main>

      <KitchenTimerBar />

      {/* Bottom Navigation Bar */}
      <nav
        aria-label="Hovednavigation"
        className="fixed bottom-0 inset-x-0 z-40 bg-[#FAF7F2]/95 backdrop-blur-lg border-t border-[#E8DFD3] safe-bottom shadow-[0_-4px_24px_rgba(38,33,29,0.05)] print:hidden"
      >
        <div className="mx-auto max-w-xl px-1 sm:px-4 h-16 grid grid-cols-5 items-center">
          <Link
            href="/"
            className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl transition-colors ${
              isActive("/")
                ? "text-[#C25E3E] font-semibold"
                : "text-[#6E6359] hover:text-[#26211D]"
            }`}
          >
            <BookOpen className="w-5 h-5" strokeWidth={isActive("/") ? 2.3 : 1.9} />
            <span className="text-[10px] sm:text-[11px] leading-none">Opskrifter</span>
          </Link>

          <Link
            href="/ugeplan"
            className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl transition-colors ${
              isActive("/ugeplan")
                ? "text-[#C25E3E] font-semibold"
                : "text-[#6E6359] hover:text-[#26211D]"
            }`}
          >
            <CalendarDays
              className="w-5 h-5"
              strokeWidth={isActive("/ugeplan") ? 2.3 : 1.9}
            />
            <span className="text-[10px] sm:text-[11px] leading-none">Ugeplan</span>
          </Link>

          <Link
            href="/tilfoej"
            className="flex flex-col items-center justify-center gap-1 py-1 group"
          >
            <span
              className={`flex items-center justify-center w-11 sm:w-12 h-8 rounded-full transition-all shadow-sm ${
                isActive("/tilfoej")
                  ? "bg-[#A94D30] text-white scale-105 shadow-md"
                  : "bg-[#C25E3E] text-white group-hover:bg-[#A94D30]"
              }`}
            >
              <Plus className="w-5 h-5" strokeWidth={2.6} />
            </span>
            <span
              className={`text-[10px] sm:text-[11px] leading-none ${
                isActive("/tilfoej")
                  ? "text-[#C25E3E] font-semibold"
                  : "text-[#6E6359] group-hover:text-[#26211D]"
              }`}
            >
              Tilføj
            </span>
          </Link>

          <Link
            href="/favoritter"
            className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl transition-colors ${
              isActive("/favoritter")
                ? "text-[#C25E3E] font-semibold"
                : "text-[#6E6359] hover:text-[#26211D]"
            }`}
          >
            <Heart
              className="w-5 h-5"
              strokeWidth={isActive("/favoritter") ? 2.3 : 1.9}
              fill={isActive("/favoritter") ? "currentColor" : "none"}
            />
            <span className="text-[10px] sm:text-[11px] leading-none">Favoritter</span>
          </Link>

          <Link
            href="/indkoebsliste"
            className={`relative flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl transition-colors ${
              isActive("/indkoebsliste")
                ? "text-[#C25E3E] font-semibold"
                : "text-[#6E6359] hover:text-[#26211D]"
            }`}
          >
            <span className="relative">
              <ShoppingBasket
                className="w-5 h-5"
                strokeWidth={isActive("/indkoebsliste") ? 2.3 : 1.9}
              />
              {uncheckedShoppingCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C25E3E] text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
                  {uncheckedShoppingCount > 99 ? "99+" : uncheckedShoppingCount}
                </span>
              )}
            </span>
            <span className="text-[10px] sm:text-[11px] leading-none">Indkøbsliste</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
