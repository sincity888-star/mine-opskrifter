"use client";

import React, { useMemo, useState } from "react";
import {
  BookOpen,
  Clock,
  Heart,
  PenLine,
  Search,
  Users,
  X,
} from "lucide-react";
import { Recipe } from "@/types/recipe";
import { CATEGORY_NAMES } from "@/lib/categories";
import { formatDuration } from "@/lib/formatters";
import { QUICK_CUSTOM_MEALS, WeekDayInfo } from "@/lib/weekUtils";
import { RecipeCover } from "./RecipeCover";

interface MealPlanPickerModalProps {
  day: WeekDayInfo;
  recipes: Recipe[];
  onSelectRecipe: (recipe: Recipe) => Promise<void>;
  onSelectCustom: (title: string, notes: string) => Promise<void>;
  onClose: () => void;
}

export function MealPlanPickerModal({
  day,
  recipes,
  onSelectRecipe,
  onSelectCustom,
  onClose,
}: MealPlanPickerModalProps) {
  const [tab, setTab] = useState<"recipes" | "custom">("recipes");
  const [query, setQuery] = useState("");
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [category, setCategory] = useState<string>("Alle");
  const [customTitle, setCustomTitle] = useState("");
  const [customNotes, setCustomNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const filteredRecipes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recipes.filter((r) => {
      if (onlyFavorites && !r.isFavorite) return false;
      if (category !== "Alle" && r.category !== category) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.tags.some((t) => t.toLowerCase().includes(q)) ||
        r.ingredients.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [recipes, query, onlyFavorites, category]);

  const handlePickRecipe = async (recipe: Recipe) => {
    if (saving) return;
    setSaving(true);
    try {
      await onSelectRecipe(recipe);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handlePickQuickCustom = async (label: string) => {
    if (saving) return;
    setSaving(true);
    try {
      await onSelectCustom(label, "");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim() || saving) return;
    setSaving(true);
    try {
      await onSelectCustom(customTitle.trim(), customNotes.trim());
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Planlæg ${day.dayName}`}
      className="fixed inset-0 z-50 bg-[#26211D]/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl bg-[#FAF7F2] rounded-t-3xl sm:rounded-3xl border border-[#E8DFD3] shadow-2xl max-h-[88dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-white border-b border-[#E8DFD3] flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C25E3E]">
              Planlæg dag
            </p>
            <h2 className="font-editorial text-xl font-semibold text-[#26211D]">
              {day.dayName} · {day.formattedDate}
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

        {/* Mode Tabs */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#EFE7DC] border border-[#E8DFD3]">
            <button
              type="button"
              onClick={() => setTab("recipes")}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs sm:text-sm font-semibold transition-all ${
                tab === "recipes"
                  ? "bg-white text-[#26211D] shadow-xs"
                  : "text-[#6E6359] hover:text-[#26211D]"
              }`}
            >
              <BookOpen
                className={`w-4 h-4 ${tab === "recipes" ? "text-[#C25E3E]" : ""}`}
              />
              Fra dine opskrifter
            </button>
            <button
              type="button"
              onClick={() => setTab("custom")}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs sm:text-sm font-semibold transition-all ${
                tab === "custom"
                  ? "bg-white text-[#26211D] shadow-xs"
                  : "text-[#6E6359] hover:text-[#26211D]"
              }`}
            >
              <PenLine
                className={`w-4 h-4 ${tab === "custom" ? "text-[#C25E3E]" : ""}`}
              />
              Fritekst / Hurtigvalg
            </button>
          </div>
        </div>

        {/* Tab Body */}
        {tab === "recipes" ? (
          <div className="flex-1 overflow-hidden flex flex-col p-5 pt-3 space-y-3">
            {/* Search + Favorite toggle */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#8E8176] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Søg i opskrifter eller ingredienser..."
                  className="w-full rounded-xl bg-white border border-[#E8DFD3] pl-10 pr-3 py-2.5 text-sm text-[#26211D] focus:outline-none focus:border-[#C25E3E]"
                />
              </div>
              <button
                type="button"
                onClick={() => setOnlyFavorites((v) => !v)}
                aria-label="Vis kun favoritter"
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold border transition-colors ${
                  onlyFavorites
                    ? "bg-[#C25E3E] text-white border-[#C25E3E]"
                    : "bg-white text-[#6E6359] border-[#E8DFD3]"
                }`}
              >
                <Heart
                  className="w-4 h-4"
                  fill={onlyFavorites ? "currentColor" : "none"}
                />
                <span className="hidden sm:inline">Favoritter</span>
              </button>
            </div>

            {/* Category strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {["Alle", ...CATEGORY_NAMES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    category === cat
                      ? "bg-[#26211D] text-[#FAF7F2]"
                      : "bg-white text-[#6E6359] border border-[#E8DFD3]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Recipe List */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-0.5">
              {filteredRecipes.length > 0 ? (
                filteredRecipes.map((recipe) => {
                  const dur = formatDuration(
                    recipe.prepMinutes,
                    recipe.cookMinutes
                  );
                  return (
                    <button
                      key={recipe.id}
                      type="button"
                      disabled={saving}
                      onClick={() => void handlePickRecipe(recipe)}
                      className="w-full text-left flex items-center gap-3.5 rounded-2xl bg-white border border-[#E8DFD3] hover:border-[#C25E3E] p-2.5 transition-all group"
                    >
                      <div className="w-20 h-16 rounded-xl overflow-hidden shrink-0 border border-[#EFE7DC]">
                        <RecipeCover
                          imageUrl={recipe.imageUrl}
                          title={recipe.title}
                          category={recipe.category}
                          className="w-full h-full"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-editorial text-base font-semibold text-[#26211D] truncate group-hover:text-[#C25E3E]">
                          {recipe.title}
                        </p>
                        <div className="flex items-center gap-3 mt-1 text-xs text-[#6E6359]">
                          <span className="font-medium text-[#C25E3E]">
                            {recipe.category}
                          </span>
                          {dur && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {dur}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Users className="w-3 h-3 text-[#5A7358]" />
                            {recipe.servings} pers.
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="rounded-2xl bg-white border border-[#E8DFD3] p-6 text-center space-y-2">
                  <p className="text-sm font-medium text-[#26211D]">
                    Ingen opskrifter matchede din søgning
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setCategory("Alle");
                      setOnlyFavorites(false);
                    }}
                    className="text-xs font-semibold text-[#C25E3E] hover:underline"
                  >
                    Nulstil filtre
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmitCustom}
            className="p-5 space-y-4 overflow-y-auto"
          >
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#6E6359]">
                Hurtigvalg (1 tryk)
              </p>
              <div className="flex flex-wrap gap-2">
                {QUICK_CUSTOM_MEALS.map((label) => (
                  <button
                    key={label}
                    type="button"
                    disabled={saving}
                    onClick={() => void handlePickQuickCustom(label)}
                    className="rounded-full bg-white border border-[#E8DFD3] hover:border-[#C25E3E] hover:text-[#C25E3E] px-4 py-2 text-sm font-medium text-[#26211D] transition-colors"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-[#E8DFD3]">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#6E6359] mb-1">
                  Eller skriv din egen plan
                </label>
                <input
                  type="text"
                  required
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="F.eks. Tomatsuppe med flute eller Spiser hos mor"
                  className="w-full rounded-xl bg-white border border-[#E8DFD3] px-4 py-3 text-sm text-[#26211D] focus:outline-none focus:border-[#C25E3E]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#6E6359] mb-1">
                  Kort note (valgfri)
                </label>
                <input
                  type="text"
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  placeholder="F.eks. Husk at tage brød op fra fryseren"
                  className="w-full rounded-xl bg-white border border-[#E8DFD3] px-4 py-2.5 text-sm text-[#26211D] focus:outline-none focus:border-[#C25E3E]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full px-4 py-2.5 text-sm font-medium text-[#6E6359] hover:bg-[#EFE7DC]"
              >
                Annuller
              </button>
              <button
                type="submit"
                disabled={saving || !customTitle.trim()}
                className="rounded-full bg-[#C25E3E] hover:bg-[#A94D30] text-white px-6 py-2.5 text-sm font-semibold shadow-sm disabled:opacity-50"
              >
                Gem på {day.shortDay.toLowerCase()}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
