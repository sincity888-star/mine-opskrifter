"use client";

import React from "react";
import { BellRing, Pause, Play, Plus, Timer, X } from "lucide-react";
import { useApp } from "./AppProvider";
import { formatCountdown } from "@/lib/timerUtils";

export function KitchenTimerBar() {
  const { timers, toggleTimerPause, adjustTimer, removeTimer } = useApp();

  if (timers.length === 0) return null;

  return (
    <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-30 w-full max-w-xl px-4 pointer-events-none">
      <div className="flex flex-col gap-2 items-center">
        {timers.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto w-full flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5 shadow-lg border backdrop-blur-md transition-all ${
              t.finished
                ? "bg-[#C25E3E] text-white border-[#A94D30] animate-pulse"
                : "bg-[#26211D]/95 text-[#FAF7F2] border-[#3F362F]"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {t.finished ? (
                <BellRing className="w-5 h-5 shrink-0" />
              ) : (
                <Timer className="w-5 h-5 text-[#E6B36A] shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-xs opacity-80 truncate">{t.label}</p>
                <p className="font-mono text-lg font-bold leading-none mt-0.5">
                  {t.finished ? "Færdig!" : formatCountdown(t.remainingSeconds)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => adjustTimer(t.id, 60)}
                title="Tilføj 1 minut"
                className="inline-flex items-center gap-0.5 rounded-full bg-white/15 hover:bg-white/25 px-2.5 py-1.5 text-xs font-semibold"
              >
                <Plus className="w-3 h-3" />1 m
              </button>

              {!t.finished && (
                <button
                  type="button"
                  onClick={() => toggleTimerPause(t.id)}
                  aria-label={t.running ? "Sæt timer på pause" : "Genoptag timer"}
                  className="h-8 w-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
                >
                  {t.running ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => removeTimer(t.id)}
                aria-label="Luk timer"
                className="h-8 w-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
