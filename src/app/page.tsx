"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dices, Plus, Refrigerator, Search, Sparkles, X } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { RecipeCard } from "@/components/RecipeCard";
import { FridgeSearchModal } from "@/components/FridgeSearchModal";
import { CATEGORY_NAMES } from "@/lib/categories";

export default function HomePage() {
  const router = useRouter();
  const { recipes, loading, toggleFavorite, getRecipeMeta, showToast } = useApp();
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("Alle");
  const [showFridgeModal, setShowFridgeModal] = useState(false);

  const handleSurpriseMe = () => {
    if (recipes.length === 0) return;
    // Prefer recipes not cooked in the last 7 days, or fall back to full list
    const weekAgo = Date.now() - 7 * 86400000;
    const freshPool = recipes.filter((r) => {
      const last = getRecipeMeta(r.id).lastCookedAt;
      if (!last) return true;
      return new Date(last).getTime() < weekAgo;
    });
    const pool = freshPool.length > 0 ? freshPool : recipes;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    showToast(`Overraskelse: Hvad med "${picked.title}"? 🎲`);
    router.push(`/opskrift/${picked.id}`);
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { Alle: recipes.length };
    for (const r of recipes) {
      counts[r.category] = (counts[r.category] ?? 0) + 1;
    }
    return counts;
  }, [recipes]);

  const filteredRecipes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recipes.filter((recipe) => {
      if (selectedCategory !== "Alle" && recipe.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const inTitle = recipe.title.toLowerCase().includes(q);
      const inDesc = recipe.description.toLowerCase().includes(q);
      const inTags = recipe.tags.some((t) => t.toLowerCase().includes(q));
      const inCat = recipe.category.toLowerCase().includes(q);
      const inIngredients = recipe.ingredients.some((i) =>
        i.name.toLowerCase().includes(q)
      );
      return inTitle || inDesc || inTags || inCat || inIngredients;
    });
  }, [recipes, query, selectedCategory]);

  return (
    <div className="space-y-6">
      {/* Editorial Header + Search */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C25E3E]">
              Din samling
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#26211D] tracking-tight mt-0.5">
              Hvad skal vi lave i dag?
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {recipes.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setShowFridgeModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E8DFD3] hover:border-[#5A7358] text-[#26211D] px-4 py-2 text-xs sm:text-sm font-semibold shadow-2xs transition-colors"
                >
                  <Refrigerator className="w-4 h-4 text-[#5A7358]" />
                  Tøm køleskabet
                </button>
                <button
                  type="button"
                  onClick={handleSurpriseMe}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F3ECE2] hover:bg-[#EAE0D3] text-[#26211D] px-4 py-2 text-xs sm:text-sm font-semibold transition-colors"
                >
                  <Dices className="w-4 h-4 text-[#C25E3E]" />
                  Overrask os!
                </button>
              </>
            )}

            <Link
              href="/tilfoej"
              className="hidden sm:inline-flex items-center gap-2 rounded-full bg-[#C25E3E] hover:bg-[#A94D30] text-white px-5 py-2 text-sm font-semibold shadow-sm transition-all active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" />
              Tilføj opskrift
            </Link>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-5 h-5 text-[#8E8176] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Søg efter ret, ingrediens eller tag (f.eks. karry, pasta, koldhævet)..."
            className="w-full rounded-2xl bg-white border border-[#E8DFD3] pl-12 pr-11 py-3.5 text-sm sm:text-base text-[#26211D] placeholder:text-[#9A8E83] shadow-[0_2px_10px_rgba(38,33,29,0.03)] focus:outline-none focus:border-[#C25E3E] focus:ring-2 focus:ring-[#C25E3E]/15 transition-all"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Ryd søgning"
              className="absolute right-3.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full bg-[#F3ECE2] flex items-center justify-center text-[#6E6359] hover:text-[#26211D]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Category Filter Strip */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
          {["Alle", ...CATEGORY_NAMES].map((cat) => {
            const count = categoryCounts[cat] ?? 0;
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs sm:text-sm font-medium transition-all ${
                  active
                    ? "bg-[#26211D] text-[#FAF7F2] shadow-sm"
                    : "bg-white text-[#6E6359] border border-[#E8DFD3] hover:border-[#D3C5B3] hover:text-[#26211D]"
                }`}
              >
                <span>{cat}</span>
                {count > 0 && (
                  <span
                    className={`text-[11px] px-1.5 py-0.2 rounded-full ${
                      active
                        ? "bg-white/20 text-[#FAF7F2]"
                        : "bg-[#F3ECE2] text-[#6E6359]"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Recipes Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="rounded-2xl bg-white border border-[#E8DFD3] overflow-hidden animate-pulse"
            >
              <div className="aspect-[4/3] bg-[#EFE7DC]" />
              <div className="p-5 space-y-3">
                <div className="h-5 bg-[#EFE7DC] rounded-lg w-3/4" />
                <div className="h-3.5 bg-[#F3ECE2] rounded-lg w-full" />
                <div className="h-3.5 bg-[#F3ECE2] rounded-lg w-2/3" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredRecipes.length > 0 ? (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredRecipes.map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              onToggleFavorite={toggleFavorite}
            />
          ))}
        </section>
      ) : (
        <section className="rounded-3xl bg-white border border-[#E8DFD3] p-10 text-center max-w-lg mx-auto my-8 space-y-4">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-[#F7EAE4] text-[#C25E3E] flex items-center justify-center">
            <Sparkles className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl font-semibold text-[#26211D]">
              Ingen opskrifter fundet
            </h2>
            <p className="text-sm text-[#6E6359]">
              {query || selectedCategory !== "Alle"
                ? "Prøv et andet søgeord eller nulstil kategorifilteret."
                : "Din kogebog er klar! Tilføj din første opskrift fra et link eller et screenshot."}
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-1">
            {(query || selectedCategory !== "Alle") && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setSelectedCategory("Alle");
                }}
                className="rounded-full bg-[#F3ECE2] px-5 py-2.5 text-sm font-medium text-[#26211D] hover:bg-[#EAE0D3]"
              >
                Vis alle
              </button>
            )}
            <Link
              href="/tilfoej"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#C25E3E] hover:bg-[#A94D30] text-white px-5 py-2.5 text-sm font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Tilføj opskrift
            </Link>
          </div>
        </section>
      )}

      {showFridgeModal && (
        <FridgeSearchModal
          recipes={recipes}
          onClose={() => setShowFridgeModal(false)}
        />
      )}
    </div>
  );
}
