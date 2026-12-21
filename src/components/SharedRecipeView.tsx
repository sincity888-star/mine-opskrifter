"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  Clock,
  Copy,
  Minus,
  Plus,
  Printer,
  Users,
} from "lucide-react";
import { Recipe, RecipeIngredient } from "@/types/recipe";
import { formatDuration, scaleAmount } from "@/lib/formatters";
import { getCategoryMeta } from "@/lib/categories";
import { localRepository } from "@/lib/storage/localRepository";
import { RecipeCover } from "./RecipeCover";
import { formatRecipeAsShareText } from "./ShareRecipeModal";

interface SharedRecipeViewProps {
  recipeId: string;
  initialRecipe: Recipe | null;
}

export function SharedRecipeView({
  recipeId,
  initialRecipe,
}: SharedRecipeViewProps) {
  const [recipe, setRecipe] = useState<Recipe | null>(initialRecipe);
  const [loading, setLoading] = useState(!initialRecipe);
  const [servings, setServings] = useState<number>(
    initialRecipe?.servings || 4
  );
  const [checkedIngredients, setCheckedIngredients] = useState<Set<string>>(
    new Set()
  );
  const [checkedSteps, setCheckedSteps] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (initialRecipe) return;
    localRepository
      .getRecipe(recipeId)
      .then((found) => {
        if (found) {
          setRecipe(found);
          setServings(found.servings || 4);
        }
      })
      .finally(() => setLoading(false));
  }, [recipeId, initialRecipe]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 animate-pulse space-y-6">
        <div className="h-8 w-48 bg-[#EFE7DC] rounded-full" />
        <div className="h-72 bg-[#EFE7DC] rounded-3xl" />
      </div>
    );
  }

  if (!recipe) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-editorial text-2xl font-semibold text-[#26211D]">
          Opskriften blev ikke fundet
        </h1>
        <p className="text-sm text-[#6E6359]">
          Linket er måske udløbet, eller opskriften er blevet slettet.
        </p>
        <Link
          href="/"
          className="inline-flex items-center rounded-full bg-[#C25E3E] text-white px-5 py-2.5 text-sm font-semibold"
        >
          Gå til Mine Opskrifter
        </Link>
      </div>
    );
  }

  const baseServings = recipe.servings || 4;
  const scaleFactor = servings / baseServings;
  const duration = formatDuration(recipe.prepMinutes, recipe.cookMinutes);
  const catMeta = getCategoryMeta(recipe.category);

  const groupedIngredients: Array<{ group: string; items: RecipeIngredient[] }> =
    [];
  for (const ing of recipe.ingredients) {
    const g = ing.group?.trim() || "";
    const existing = groupedIngredients.find((entry) => entry.group === g);
    if (existing) existing.items.push(ing);
    else groupedIngredients.push({ group: g, items: [ing] });
  }

  const toggleIng = (id: string) => {
    setCheckedIngredients((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleStep = (id: string) => {
    setCheckedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCopyText = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    await navigator.clipboard.writeText(
      formatRecipeAsShareText(recipe, servings, url)
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-dvh bg-[#FAF7F2] py-6 sm:py-10 px-4 sm:px-6">
      {/* Standalone Shared Header */}
      <div className="max-w-4xl mx-auto mb-6 flex flex-wrap items-center justify-between gap-3 print:mb-4">
        <div className="flex items-center gap-2.5">
          <span className="h-10 w-10 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] flex items-center justify-center shadow-xs overflow-hidden shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/icon-192.png"
              alt="Mine Opskrifter"
              className="h-10 w-10 object-cover"
            />
          </span>
          <div>
            <p className="font-editorial text-lg font-semibold text-[#26211D] leading-none">
              Mine Opskrifter
            </p>
            <p className="text-[11px] text-[#6E6359] mt-0.5">
              På vores måde · by Sincity
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => void handleCopyText()}
            className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E8DFD3] hover:border-[#C25E3E] px-3.5 py-2 text-xs font-semibold text-[#26211D]"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#5A7358]" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#C25E3E]" />
            )}
            {copied ? "Kopieret!" : "Kopiér tekst"}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#26211D] hover:bg-[#3A322C] text-white px-4 py-2 text-xs font-semibold"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / PDF
          </button>
        </div>
      </div>

      {/* Main Editorial Cookbook Card */}
      <article className="max-w-4xl mx-auto rounded-3xl bg-white border border-[#E8DFD3] shadow-sm overflow-hidden print:border-none print:shadow-none">
        <header className="grid grid-cols-1 md:grid-cols-12 gap-6 p-5 sm:p-8 border-b border-[#F3ECE2] items-center">
          <div className="md:col-span-5 rounded-2xl overflow-hidden border border-[#E8DFD3]">
            <RecipeCover
              imageUrl={recipe.imageUrl}
              title={recipe.title}
              category={recipe.category}
              className="aspect-[4/3] w-full"
            />
          </div>

          <div className="md:col-span-7 space-y-3">
            <span
              className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold"
              style={{ backgroundColor: catMeta.bgSoft, color: catMeta.accent }}
            >
              {recipe.category}
            </span>

            <h1 className="font-editorial text-2xl sm:text-4xl font-semibold text-[#26211D] leading-tight">
              {recipe.title}
            </h1>

            {recipe.description && (
              <p className="text-sm sm:text-base text-[#5D534A] leading-relaxed">
                {recipe.description}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1 text-sm text-[#26211D]">
              {duration && (
                <div className="inline-flex items-center gap-1.5 rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] px-3.5 py-1.5">
                  <Clock className="w-4 h-4 text-[#C25E3E]" />
                  <span className="font-medium">{duration}</span>
                </div>
              )}
              <div className="inline-flex items-center gap-1.5 rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] px-3.5 py-1.5">
                <Users className="w-4 h-4 text-[#5A7358]" />
                <span className="font-medium">{servings} pers.</span>
              </div>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 p-5 sm:p-8">
          {/* Ingredients */}
          <section className="md:col-span-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F3ECE2]">
              <h2 className="font-editorial text-xl font-semibold text-[#26211D]">
                Ingredienser
              </h2>
              <div className="flex items-center gap-1 bg-[#FAF7F2] border border-[#E8DFD3] rounded-full p-0.5 print:hidden">
                <button
                  type="button"
                  aria-label="Færre portioner"
                  onClick={() => setServings((s) => Math.max(1, s - 1))}
                  className="h-7 w-7 rounded-full bg-white hover:bg-[#F3ECE2] flex items-center justify-center"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="px-2 text-xs font-bold">{servings}</span>
                <button
                  type="button"
                  aria-label="Flere portioner"
                  onClick={() => setServings((s) => Math.min(200, s + 1))}
                  className="h-7 w-7 rounded-full bg-white hover:bg-[#F3ECE2] flex items-center justify-center"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {groupedIngredients.map(({ group, items }, gIdx) => (
                <div key={gIdx} className="space-y-1.5">
                  {group && (
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#C25E3E]">
                      {group}
                    </h3>
                  )}
                  <ul className="space-y-1">
                    {items.map((ing) => {
                      const checked = checkedIngredients.has(ing.id);
                      const scaled = scaleAmount(ing.amount, scaleFactor);
                      return (
                        <li key={ing.id}>
                          <button
                            type="button"
                            onClick={() => toggleIng(ing.id)}
                            className="w-full text-left flex items-start gap-2.5 py-1.5 rounded-lg hover:bg-[#FAF7F2]"
                          >
                            <span
                              className={`mt-1 h-4 w-4 rounded border flex items-center justify-center shrink-0 print:hidden ${
                                checked
                                  ? "bg-[#5A7358] border-[#5A7358] text-white"
                                  : "border-[#D4C7B7]"
                              }`}
                            >
                              {checked && <Check className="w-3 h-3" strokeWidth={3} />}
                            </span>
                            <span
                              className={`text-sm sm:text-[15px] leading-snug ${
                                checked ? "line-through text-[#9A8E83]" : "text-[#26211D]"
                              }`}
                            >
                              {(scaled || ing.unit) && (
                                <strong className="font-semibold mr-1.5">
                                  {[scaled, ing.unit].filter(Boolean).join(" ")}
                                </strong>
                              )}
                              {ing.name}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          {/* Steps */}
          <section className="md:col-span-7 space-y-4">
            <h2 className="font-editorial text-xl font-semibold text-[#26211D] pb-2 border-b border-[#F3ECE2]">
              Fremgangsmåde
            </h2>
            <ol className="space-y-3">
              {recipe.steps.map((step, idx) => {
                const done = checkedSteps.has(step.id);
                return (
                  <li key={step.id}>
                    <button
                      type="button"
                      onClick={() => toggleStep(step.id)}
                      className={`w-full text-left flex gap-3.5 rounded-2xl p-3 transition-colors ${
                        done ? "opacity-60 bg-[#FAF7F2]" : "hover:bg-[#FAF7F2]"
                      }`}
                    >
                      <span
                        className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                          done
                            ? "bg-[#5A7358] text-white"
                            : "bg-[#F7EAE4] text-[#C25E3E]"
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <p
                        className={`text-sm sm:text-[15px] leading-relaxed ${
                          done ? "line-through text-[#7B7066]" : "text-[#26211D]"
                        }`}
                      >
                        {step.text}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ol>

            {recipe.notes && (
              <div className="rounded-2xl bg-[#FBF6EE] border border-[#E8DFD3] p-4 mt-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[#C25E3E] mb-1">
                  Note
                </p>
                <p className="text-sm text-[#5D534A]">{recipe.notes}</p>
              </div>
            )}
          </section>
        </div>

        <footer className="px-6 py-4 bg-[#FAF7F2] border-t border-[#E8DFD3] text-center text-xs text-[#8E8176]">
          Delt fra <strong>Mine Opskrifter · På vores måde · by Sincity</strong>
        </footer>
      </article>
    </div>
  );
}
