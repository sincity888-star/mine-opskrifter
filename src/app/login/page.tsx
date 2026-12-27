"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react";

function generateReadableFamilyCode(): string {
  const prefixes = ["MAD", "KOK", "SMAG", "BORD", "GRYDE"];
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const digits = String(1000 + Math.floor(Math.random() * 9000));
  const suffix =
    chars[Math.floor(Math.random() * chars.length)] +
    chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}-${digits}-${suffix}`;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [familyName, setFamilyName] = useState("");
  const [password, setPassword] = useState("");
  const [includeSeedRecipes, setIncludeSeedRecipes] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerateCode = () => {
    setPassword(generateReadableFamilyCode());
    setCopiedCode(false);
    setError(null);
  };

  const handleCopyCode = async () => {
    if (!password.trim()) return;
    try {
      await navigator.clipboard.writeText(password.trim());
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) return;
    if (mode === "register" && familyName.trim().length < 2) {
      setError("Indtast venligst et familienavn (mindst 2 tegn).");
      return;
    }
    if (mode === "register" && password.trim().length < 6) {
      setError("Familiekoden skal være mindst 6 tegn lang.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          password: password.trim(),
          ...(mode === "register"
            ? {
                familyName: familyName.trim(),
                includeSeedRecipes,
              }
            : {}),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        throw new Error(
          data.error ||
            (mode === "register"
              ? "Kunne ikke oprette familiekode."
              : "Forkert familiekode.")
        );
      }
      const next = searchParams.get("next") || "/";
      router.push(next);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Noget gik galt. Prøv igen."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80dvh] flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm rounded-3xl bg-white border border-[#E8DFD3] p-6 sm:p-8 shadow-md space-y-6 text-center">
        {/* 3B Logo */}
        <div className="mx-auto h-16 w-16 rounded-2xl overflow-hidden border border-[#E8DFD3] bg-[#FAF7F2] shadow-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/icon-192.png"
            alt="Mine Opskrifter · by Sincity"
            className="h-full w-full object-cover"
          />
        </div>

        <div className="space-y-1">
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#26211D]">
            Mine Opskrifter
          </h1>
          <p className="text-xs text-[#6E6359]">
            På vores måde · by Sincity
          </p>
        </div>

        {/* Mode switcher */}
        <div className="grid grid-cols-2 rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] p-1">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-all ${
              mode === "login"
                ? "bg-white text-[#26211D] shadow-sm"
                : "text-[#6E6359] hover:text-[#26211D]"
            }`}
          >
            <KeyRound className="w-3.5 h-3.5 text-[#C25E3E]" />
            Log ind
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-all ${
              mode === "register"
                ? "bg-white text-[#26211D] shadow-sm"
                : "text-[#6E6359] hover:text-[#26211D]"
            }`}
          >
            <UserPlus className="w-3.5 h-3.5 text-[#5A7358]" />
            Ny familie
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-left">
          {mode === "login" ? (
            <>
              <p className="text-sm text-[#5D534A] text-center">
                Indtast din familiekode for at åbne jeres kogebog.
              </p>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#8E8176] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  autoFocus
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Familiekode..."
                  className="w-full rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] pl-10 pr-4 py-3.5 text-base text-[#26211D] focus:outline-none focus:border-[#C25E3E]"
                />
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-[#5D534A] text-center">
                Opret jeres egen familiekode og få en helt privat kogebog,
                ugeplan og indkøbsliste.
              </p>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#5D534A]">
                  Familienavn
                </label>
                <div className="relative">
                  <Users className="w-4 h-4 text-[#8E8176] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    autoFocus
                    maxLength={50}
                    value={familyName}
                    onChange={(e) => setFamilyName(e.target.value)}
                    placeholder="F.eks. Familien Hansen"
                    className="w-full rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] pl-10 pr-4 py-3 text-sm text-[#26211D] focus:outline-none focus:border-[#C25E3E]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-[#5D534A]">
                    Vælg familiekode (min. 6 tegn)
                  </label>
                  <button
                    type="button"
                    onClick={handleGenerateCode}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#C25E3E] hover:underline"
                  >
                    <Sparkles className="w-3 h-3" />
                    Foreslå kode
                  </button>
                </div>
                <div className="relative flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <KeyRound className="w-4 h-4 text-[#8E8176] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      minLength={6}
                      maxLength={64}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="F.eks. MAD-4829-KS"
                      className="w-full rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] pl-10 pr-3 py-3 text-sm text-[#26211D] focus:outline-none focus:border-[#C25E3E]"
                    />
                  </div>
                  {password.trim().length >= 6 && (
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      title="Kopiér kode"
                      className="shrink-0 h-11 w-11 rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] hover:border-[#C25E3E] flex items-center justify-center text-[#5D534A]"
                    >
                      {copiedCode ? (
                        <Check className="w-4 h-4 text-[#5A7358]" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-[#8E8176]">
                  Gem koden et sikkert sted – alle i din familie bruger samme
                  kode for at dele jeres opskrifter.
                </p>
              </div>

              <label className="flex items-center gap-2.5 rounded-2xl bg-[#FAF7F2] border border-[#EFE7DC] px-3.5 py-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeSeedRecipes}
                  onChange={(e) => setIncludeSeedRecipes(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#C25E3E]"
                />
                <span className="text-xs text-[#5D534A]">
                  Start med 4 eksempel-opskrifter (nemt at prøve appen)
                </span>
              </label>
            </>
          )}

          {error && (
            <p className="text-xs font-medium text-[#9E3A2B] bg-[#FDF1EE] border border-[#F2CFC7] rounded-xl px-3 py-2 text-center">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !password.trim()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#C25E3E] hover:bg-[#A94D30] text-white py-3.5 px-6 text-sm font-semibold shadow-sm transition-all disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {mode === "register" ? "Opretter kogebog..." : "Låser op..."}
              </>
            ) : mode === "register" ? (
              "Opret & åbn kogebogen"
            ) : (
              "Lås kogebogen op"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
