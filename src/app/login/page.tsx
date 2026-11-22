"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound, Loader2, Lock } from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Forkert adgangskode.");
      }
      const next = searchParams.get("next") || "/";
      router.push(next);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Kunne ikke låse op."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[75dvh] flex items-center justify-center px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-3xl bg-white border border-[#E8DFD3] p-6 sm:p-8 shadow-md space-y-6 text-center"
      >
        <div className="mx-auto h-14 w-14 rounded-2xl bg-[#C25E3E] text-white flex items-center justify-center shadow-sm">
          <Lock className="w-6 h-6" />
        </div>

        <div className="space-y-1">
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#26211D]">
            Mine Opskrifter
          </h1>
          <p className="text-xs text-[#6E6359]">
            På vores måde · by Sincity
          </p>
        </div>

        <p className="text-sm text-[#5D534A]">
          Indtast husstandens adgangskode for at åbne kogebogen.
        </p>

        <div className="relative text-left">
          <KeyRound className="w-4 h-4 text-[#8E8176] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="password"
            required
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Husstandens kode..."
            className="w-full rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] pl-10 pr-4 py-3.5 text-base text-[#26211D] focus:outline-none focus:border-[#C25E3E]"
          />
        </div>

        {error && (
          <p className="text-xs font-medium text-[#9E3A2B] bg-[#FDF1EE] border border-[#F2CFC7] rounded-xl px-3 py-2">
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
              Låser op...
            </>
          ) : (
            "Lås kogebogen op"
          )}
        </button>
      </form>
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
