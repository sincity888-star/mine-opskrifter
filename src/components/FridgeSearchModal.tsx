"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Refrigerator, ShoppingBasket, Sparkles, X } from "lucide-react";
import { Recipe } from "@/types/recipe";
import { RecipeCover } from "./RecipeCover";
import { useApp } from "./AppProvider";

interface FridgeSearchModalProps {
  recipes: Recipe[];
  onClose: () => void;
}

const QUICK_FRIDGE_ITEMS = [
  "æg",
  "løg",
  "hvidløg",
  "fløde",
  "smør",
  "pasta",
  "ris",
  "kylling",
  "svampe",
  "citron",
  "parmesan",
  "hvedemel",
] as const;

export function FridgeSearchModal({
  recipes,
  onClose,
}: FridgeSearchModalProps) {
  const { addShoppingItems, showToast } = useApp();
  const [input, setInput] = useState("");
  const [fridgeItems, setFridgeItems] = useState<string[]>([]);

  const addItem = (raw: string) => {
    const clean = raw.trim().toLowerCase();
    if (!clean) return;
    if (!fridgeItems.includes(clean)) {
      setFridgeItems((prev) => [...prev, clean]);
    }
    setInput("");
  };

  const removeItem = (item: string) => {
    setFridgeItems((prev) => prev.filter((x) => x !== item));
  };

  const matches = useMemo(() => {
    if (fridgeItems.length === 0) return [];

    return recipes
      .map((recipe) => {
        const matchedIngredients = recipe.ingredients.filter((ing) => {
          const name = ing.name.toLowerCase();
          return fridgeItems.some((f) => name.includes(f));
        });
        const missingIngredients = recipe.ingredients.filter(
          (ing) => !matchedIngredients.some((m) => m.id === ing.id)
        );
        const total = recipe.ingredients.length || 1;
        const pct = Math.round((matchedIngredients.length / total) * 100);
        return {
          recipe,
          matchedCount: matchedIngredients.length,
          missingIngredients,
          pct,
        };
      })
      .filter((r) => r.matchedCount > 0)
      .sort((a, b) => {
        if (b.matchedCount !== a.matchedCount) {
          return b.matchedCount - a.matchedCount;
        }
        return b.pct - a.pct;
      });
  }, [recipes, fridgeItems]);

  const handleAddMissing = async (
    recipe: Recipe,
    missing: Recipe["ingredients"]
  ) => {
    if (missing.length === 0) return;
    const res = await addShoppingItems(
      missing.map((ing) => ({
        name: ing.name,
        amount: ing.amount,
        unit: ing.unit,
        recipeId: recipe.id,
        recipeTitle: recipe.title,
      }))
    );
    showToast(
      `Sendte ${res.added + res.merged} manglende varer fra "${recipe.title}" til indkøbslisten!`
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tøm køleskabet"
      className="fixed inset-0 z-50 bg-[#26211D]/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl bg-[#FAF7F2] rounded-t-3xl sm:rounded-3xl border border-[#E8DFD3] shadow-2xl max-h-[88dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-white border-b border-[#E8DFD3] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#ECF2EC] text-[#5A7358] flex items-center justify-center shrink-0">
              <Refrigerator className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5A7358]">
                Hvad har du derhjemme?
              </p>
              <h2 className="font-editorial text-xl font-semibold text-[#26211D]">
                Tøm køleskabet
              </h2>
            </div>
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

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addItem(input);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              autoFocus
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Skriv en ingrediens du har (f.eks. fløde, løg, pasta)..."
              className="flex-1 rounded-2xl bg-white border border-[#E8DFD3] px-4 py-3 text-sm text-[#26211D] focus:outline-none focus:border-[#5A7358]"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              className="inline-flex items-center gap-1 rounded-2xl bg-[#5A7358] hover:bg-[#496047] text-white px-4 py-3 text-sm font-semibold disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              Tilføj
            </button>
          </form>

          {/* Quick Chips */}
          <div className="flex flex-wrap gap-1.5">
            {QUICK_FRIDGE_ITEMS.map((item) => {
              const selected = fridgeItems.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() =>
                    selected ? removeItem(item) : addItem(item)
                  }
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    selected
                      ? "bg-[#5A7358] text-white"
                      : "bg-white border border-[#E8DFD3] text-[#6E6359] hover:border-[#5A7358]"
                  }`}
                >
                  {selected ? `✓ ${item}` : `+ ${item}`}
                </button>
              );
            })}
          </div>

          {/* Selected custom tags */}
          {fridgeItems.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-xs font-semibold text-[#6E6359] mr-1">
                Valgt:
              </span>
              {fridgeItems.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1 rounded-full bg-[#26211D] text-white px-3 py-1 text-xs font-medium"
                >
                  {item}
                  <button
                    type="button"
                    onClick={() => removeItem(item)}
                    aria-label={`Fjern ${item}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Matches */}
          {fridgeItems.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#E8DFD3] p-6 text-center space-y-1">
              <Sparkles className="w-6 h-6 text-[#C25E3E] mx-auto" />
              <p className="text-sm font-medium text-[#26211D]">
                Vælg 2–3 ting fra dit køleskab
              </p>
              <p className="text-xs text-[#6E6359]">
                Så viser vi hvilke af dine opskrifter der passer bedst, og hvad
                du evt. mangler at købe.
              </p>
            </div>
          ) : matches.length === 0 ? (
            <p className="text-sm text-[#6E6359] text-center py-6">
              Ingen af dine opskrifter matcher de valgte ingredienser endnu.
            </p>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#6E6359]">
                Matchende opskrifter ({matches.length})
              </p>
              {matches.map(
                ({ recipe, matchedCount, missingIngredients, pct }) => (
                  <div
                    key={recipe.id}
                    className="rounded-2xl bg-white border border-[#E8DFD3] p-3.5 space-y-2.5 shadow-2xs"
                  >
                    <div className="flex items-center gap-3">
                      <Link
                        href={`/opskrift/${recipe.id}`}
                        onClick={onClose}
                        className="w-16 h-14 rounded-xl overflow-hidden shrink-0 border border-[#EFE7DC]"
                      >
                        <RecipeCover
                          imageUrl={recipe.imageUrl}
                          title={recipe.title}
                          category={recipe.category}
                          className="w-full h-full"
                        />
                      </Link>
                      <div className="flex-1 min-w-0">
                        <Link
                          href={`/opskrift/${recipe.id}`}
                          onClick={onClose}
                          className="font-editorial text-base font-semibold text-[#26211D] hover:text-[#C25E3E] truncate block"
                        >
                          {recipe.title}
                        </Link>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          <span className="rounded-full bg-[#ECF2EC] text-[#3F563E] px-2.5 py-0.5 text-[11px] font-semibold">
                            {matchedCount} match ({pct}%)
                          </span>
                          <span className="text-xs text-[#6E6359]">
                            {missingIngredients.length === 0
                              ? "Du har alt!"
                              : `Mangler ${missingIngredients.length} ting`}
                          </span>
                        </div>
                      </div>
                    </div>

                    {missingIngredients.length > 0 && (
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F3ECE2]">
                        <p className="text-[11px] text-[#8E8176] truncate">
                          Mangler:{" "}
                          {missingIngredients
                            .slice(0, 4)
                            .map((m) => m.name)
                            .join(", ")}
                          {missingIngredients.length > 4 ? "..." : ""}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            void handleAddMissing(recipe, missingIngredients)
                          }
                          className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#F3ECE2] hover:bg-[#EAE0D3] px-3 py-1 text-[11px] font-semibold text-[#26211D]"
                        >
                          <ShoppingBasket className="w-3 h-3 text-[#C25E3E]" />
                          Tilføj manglende
                        </button>
                      </div>
                    )}
                  </div>
                )
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
