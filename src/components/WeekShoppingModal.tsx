"use client";

import React, { useMemo, useState } from "react";
import { Check, ShoppingBasket, X } from "lucide-react";
import { MealPlanEntry, Recipe } from "@/types/recipe";
import { scaleAmount } from "@/lib/formatters";
import { parseDateKey } from "@/lib/weekUtils";
import { useApp } from "./AppProvider";

interface PlannedRecipeItem {
  entry: MealPlanEntry;
  recipe: Recipe;
  dayLabel: string;
}

interface WeekShoppingModalProps {
  entries: MealPlanEntry[];
  recipesMap: Map<string, Recipe>;
  onClose: () => void;
}

const WEEKDAY_FORMATTER = new Intl.DateTimeFormat("da-DK", {
  weekday: "long",
});

export function WeekShoppingModal({
  entries,
  recipesMap,
  onClose,
}: WeekShoppingModalProps) {
  const { addShoppingItems, showToast } = useApp();

  const plannedWithIngredients = useMemo<PlannedRecipeItem[]>(() => {
    const out: PlannedRecipeItem[] = [];
    for (const entry of entries) {
      if (!entry.recipeId) continue;
      const recipe = recipesMap.get(entry.recipeId);
      if (!recipe || recipe.ingredients.length === 0) continue;
      const d = parseDateKey(entry.planDate);
      const rawDay = WEEKDAY_FORMATTER.format(d);
      const dayLabel = rawDay.charAt(0).toUpperCase() + rawDay.slice(1);
      out.push({ entry, recipe, dayLabel });
    }
    return out;
  }, [entries, recipesMap]);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(plannedWithIngredients.map((p) => p.entry.id))
  );
  const [sending, setSending] = useState(false);

  const toggleEntry = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const totalIngredientCount = useMemo(() => {
    let count = 0;
    for (const item of plannedWithIngredients) {
      if (selectedIds.has(item.entry.id)) {
        count += item.recipe.ingredients.length;
      }
    }
    return count;
  }, [plannedWithIngredients, selectedIds]);

  const handleSendAll = async () => {
    if (selectedIds.size === 0 || sending) return;
    setSending(true);
    try {
      const itemsToAdd = [];
      for (const item of plannedWithIngredients) {
        if (!selectedIds.has(item.entry.id)) continue;
        const baseServings = item.recipe.servings || 4;
        const factor = item.entry.servings / baseServings;
        for (const ing of item.recipe.ingredients) {
          itemsToAdd.push({
            name: ing.name,
            amount: scaleAmount(ing.amount, factor),
            unit: ing.unit,
            recipeId: item.recipe.id,
            recipeTitle: item.recipe.title,
          });
        }
      }

      const res = await addShoppingItems(itemsToAdd);
      if (res.merged > 0 && res.added > 0) {
        showToast(
          `${res.added} varer tilføjet og ${res.merged} lagt sammen på indkøbslisten!`
        );
      } else if (res.merged > 0) {
        showToast(`${res.merged} varer lagt sammen på indkøbslisten!`);
      } else {
        showToast(`${res.added} varer tilføjet til indkøbslisten!`);
      }
      onClose();
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Læg ugens varer på indkøbsliste"
      className="fixed inset-0 z-50 bg-[#26211D]/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-[#FAF7F2] rounded-t-3xl sm:rounded-3xl border border-[#E8DFD3] shadow-2xl overflow-hidden flex flex-col max-h-[85dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-white border-b border-[#E8DFD3] flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5A7358]">
              1-kliks ugeindkøb
            </p>
            <h2 className="font-editorial text-xl font-semibold text-[#26211D]">
              Saml ugens ingredienser
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Luk"
            className="h-9 w-9 rounded-full bg-[#F3ECE2] flex items-center justify-center text-[#6E6359]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {plannedWithIngredients.length === 0 ? (
            <p className="text-sm text-[#6E6359] text-center py-6">
              Der er ingen opskrifter med ingredienser i denne uge endnu.
            </p>
          ) : (
            <>
              <p className="text-xs sm:text-sm text-[#5D534A]">
                Vælg hvilke retter der skal med på indkøbslisten. Mængder
                skaleres automatisk efter antal portioner på hver dag, og ens
                varer lægges sammen.
              </p>

              <div className="space-y-2">
                {plannedWithIngredients.map(({ entry, recipe, dayLabel }) => {
                  const checked = selectedIds.has(entry.id);
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => toggleEntry(entry.id)}
                      className={`w-full text-left flex items-center justify-between gap-3 rounded-2xl border p-3.5 transition-all ${
                        checked
                          ? "bg-white border-[#5A7358]/50 shadow-xs"
                          : "bg-[#FAF7F2] border-[#E8DFD3] opacity-65"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 ${
                            checked
                              ? "bg-[#5A7358] border-[#5A7358] text-white"
                              : "border-[#D4C7B7] bg-white"
                          }`}
                        >
                          {checked && (
                            <Check className="w-3.5 h-3.5" strokeWidth={3} />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#26211D] truncate">
                            {recipe.title}
                          </p>
                          <p className="text-xs text-[#6E6359]">
                            {dayLabel} · {entry.servings} pers. ·{" "}
                            {recipe.ingredients.length} ingredienser
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="px-5 py-4 bg-white border-t border-[#E8DFD3] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-4 py-2.5 text-sm font-medium text-[#6E6359] hover:bg-[#F3ECE2]"
          >
            Annuller
          </button>
          <button
            type="button"
            disabled={selectedIds.size === 0 || sending}
            onClick={() => void handleSendAll()}
            className="inline-flex items-center gap-2 rounded-full bg-[#C25E3E] hover:bg-[#A94D30] text-white px-5 py-2.5 text-sm font-semibold shadow-sm disabled:opacity-50"
          >
            <ShoppingBasket className="w-4 h-4" />
            {sending
              ? "Tilføjer..."
              : `Tilføj ${totalIngredientCount} varer til listen`}
          </button>
        </div>
      </div>
    </div>
  );
}
