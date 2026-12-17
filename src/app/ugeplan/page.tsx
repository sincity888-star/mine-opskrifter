"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRightLeft,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Minus,
  PenLine,
  Plus,
  ShoppingBasket,
  Trash2,
  Utensils,
  X,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { RecipeCover } from "@/components/RecipeCover";
import { MealPlanPickerModal } from "@/components/MealPlanPickerModal";
import { WeekShoppingModal } from "@/components/WeekShoppingModal";
import {
  addDays,
  formatWeekRangeLabel,
  getIsoWeekNumber,
  getMondayOfWeek,
  getWeekDays,
  WeekDayInfo,
} from "@/lib/weekUtils";
import { MealPlanEntry, Recipe } from "@/types/recipe";

export default function MealPlanPage() {
  const {
    recipes,
    mealPlanEntries,
    mealPlanTableMissing,
    loading,
    saveMealPlanEntry,
    deleteMealPlanEntry,
    moveOrSwapMealPlanEntry,
    showToast,
  } = useApp();

  const [weekStart, setWeekStart] = useState<Date>(() =>
    getMondayOfWeek(new Date())
  );
  const [pickingDay, setPickingDay] = useState<WeekDayInfo | null>(null);
  const [movingEntry, setMovingEntry] = useState<MealPlanEntry | null>(null);
  const [showWeekShopping, setShowWeekShopping] = useState(false);

  const currentMonday = useMemo(() => getMondayOfWeek(new Date()), []);
  const isCurrentWeek =
    weekStart.getTime() === currentMonday.getTime();
  const weekNumber = useMemo(() => getIsoWeekNumber(weekStart), [weekStart]);
  const weekRangeLabel = useMemo(
    () => formatWeekRangeLabel(weekStart),
    [weekStart]
  );
  const weekDays = useMemo(() => getWeekDays(weekStart), [weekStart]);

  const recipesMap = useMemo(() => {
    const map = new Map<string, Recipe>();
    for (const r of recipes) {
      map.set(r.id, r);
    }
    return map;
  }, [recipes]);

  const entriesByDate = useMemo(() => {
    const map = new Map<string, MealPlanEntry[]>();
    for (const day of weekDays) {
      map.set(day.dateKey, []);
    }
    for (const entry of mealPlanEntries) {
      const bucket = map.get(entry.planDate);
      if (bucket) bucket.push(entry);
    }
    return map;
  }, [mealPlanEntries, weekDays]);

  const weekEntries = useMemo(
    () => weekDays.flatMap((d) => entriesByDate.get(d.dateKey) ?? []),
    [weekDays, entriesByDate]
  );

  const plannedRecipeCount = useMemo(
    () =>
      weekEntries.filter((e) => e.recipeId && recipesMap.has(e.recipeId))
        .length,
    [weekEntries, recipesMap]
  );

  const handleAdjustServings = async (entry: MealPlanEntry, delta: number) => {
    const nextServings = Math.max(1, Math.min(200, entry.servings + delta));
    if (nextServings === entry.servings) return;
    await saveMealPlanEntry({
      id: entry.id,
      planDate: entry.planDate,
      recipeId: entry.recipeId,
      customTitle: entry.customTitle,
      servings: nextServings,
      sortOrder: entry.sortOrder,
      notes: entry.notes,
    });
  };

  const handleMoveToDay = async (targetDay: WeekDayInfo) => {
    if (!movingEntry) return;
    const hadTarget = (entriesByDate.get(targetDay.dateKey) ?? []).length > 0;
    await moveOrSwapMealPlanEntry(movingEntry.id, targetDay.dateKey);
    showToast(
      hadTarget
        ? `Byttede retter med ${targetDay.dayName.toLowerCase()}`
        : `Flyttet til ${targetDay.dayName.toLowerCase()}`
    );
    setMovingEntry(null);
  };

  return (
    <div className="space-y-6">
      {/* Header & Week Controls */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C25E3E]">
            Mandag – Søndag
          </p>
          <div className="flex flex-wrap items-baseline gap-3 mt-0.5">
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#26211D] tracking-tight">
              Uge {weekNumber}
            </h1>
            <span className="text-sm sm:text-base text-[#6E6359]">
              {weekRangeLabel}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Week Switcher */}
          <div className="inline-flex items-center rounded-full bg-white border border-[#E8DFD3] p-1 shadow-2xs">
            <button
              type="button"
              aria-label="Forrige uge"
              onClick={() => setWeekStart((d) => addDays(d, -7))}
              className="h-9 w-9 rounded-full hover:bg-[#F3ECE2] flex items-center justify-center text-[#26211D]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setWeekStart(getMondayOfWeek(new Date()))}
              disabled={isCurrentWeek}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                isCurrentWeek
                  ? "bg-[#F3ECE2] text-[#8E8176]"
                  : "hover:bg-[#F3ECE2] text-[#C25E3E]"
              }`}
            >
              I dag
            </button>
            <button
              type="button"
              aria-label="Næste uge"
              onClick={() => setWeekStart((d) => addDays(d, 7))}
              className="h-9 w-9 rounded-full hover:bg-[#F3ECE2] flex items-center justify-center text-[#26211D]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {plannedRecipeCount > 0 && (
            <button
              type="button"
              onClick={() => setShowWeekShopping(true)}
              className="inline-flex items-center gap-2 rounded-full bg-[#C25E3E] hover:bg-[#A94D30] text-white px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-sm transition-all active:scale-95"
            >
              <ShoppingBasket className="w-4 h-4" />
              <span>Læg ugens varer på indkøbsliste</span>
            </button>
          )}
        </div>
      </header>

      {/* Optional Supabase Migration Notice */}
      {mealPlanTableMissing && (
        <div className="rounded-2xl bg-[#FBF4E5] border border-[#EBD8AF] px-4 py-3 flex items-start gap-3 text-xs sm:text-sm text-[#7A571F]">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <p>
            Tabellen <code>meal_plans</code> mangler stadig i din Supabase-database.
            Ugeplanen gemmes sikkert lokalt på denne enhed indtil du kører den
            opdaterede <code>supabase/schema.sql</code> i Supabase SQL Editor.
          </p>
        </div>
      )}

      {/* Calm Empty Week Prompt */}
      {!loading && weekEntries.length === 0 && (
        <section className="rounded-3xl bg-[#FBF6EE] border border-[#E8DFD3] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-2xl bg-[#F7EAE4] text-[#C25E3E] flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-editorial text-lg font-semibold text-[#26211D]">
                Uge {weekNumber} er helt åben
              </h2>
              <p className="text-xs sm:text-sm text-[#6E6359]">
                Tryk på <strong>+ Planlæg dag</strong> på en af dagene nedenfor
                for at vælge en opskrift eller skrive fx &ldquo;Rester&rdquo;.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPickingDay(weekDays[0])}
            className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#26211D] hover:bg-[#3A322C] text-white px-4 py-2.5 text-xs sm:text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Planlæg mandag
          </button>
        </section>
      )}

      {/* 7-Day Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6, 7].map((n) => (
            <div
              key={n}
              className="h-44 rounded-3xl bg-white border border-[#E8DFD3] animate-pulse"
            />
          ))}
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {weekDays.map((day) => {
            const entries = entriesByDate.get(day.dateKey) ?? [];
            return (
              <div
                key={day.dateKey}
                className={`flex flex-col rounded-3xl border p-4 sm:p-5 transition-all ${
                  day.isToday
                    ? "bg-[#FFFDF9] border-[#C25E3E] shadow-[0_6px_20px_rgba(194,94,62,0.10)]"
                    : "bg-white border-[#E8DFD3] shadow-[0_2px_10px_rgba(38,33,29,0.03)]"
                }`}
              >
                {/* Day Header */}
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#F3ECE2]">
                  <div className="flex items-center gap-2">
                    <h2 className="font-editorial text-lg font-semibold text-[#26211D]">
                      {day.dayName}
                    </h2>
                    <span className="text-xs text-[#8E8176]">
                      {day.formattedDate}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {day.isToday && (
                      <span className="rounded-full bg-[#C25E3E] text-white px-2.5 py-0.5 text-[10px] font-bold tracking-wide">
                        I DAG
                      </span>
                    )}
                    {entries.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setPickingDay(day)}
                        title={`Tilføj ekstra ret til ${day.dayName.toLowerCase()}`}
                        className="h-7 w-7 rounded-full bg-[#F3ECE2] hover:bg-[#EAE0D3] flex items-center justify-center text-[#26211D]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Day Entries or Empty Slot */}
                {entries.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center py-6 text-center space-y-3">
                    <p className="text-xs text-[#9A8E83]">
                      Ingen ret planlagt
                    </p>
                    <button
                      type="button"
                      onClick={() => setPickingDay(day)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF7F2] hover:bg-[#F3ECE2] border border-dashed border-[#D8CBB9] hover:border-[#C25E3E] text-[#26211D] px-4 py-2 text-xs font-semibold transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#C25E3E]" />
                      Planlæg dag
                    </button>
                  </div>
                ) : (
                  <div className="flex-1 pt-3 space-y-3">
                    {entries.map((entry) => {
                      const linkedRecipe = entry.recipeId
                        ? recipesMap.get(entry.recipeId)
                        : undefined;
                      const isDeletedRecipe =
                        Boolean(entry.recipeId) && !linkedRecipe;

                      return (
                        <div
                          key={entry.id}
                          className={`rounded-2xl border p-3 space-y-2.5 ${
                            linkedRecipe
                              ? "bg-[#FAF7F2] border-[#EFE7DC]"
                              : "bg-[#FBF6EE] border-[#E8DFD3]"
                          }`}
                        >
                          {linkedRecipe ? (
                            <div className="flex items-start gap-3">
                              <Link
                                href={`/opskrift/${linkedRecipe.id}`}
                                className="w-16 h-14 rounded-xl overflow-hidden shrink-0 border border-[#E8DFD3]"
                              >
                                <RecipeCover
                                  imageUrl={linkedRecipe.imageUrl}
                                  title={linkedRecipe.title}
                                  category={linkedRecipe.category}
                                  className="w-full h-full"
                                />
                              </Link>
                              <div className="flex-1 min-w-0">
                                <Link
                                  href={`/opskrift/${linkedRecipe.id}`}
                                  className="font-editorial text-base font-semibold text-[#26211D] hover:text-[#C25E3E] leading-snug line-clamp-2 block"
                                >
                                  {linkedRecipe.title}
                                </Link>
                                <span className="text-[11px] font-medium text-[#C25E3E]">
                                  {linkedRecipe.category}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-start gap-2.5">
                              <div className="h-8 w-8 rounded-xl bg-white border border-[#E8DFD3] flex items-center justify-center text-[#C25E3E] shrink-0">
                                {isDeletedRecipe ? (
                                  <Utensils className="w-4 h-4" />
                                ) : (
                                  <PenLine className="w-4 h-4" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="font-editorial text-base font-semibold text-[#26211D] leading-snug">
                                  {entry.customTitle || "Planlagt dag"}
                                </p>
                                {isDeletedRecipe && (
                                  <span className="inline-block text-[11px] text-[#8E8176]">
                                    Opskrift fjernet fra samling
                                  </span>
                                )}
                                {entry.notes && (
                                  <p className="text-xs text-[#6E6359] mt-0.5">
                                    {entry.notes}
                                  </p>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Card Action Footer */}
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#EAE0D3]/70">
                            {linkedRecipe ? (
                              <div className="inline-flex items-center gap-1 bg-white border border-[#E8DFD3] rounded-full p-0.5">
                                <button
                                  type="button"
                                  aria-label="Færre portioner"
                                  onClick={() =>
                                    void handleAdjustServings(entry, -1)
                                  }
                                  className="h-6 w-6 rounded-full hover:bg-[#F3ECE2] flex items-center justify-center text-[#26211D]"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="px-1.5 text-[11px] font-bold text-[#26211D]">
                                  {entry.servings} pers.
                                </span>
                                <button
                                  type="button"
                                  aria-label="Flere portioner"
                                  onClick={() =>
                                    void handleAdjustServings(entry, 1)
                                  }
                                  className="h-6 w-6 rounded-full hover:bg-[#F3ECE2] flex items-center justify-center text-[#26211D]"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-[#8E8176]">
                                Fritekst
                              </span>
                            )}

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setMovingEntry(entry)}
                                title="Flyt eller byt dag"
                                className="inline-flex items-center gap-1 rounded-full bg-white border border-[#E8DFD3] hover:border-[#C25E3E] px-2.5 py-1 text-[11px] font-medium text-[#26211D]"
                              >
                                <ArrowRightLeft className="w-3 h-3 text-[#C25E3E]" />
                                Flyt
                              </button>
                              <button
                                type="button"
                                aria-label="Fjern fra dag"
                                onClick={() => void deleteMealPlanEntry(entry.id)}
                                className="h-7 w-7 rounded-full bg-white border border-[#E8DFD3] hover:border-[#9E3A2B] flex items-center justify-center text-[#8E8176] hover:text-[#9E3A2B]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Recipe / Custom Picker Modal */}
      {pickingDay && (
        <MealPlanPickerModal
          day={pickingDay}
          recipes={recipes}
          onSelectRecipe={async (recipe) => {
            const existing = entriesByDate.get(pickingDay.dateKey) ?? [];
            await saveMealPlanEntry({
              planDate: pickingDay.dateKey,
              recipeId: recipe.id,
              customTitle: recipe.title,
              servings: recipe.servings || 4,
              sortOrder: existing.length,
              notes: "",
            });
            showToast(
              `"${recipe.title}" lagt på ${pickingDay.dayName.toLowerCase()}!`
            );
          }}
          onSelectCustom={async (title, notes) => {
            const existing = entriesByDate.get(pickingDay.dateKey) ?? [];
            await saveMealPlanEntry({
              planDate: pickingDay.dateKey,
              recipeId: null,
              customTitle: title,
              servings: 4,
              sortOrder: existing.length,
              notes,
            });
            showToast(
              `"${title}" lagt på ${pickingDay.dayName.toLowerCase()}!`
            );
          }}
          onClose={() => setPickingDay(null)}
        />
      )}

      {/* Move / Swap Day Modal */}
      {movingEntry && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Flyt eller byt dag"
          className="fixed inset-0 z-50 bg-[#26211D]/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setMovingEntry(null)}
        >
          <div
            className="w-full sm:max-w-md bg-[#FAF7F2] rounded-t-3xl sm:rounded-3xl border border-[#E8DFD3] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-white border-b border-[#E8DFD3] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C25E3E]">
                  Flyt eller byt dag
                </p>
                <h2 className="font-editorial text-lg font-semibold text-[#26211D] truncate">
                  {movingEntry.customTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setMovingEntry(null)}
                className="h-9 w-9 rounded-full bg-[#F3ECE2] flex items-center justify-center text-[#6E6359]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-2 max-h-[60dvh] overflow-y-auto">
              {weekDays.map((day) => {
                const isSameDay = day.dateKey === movingEntry.planDate;
                const targetExisting = entriesByDate.get(day.dateKey) ?? [];
                return (
                  <button
                    key={day.dateKey}
                    type="button"
                    disabled={isSameDay}
                    onClick={() => void handleMoveToDay(day)}
                    className={`w-full text-left flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition-all ${
                      isSameDay
                        ? "bg-[#EFE7DC] border-[#E8DFD3] opacity-60 cursor-default"
                        : "bg-white border-[#E8DFD3] hover:border-[#C25E3E]"
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-sm text-[#26211D]">
                        {day.dayName}{" "}
                        <span className="font-normal text-xs text-[#8E8176]">
                          {day.formattedDate}
                        </span>
                      </span>
                      {targetExisting.length > 0 && !isSameDay && (
                        <p className="text-xs text-[#6E6359] truncate">
                          Byt med: {targetExisting[0].customTitle}
                        </p>
                      )}
                    </div>
                    <span className="text-xs font-semibold text-[#C25E3E] shrink-0">
                      {isSameDay
                        ? "Nuværende"
                        : targetExisting.length > 0
                          ? "Byt plads"
                          : "Flyt hertil"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 1-Click Week Shopping Modal */}
      {showWeekShopping && (
        <WeekShoppingModal
          entries={weekEntries}
          recipesMap={recipesMap}
          onClose={() => setShowWeekShopping(false)}
        />
      )}
    </div>
  );
}
