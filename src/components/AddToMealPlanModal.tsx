"use client";

import React, { useMemo, useState } from "react";
import { CalendarDays, Check, X } from "lucide-react";
import { Recipe } from "@/types/recipe";
import {
  addDays,
  formatWeekRangeLabel,
  getIsoWeekNumber,
  getMondayOfWeek,
  getWeekDays,
} from "@/lib/weekUtils";
import { useApp } from "./AppProvider";

interface AddToMealPlanModalProps {
  recipe: Recipe;
  servings: number;
  onClose: () => void;
}

export function AddToMealPlanModal({
  recipe,
  servings,
  onClose,
}: AddToMealPlanModalProps) {
  const { mealPlanEntries, saveMealPlanEntry, showToast } = useApp();
  const [weekOffset, setWeekOffset] = useState<0 | 1>(0);
  const [savingDate, setSavingDate] = useState<string | null>(null);

  const weekStart = useMemo(() => {
    const base = getMondayOfWeek(new Date());
    return addDays(base, weekOffset * 7);
  }, [weekOffset]);

  const weekDays = useMemo(() => getWeekDays(weekStart), [weekStart]);
  const weekNum = getIsoWeekNumber(weekStart);

  const handlePickDay = async (dateKey: string, dayName: string) => {
    if (savingDate) return;
    setSavingDate(dateKey);
    try {
      const existingOnDay = mealPlanEntries.filter(
        (m) => m.planDate === dateKey
      );
      await saveMealPlanEntry({
        planDate: dateKey,
        recipeId: recipe.id,
        customTitle: recipe.title,
        servings,
        sortOrder: existingOnDay.length,
        notes: "",
      });
      showToast(`"${recipe.title}" lagt på ${dayName.toLowerCase()}!`);
      onClose();
    } finally {
      setSavingDate(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tilføj til ugeplan"
      className="fixed inset-0 z-50 bg-[#26211D]/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-[#FAF7F2] rounded-t-3xl sm:rounded-3xl border border-[#E8DFD3] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-white border-b border-[#E8DFD3] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C25E3E] flex items-center gap-1">
              <CalendarDays className="w-3.5 h-3.5" />
              Tilføj til ugeplan ({servings} pers.)
            </p>
            <h2 className="font-editorial text-lg font-semibold text-[#26211D] truncate mt-0.5">
              {recipe.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Luk"
            className="h-9 w-9 rounded-full bg-[#F3ECE2] flex items-center justify-center text-[#6E6359] hover:text-[#26211D]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Week Toggle */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#EFE7DC] border border-[#E8DFD3]">
            <button
              type="button"
              onClick={() => setWeekOffset(0)}
              className={`rounded-xl py-2 text-xs font-semibold transition-all ${
                weekOffset === 0
                  ? "bg-white text-[#26211D] shadow-xs"
                  : "text-[#6E6359]"
              }`}
            >
              Denne uge
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset(1)}
              className={`rounded-xl py-2 text-xs font-semibold transition-all ${
                weekOffset === 1
                  ? "bg-white text-[#26211D] shadow-xs"
                  : "text-[#6E6359]"
              }`}
            >
              Næste uge
            </button>
          </div>

          <p className="text-xs text-[#6E6359] text-center">
            Uge {weekNum} · {formatWeekRangeLabel(weekStart)}
          </p>

          <div className="space-y-2 max-h-[52dvh] overflow-y-auto">
            {weekDays.map((day) => {
              const existing = mealPlanEntries.filter(
                (m) => m.planDate === day.dateKey
              );
              const alreadyHasThis = existing.some(
                (m) => m.recipeId === recipe.id
              );

              return (
                <button
                  key={day.dateKey}
                  type="button"
                  disabled={savingDate !== null}
                  onClick={() => void handlePickDay(day.dateKey, day.dayName)}
                  className={`w-full text-left flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition-all ${
                    day.isToday
                      ? "bg-[#FFFDF9] border-[#C25E3E]/60 hover:border-[#C25E3E]"
                      : "bg-white border-[#E8DFD3] hover:border-[#C25E3E]"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-[#26211D]">
                        {day.dayName}
                      </span>
                      <span className="text-xs text-[#8E8176]">
                        {day.formattedDate}
                      </span>
                      {day.isToday && (
                        <span className="rounded-full bg-[#C25E3E] text-white px-2 py-0.5 text-[10px] font-bold">
                          I DAG
                        </span>
                      )}
                    </div>
                    {existing.length > 0 && (
                      <p className="text-xs text-[#6E6359] truncate mt-0.5">
                        Planlagt:{" "}
                        {existing.map((e) => e.customTitle).join(", ")}
                      </p>
                    )}
                  </div>

                  {alreadyHasThis ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#ECF2EC] text-[#4A6248] px-2.5 py-1 text-[11px] font-semibold shrink-0">
                      <Check className="w-3 h-3" />
                      Allerede på
                    </span>
                  ) : (
                    <span className="rounded-full bg-[#F3ECE2] text-[#26211D] px-3 py-1 text-xs font-semibold shrink-0">
                      {savingDate === day.dateKey ? "Gemmer..." : "+ Vælg"}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
