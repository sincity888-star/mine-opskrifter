"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  HardDrive,
  KeyRound,
  Lock,
  LogOut,
  RotateCcw,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Upload,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import {
  getStoredClientGeminiKey,
  setStoredClientGeminiKey,
} from "@/lib/storage";
import { Recipe } from "@/types/recipe";

export default function SettingsPage() {
  const {
    recipes,
    storageMode,
    householdName,
    restoreSeedRecipes,
    importRecipesBulk,
    showToast,
  } = useApp();

  const [serverConfig, setServerConfig] = useState<{
    hasServerGeminiKey: boolean;
    hasSupabase: boolean;
    hasHouseholdLock: boolean;
  } | null>(null);

  const handleLockApp = async () => {
    await fetch("/api/auth", { method: "DELETE" });
    window.location.href = "/login";
  };
  const [localGeminiKey, setLocalGeminiKey] = useState("");
  const [savedClientKey, setSavedClientKey] = useState(false);
  const importFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const existing = getStoredClientGeminiKey();
    setLocalGeminiKey(existing);
    setSavedClientKey(Boolean(existing));

    fetch("/api/config")
      .then((r) => r.json())
      .then((data) => setServerConfig(data))
      .catch(() => setServerConfig(null));
  }, []);

  const handleSaveGeminiKey = (e: React.FormEvent) => {
    e.preventDefault();
    setStoredClientGeminiKey(localGeminiKey);
    setSavedClientKey(Boolean(localGeminiKey.trim()));
    showToast(
      localGeminiKey.trim()
        ? "Gemini API-nøgle gemt på denne enhed!"
        : "Lokal Gemini API-nøgle fjernet",
      "success"
    );
  };

  const handleExportJson = () => {
    const payload = {
      app: "Mine Opskrifter",
      exportedAt: new Date().toISOString(),
      recipes,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mine-opskrifter-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Sikkerhedskopi downloadet!");
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { recipes?: Recipe[] } | Recipe[];
      const list = Array.isArray(parsed) ? parsed : parsed.recipes ?? [];
      if (!Array.isArray(list) || list.length === 0) {
        throw new Error("Filen indeholdt ingen opskrifter.");
      }
      const count = await importRecipesBulk(list);
      showToast(`Importerede ${count} opskrifter!`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Ugyldig backup-fil.",
        "error"
      );
    } finally {
      e.target.value = "";
    }
  };

  const aiReady = Boolean(serverConfig?.hasServerGeminiKey || savedClientKey);

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C25E3E]">
          Opsætning
        </p>
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#26211D] tracking-tight mt-0.5">
          Indstillinger
        </h1>
      </header>

      {/* Gemini AI Card */}
      <section className="rounded-3xl bg-white border border-[#E8DFD3] p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-2xl bg-[#F7EAE4] text-[#C25E3E] flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-editorial text-xl font-semibold text-[#26211D]">
                Gemini AI (Import & Madbilleder)
              </h2>
              <p className="text-xs sm:text-sm text-[#6E6359] mt-0.5">
                Bruges til at aflæse screenshots, oversætte opskrifter til dansk,
                omregne mål og generere madbilleder.
              </p>
            </div>
          </div>

          <span
            className={`shrink-0 inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
              aiReady
                ? "bg-[#ECF2EC] text-[#4A6248]"
                : "bg-[#FBF4E5] text-[#8A6121]"
            }`}
          >
            {aiReady ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" /> Klar
              </>
            ) : (
              "Mangler nøgle"
            )}
          </span>
        </div>

        {serverConfig?.hasServerGeminiKey ? (
          <p className="text-xs sm:text-sm text-[#4A6248] bg-[#ECF2EC] rounded-2xl px-4 py-3">
            Serveren har allerede <code>GEMINI_API_KEY</code> konfigureret. Alt
            AI-udtræk og billedgenerering virker automatisk på alle enheder.
          </p>
        ) : (
          <form onSubmit={handleSaveGeminiKey} className="space-y-3">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#6E6359]">
              Midlertidig nøgle på denne enhed (eller sæt GEMINI_API_KEY i .env.local)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <KeyRound className="w-4 h-4 text-[#8E8176] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={localGeminiKey}
                  onChange={(e) => setLocalGeminiKey(e.target.value)}
                  placeholder="AIza..."
                  className="w-full rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] pl-10 pr-3 py-2.5 text-sm focus:outline-none focus:border-[#C25E3E]"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-[#26211D] hover:bg-[#3A322C] text-white px-5 py-2.5 text-sm font-semibold"
              >
                Gem nøgle
              </button>
            </div>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#C25E3E] hover:underline"
            >
              Hent en gratis Gemini API-nøgle i Google AI Studio
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </form>
        )}
      </section>

      {/* Storage & Cloud Sync Card */}
      <section className="rounded-3xl bg-white border border-[#E8DFD3] p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`h-10 w-10 rounded-2xl flex items-center justify-center shrink-0 ${
                storageMode === "supabase"
                  ? "bg-[#ECF2EC] text-[#5A7358]"
                  : "bg-[#F3ECE2] text-[#6E6359]"
              }`}
            >
              {storageMode === "supabase" ? (
                <Cloud className="w-5 h-5" />
              ) : (
                <HardDrive className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2 className="font-editorial text-xl font-semibold text-[#26211D]">
                {storageMode === "supabase"
                  ? "Sky-synkronisering aktiv (Supabase)"
                  : "Lokal tilstand (denne enhed)"}
              </h2>
              <p className="text-xs sm:text-sm text-[#6E6359] mt-0.5">
                {storageMode === "supabase"
                  ? "Alle dine opskrifter og din indkøbsliste synkroniseres live i realtid mellem mobil og tablet – og gemmes også automatisk offline på enheden til supermarkedet."
                  : `Du har ${recipes.length} opskrifter gemt lokalt i browseren. Klar til at koble Supabase på med 2 nøgler, når du vil synkronisere mellem mobil og tablet.`}
              </p>
            </div>
          </div>
        </div>

        {storageMode === "local" && (
          <div className="rounded-2xl bg-[#FAF7F2] border border-[#EFE7DC] p-4 text-xs sm:text-sm text-[#5D534A] space-y-2">
            <p className="font-semibold text-[#26211D]">
              Sådan slår du sky-synkronisering til (gratis på 2 min):
            </p>
            <ol className="list-decimal list-inside space-y-1">
              <li>Opret et gratis projekt på supabase.com og kør <code>supabase/schema.sql</code> i SQL Editor.</li>
              <li>Tilføj <code>NEXT_PUBLIC_SUPABASE_URL</code> og <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> i <code>.env.local</code> (eller i Vercel).</li>
              <li>Genstart appen – så skifter den automatisk til sky-synk!</li>
            </ol>
          </div>
        )}
      </section>

      {/* Household Security Lock */}
      <section className="rounded-3xl bg-white border border-[#E8DFD3] p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`h-10 w-10 rounded-2xl flex items-center justify-center shrink-0 ${
                serverConfig?.hasHouseholdLock
                  ? "bg-[#ECF2EC] text-[#5A7358]"
                  : "bg-[#FBF4E5] text-[#8A6121]"
              }`}
            >
              {serverConfig?.hasHouseholdLock ? (
                <ShieldCheck className="w-5 h-5" />
              ) : (
                <Lock className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2 className="font-editorial text-xl font-semibold text-[#26211D]">
                Familiekode & Husstand
              </h2>
              {householdName && (
                <p className="text-xs font-semibold text-[#5A7358] mt-0.5">
                  Aktiv husstand: {householdName}
                </p>
              )}
              <p className="text-xs sm:text-sm text-[#6E6359] mt-0.5">
                {serverConfig?.hasHouseholdLock
                  ? "Hver familiekode har sin helt egen private kogebog, ugeplan og indkøbsliste. Andre i familien kan oprette deres egen kode på login-siden."
                  : "Ikke sat endnu. Tilføj HOUSEHOLD_PASSWORD i .env.local eller Vercel før du deler appen offentligt online."}
              </p>
            </div>
          </div>

          {serverConfig?.hasHouseholdLock && (
            <button
              type="button"
              onClick={handleLockApp}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-[#F3ECE2] hover:bg-[#EAE0D3] px-4 py-2 text-xs font-semibold text-[#26211D]"
            >
              <LogOut className="w-3.5 h-3.5 text-[#C25E3E]" />
              Skift familie
            </button>
          )}
        </div>
      </section>

      {/* Backup & Data */}
      <section className="rounded-3xl bg-white border border-[#E8DFD3] p-5 sm:p-6 shadow-sm space-y-4">
        <h2 className="font-editorial text-xl font-semibold text-[#26211D]">
          Sikkerhedskopi & Data
        </h2>
        <input
          ref={importFileRef}
          type="file"
          accept="application/json"
          onChange={handleImportJson}
          className="hidden"
        />
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 rounded-full bg-[#F3ECE2] hover:bg-[#EAE0D3] text-[#26211D] px-4 py-2.5 text-sm font-medium"
          >
            <Download className="w-4 h-4 text-[#C25E3E]" />
            Eksportér backup (.json)
          </button>

          <button
            type="button"
            onClick={() => importFileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-full bg-[#F3ECE2] hover:bg-[#EAE0D3] text-[#26211D] px-4 py-2.5 text-sm font-medium"
          >
            <Upload className="w-4 h-4 text-[#5A7358]" />
            Importér backup
          </button>

          <button
            type="button"
            onClick={async () => {
              await restoreSeedRecipes();
              showToast("Demoopskrifter gendannet!");
            }}
            className="inline-flex items-center gap-2 rounded-full border border-[#E8DFD3] hover:border-[#D4C7B7] text-[#6E6359] hover:text-[#26211D] px-4 py-2.5 text-sm font-medium"
          >
            <RotateCcw className="w-4 h-4" />
            Gendan demoopskrifter
          </button>
        </div>
      </section>

      {/* Direct Share Integration */}
      <section className="rounded-3xl bg-white border border-[#E8DFD3] p-5 sm:p-6 shadow-sm space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="h-10 w-10 rounded-2xl bg-[#F7EAE4] text-[#C25E3E] flex items-center justify-center shrink-0">
            <Share2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[#26211D]">
              Del direkte til Mine Opskrifter
            </h2>
            <p className="text-xs sm:text-sm text-[#6E6359]">
              Send opskrifter direkte fra browser eller Instagram ind i appen.
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 text-xs sm:text-sm text-[#5D534A]">
          <div className="rounded-2xl bg-[#FAF7F2] border border-[#EFE7DC] p-3.5 space-y-1">
            <p className="font-semibold text-[#26211D]">Android (Automatisk)</p>
            <p>
              Når appen er installeret på hjemmeskærmen via Chrome, dukker{" "}
              <strong>Mine Opskrifter</strong> automatisk op i telefonens{" "}
              <strong>Del</strong>-menu for både links og screenshots.
            </p>
          </div>
          <div className="rounded-2xl bg-[#FAF7F2] border border-[#EFE7DC] p-3.5 space-y-2">
            <p className="font-semibold text-[#26211D]">iPhone & iPad (Apple Genvej)</p>
            <p>
              Lav én gang en genvej i appen <strong>Genveje</strong>: Modtag{" "}
              <em>URL&apos;er</em> fra Delingsark → <em>Åbn URL</em> med:
            </p>
            <button
              type="button"
              onClick={() => {
                const origin =
                  typeof window !== "undefined"
                    ? window.location.origin
                    : "https://mine-opskrifter.vercel.app";
                void navigator.clipboard.writeText(`${origin}/tilfoej?sharedUrl=`);
                showToast("Link-skabelon kopieret!");
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E8DFD3] px-3 py-1.5 text-xs font-semibold text-[#C25E3E] hover:border-[#C25E3E]"
            >
              <Copy className="w-3.5 h-3.5" />
              Kopiér Genvej-URL
            </button>
          </div>
        </div>
      </section>

      {/* Install PWA on Phone / Tablet */}
      <section className="rounded-3xl bg-[#FBF6EE] border border-[#E8DFD3] p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2.5">
          <Smartphone className="w-5 h-5 text-[#C25E3E]" />
          <h2 className="font-editorial text-xl font-semibold text-[#26211D]">
            Føj til hjemmeskærm (Mobil & Tablet)
          </h2>
        </div>
        <div className="grid sm:grid-cols-2 gap-3 text-xs sm:text-sm text-[#5D534A]">
          <div className="rounded-2xl bg-white border border-[#EFE7DC] p-3.5 space-y-1">
            <p className="font-semibold text-[#26211D]">iPhone & iPad (Safari)</p>
            <p>
              Tryk på <strong>Del</strong>-ikonet i Safari og vælg{" "}
              <strong>Føj til hjemmeskærm</strong>.
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-[#EFE7DC] p-3.5 space-y-1">
            <p className="font-semibold text-[#26211D]">Android (Chrome)</p>
            <p>
              Tryk på menuen (⋮) øverst til højre og vælg{" "}
              <strong>Installér app</strong> eller{" "}
              <strong>Føj til startskærm</strong>.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
