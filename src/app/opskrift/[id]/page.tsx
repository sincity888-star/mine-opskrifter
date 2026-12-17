"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  Clock,
  ExternalLink,
  Heart,
  Minus,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Share2,
  ShoppingBasket,
  Sparkles,
  Star,
  Sun,
  Timer,
  Trash2,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { formatDaysAgoDanish } from "@/lib/recipeMetaStore";
import { RecipeCover } from "@/components/RecipeCover";
import { RecipeEditor } from "@/components/RecipeEditor";
import { CookingFocusModal } from "@/components/CookingFocusModal";
import { AddToMealPlanModal } from "@/components/AddToMealPlanModal";
import { ShareRecipeModal } from "@/components/ShareRecipeModal";
import { KitchenHelperModal } from "@/components/KitchenHelperModal";
import {
  extractDomain,
  formatDuration,
  scaleAmount,
} from "@/lib/formatters";
import { extractTimersFromText } from "@/lib/timerUtils";
import { matchIngredientsInStep } from "@/lib/ingredientMatcher";
import { getCategoryMeta } from "@/lib/categories";
import { RecipeDraft, RecipeIngredient } from "@/types/recipe";

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

export default function RecipeDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const {
    recipes,
    loading,
    toggleFavorite,
    saveRecipe,
    deleteRecipe,
    addShoppingItems,
    startTimer,
    getRecipeMeta,
    rateRecipe,
    markRecipeCookedToday,
    showToast,
  } = useApp();

  const recipe = useMemo(
    () => recipes.find((r) => r.id === params.id) ?? null,
    [recipes, params.id]
  );

  const [isEditing, setIsEditing] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [showMealPlanModal, setShowMealPlanModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showHelperModal, setShowHelperModal] = useState(false);
  const [servings, setServings] = useState<number>(4);
  const [checkedIngredients, setCheckedIngredients] = useState<Set<string>>(
    new Set()
  );
  const [checkedSteps, setCheckedSteps] = useState<Set<string>>(new Set());
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const [notesDraft, setNotesDraft] = useState("");
  const [editingNotes, setEditingNotes] = useState(false);

  useEffect(() => {
    if (recipe) {
      setServings(recipe.servings || 4);
      setNotesDraft(recipe.notes || "");
    }
  }, [recipe]);

  // Clean up Wake Lock on unmount
  useEffect(() => {
    return () => {
      if (wakeLockRef.current) {
        void wakeLockRef.current.release();
        wakeLockRef.current = null;
      }
    };
  }, []);

  const toggleWakeLock = async () => {
    if (wakeLockActive && wakeLockRef.current) {
      await wakeLockRef.current.release();
      wakeLockRef.current = null;
      setWakeLockActive(false);
      showToast("Skærmlås slået fra", "info");
      return;
    }
    try {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
      };
      if (!nav.wakeLock) {
        showToast("Din browser understøtter desværre ikke skærmlås.", "info");
        return;
      }
      const sentinel = await nav.wakeLock.request("screen");
      wakeLockRef.current = sentinel;
      setWakeLockActive(true);
      showToast("Skærmen holdes tændt mens du laver mad");
    } catch {
      showToast("Kunne ikke aktivere skærmlås.", "info");
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto animate-pulse space-y-6">
        <div className="h-10 w-36 bg-[#EFE7DC] rounded-full" />
        <div className="grid md:grid-cols-12 gap-8">
          <div className="md:col-span-6 aspect-[4/3] rounded-3xl bg-[#EFE7DC]" />
          <div className="md:col-span-6 space-y-4">
            <div className="h-9 bg-[#EFE7DC] rounded-xl w-3/4" />
            <div className="h-4 bg-[#F3ECE2] rounded-xl w-full" />
            <div className="h-4 bg-[#F3ECE2] rounded-xl w-2/3" />
          </div>
        </div>
      </div>
    );
  }

  if (!recipe) {
    return (
      <div className="max-w-md mx-auto rounded-3xl bg-white border border-[#E8DFD3] p-8 text-center space-y-4 my-10">
        <h1 className="font-editorial text-2xl font-semibold text-[#26211D]">
          Opskriften blev ikke fundet
        </h1>
        <p className="text-sm text-[#6E6359]">
          Den er måske blevet slettet eller findes på en anden enhed.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full bg-[#C25E3E] text-white px-5 py-2.5 text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Tilbage til opskrifter
        </Link>
      </div>
    );
  }

  if (isEditing) {
    const handleSaveEdit = async (updated: RecipeDraft) => {
      await saveRecipe({ ...updated, id: recipe.id });
      setIsEditing(false);
      showToast("Ændringer gemt!");
    };
    return (
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#26211D]">
            Redigér opskrift
          </h1>
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            className="rounded-full bg-[#F3ECE2] px-4 py-2 text-xs font-semibold text-[#26211D]"
          >
            Tilbage
          </button>
        </div>
        <RecipeEditor
          initialDraft={recipe}
          submitLabel="Gem ændringer"
          onSave={handleSaveEdit}
          onCancel={() => setIsEditing(false)}
        />
      </div>
    );
  }

  const baseServings = recipe.servings || 4;
  const scaleFactor = servings / baseServings;
  const duration = formatDuration(recipe.prepMinutes, recipe.cookMinutes);
  const catMeta = getCategoryMeta(recipe.category);

  // Group ingredients preserving order
  const groupedIngredients: Array<{ group: string; items: RecipeIngredient[] }> =
    [];
  for (const ing of recipe.ingredients) {
    const g = ing.group?.trim() || "";
    const existing = groupedIngredients.find((entry) => entry.group === g);
    if (existing) {
      existing.items.push(ing);
    } else {
      groupedIngredients.push({ group: g, items: [ing] });
    }
  }

  const toggleIngredientCheck = (id: string) => {
    setCheckedIngredients((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleStepCheck = (id: string) => {
    setCheckedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSendToShoppingList = async () => {
    const unchecked = recipe.ingredients.filter(
      (i) => !checkedIngredients.has(i.id)
    );
    const target = unchecked.length > 0 ? unchecked : recipe.ingredients;
    if (target.length === 0) return;

    const result = await addShoppingItems(
      target.map((ing) => ({
        name: ing.name,
        amount: scaleAmount(ing.amount, scaleFactor),
        unit: ing.unit,
        recipeId: recipe.id,
        recipeTitle: recipe.title,
      }))
    );
    if (result.merged > 0 && result.added > 0) {
      showToast(
        `${result.added} nye tilføjet og ${result.merged} lagt sammen på indkøbslisten`
      );
    } else if (result.merged > 0) {
      showToast(
        `${result.merged} ${result.merged === 1 ? "vare" : "varer"} lagt sammen med eksisterende på indkøbslisten`
      );
    } else {
      showToast(
        `Tilføjet ${result.added} ${result.added === 1 ? "vare" : "varer"} til indkøbslisten`
      );
    }
  };

  const handleDelete = async () => {
    if (
      !window.confirm(
        `Vil du slette "${recipe.title}" permanent fra Mine Opskrifter?`
      )
    ) {
      return;
    }
    await deleteRecipe(recipe.id);
    showToast("Opskrift slettet", "info");
    router.push("/");
  };

  const handleSaveInlineNotes = async () => {
    await saveRecipe({ ...recipe, notes: notesDraft.trim() });
    setEditingNotes(false);
    showToast("Noter gemt!");
  };

  return (
    <article className="max-w-5xl mx-auto space-y-7">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E8DFD3] px-4 py-2 text-sm font-medium text-[#26211D] hover:border-[#D4C7B7]"
        >
          <ArrowLeft className="w-4 h-4" />
          Opskrifter
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleWakeLock}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs sm:text-sm font-medium border transition-colors ${
              wakeLockActive
                ? "bg-[#5A7358] text-white border-[#5A7358] shadow-sm"
                : "bg-white text-[#6E6359] border-[#E8DFD3] hover:text-[#26211D]"
            }`}
          >
            <Sun className="w-4 h-4" />
            <span className="hidden sm:inline">
              {wakeLockActive ? "Skærm holdes tændt" : "Hold skærm tændt"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => toggleFavorite(recipe.id)}
            aria-label="Skift favorit"
            className={`h-10 w-10 rounded-full flex items-center justify-center border transition-colors ${
              recipe.isFavorite
                ? "bg-[#C25E3E] text-white border-[#C25E3E]"
                : "bg-white text-[#6E6359] border-[#E8DFD3] hover:text-[#C25E3E]"
            }`}
          >
            <Heart
              className="w-4 h-4"
              fill={recipe.isFavorite ? "currentColor" : "none"}
            />
          </button>

          <button
            type="button"
            onClick={() => setShowShareModal(true)}
            aria-label="Del opskriftskort"
            title="Del opskriftskort / Print"
            className="h-10 w-10 rounded-full bg-white border border-[#E8DFD3] text-[#6E6359] hover:text-[#C25E3E] flex items-center justify-center"
          >
            <Share2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsEditing(true)}
            aria-label="Redigér opskrift"
            className="h-10 w-10 rounded-full bg-white border border-[#E8DFD3] text-[#6E6359] hover:text-[#26211D] flex items-center justify-center"
          >
            <Pencil className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleDelete}
            aria-label="Slet opskrift"
            className="h-10 w-10 rounded-full bg-white border border-[#E8DFD3] text-[#6E6359] hover:text-[#9E3A2B] flex items-center justify-center"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Hero Section (Stacked on mobile, Editorial split on tablet/desktop) */}
      <header className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 items-center">
        <div className="md:col-span-6 rounded-3xl overflow-hidden border border-[#E8DFD3] shadow-sm">
          <RecipeCover
            imageUrl={recipe.imageUrl}
            title={recipe.title}
            category={recipe.category}
            className="aspect-[4/3] w-full"
          />
        </div>

        <div className="md:col-span-6 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold"
              style={{ backgroundColor: catMeta.bgSoft, color: catMeta.accent }}
            >
              {recipe.category}
            </span>
            {recipe.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-[#F3ECE2] px-2.5 py-1 text-xs text-[#6E6359]"
              >
                #{tag}
              </span>
            ))}
          </div>

          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#26211D] leading-tight">
            {recipe.title}
          </h1>

          {recipe.description && (
            <p className="text-sm sm:text-base text-[#5D534A] leading-relaxed">
              {recipe.description}
            </p>
          )}

          {/* Meta Info Strip */}
          <div className="flex flex-wrap items-center gap-3 pt-2 text-sm text-[#26211D]">
            {recipe.steps.length > 0 && (
              <button
                type="button"
                onClick={() => setFocusMode(true)}
                className="inline-flex items-center gap-2 rounded-full bg-[#C25E3E] hover:bg-[#A94D30] text-white px-5 py-2.5 text-sm font-semibold shadow-sm transition-all active:scale-95"
              >
                <Play className="w-4 h-4 fill-current" />
                Start madlavning
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowMealPlanModal(true)}
              className="inline-flex items-center gap-2 rounded-full bg-[#F3ECE2] hover:bg-[#EAE0D3] text-[#26211D] px-4 py-2.5 text-sm font-semibold transition-colors"
            >
              <CalendarDays className="w-4 h-4 text-[#C25E3E]" />
              Tilføj til ugeplan
            </button>
            <button
              type="button"
              onClick={() => setShowHelperModal(true)}
              className="inline-flex items-center gap-2 rounded-full bg-[#26211D] hover:bg-[#3A322C] text-[#FAF7F2] px-4 py-2.5 text-sm font-semibold transition-colors"
            >
              <Sparkles className="w-4 h-4 text-[#E6B36A]" />
              Køkkenhjælper
            </button>
            {duration && (
              <div className="inline-flex items-center gap-1.5 rounded-2xl bg-white border border-[#E8DFD3] px-3.5 py-2">
                <Clock className="w-4 h-4 text-[#C25E3E]" />
                <span className="font-medium">{duration}</span>
              </div>
            )}
            <div className="inline-flex items-center gap-1.5 rounded-2xl bg-white border border-[#E8DFD3] px-3.5 py-2">
              <Users className="w-4 h-4 text-[#5A7358]" />
              <span className="font-medium">{servings} pers.</span>
            </div>
            {recipe.sourceUrl && (
              <a
                href={recipe.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-2xl bg-[#F3ECE2] hover:bg-[#EAE0D3] px-3.5 py-2 text-xs font-medium text-[#5D534A]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {extractDomain(recipe.sourceUrl)}
              </a>
            )}
          </div>

          {/* Rating & Cooked Today Strip */}
          {(() => {
            const rMeta = getRecipeMeta(recipe.id);
            const cookedLabel = formatDaysAgoDanish(rMeta.lastCookedAt);
            return (
              <div className="flex flex-wrap items-center gap-3 pt-1 print:hidden">
                <div
                  className="inline-flex items-center gap-1 rounded-full bg-white border border-[#E8DFD3] px-3 py-1.5"
                  aria-label="Bedøm opskrift"
                >
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = (rMeta.rating ?? 0) >= star;
                    return (
                      <button
                        key={star}
                        type="button"
                        onClick={() =>
                          rateRecipe(
                            recipe.id,
                            rMeta.rating === star ? null : star
                          )
                        }
                        aria-label={`Giv ${star} stjerner`}
                        className="p-0.5 transition-transform hover:scale-110"
                      >
                        <Star
                          className={`w-4 h-4 ${
                            active
                              ? "text-[#D49643] fill-[#D49643]"
                              : "text-[#D4C7B7]"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => markRecipeCookedToday(recipe.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors ${
                    cookedLabel === "Lavet i dag"
                      ? "bg-[#ECF2EC] text-[#3F563E] border-[#D3E0D2]"
                      : "bg-white text-[#6E6359] border-[#E8DFD3] hover:border-[#5A7358] hover:text-[#26211D]"
                  }`}
                >
                  <UtensilsCrossed className="w-3.5 h-3.5 text-[#5A7358]" />
                  {cookedLabel || "Markér som lavet i dag"}
                </button>
              </div>
            );
          })()}
        </div>
      </header>

      {/* Kitchen Side-by-Side Layout on Tablet & Desktop */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 items-start">
        {/* LEFT COLUMN: Ingredients + Portion Scaler */}
        <section className="md:col-span-5 md:sticky md:top-20 rounded-3xl bg-white border border-[#E8DFD3] p-5 sm:p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#F3ECE2]">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-[#26211D]">
                Ingredienser
              </h2>
              <p className="text-xs text-[#8E8176]">
                Tryk for at krydse af undervejs
              </p>
            </div>

            {/* Servings Scaler */}
            <div className="flex items-center gap-1.5 bg-[#FAF7F2] border border-[#E8DFD3] rounded-full p-1">
              <button
                type="button"
                aria-label="Færre portioner"
                onClick={() => setServings((s) => Math.max(1, s - 1))}
                className="h-8 w-8 rounded-full bg-white hover:bg-[#F3ECE2] flex items-center justify-center text-[#26211D] shadow-xs"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="min-w-[3.2rem] text-center text-xs font-bold text-[#26211D]">
                {servings} pers.
              </span>
              <button
                type="button"
                aria-label="Flere portioner"
                onClick={() => setServings((s) => Math.min(50, s + 1))}
                className="h-8 w-8 rounded-full bg-white hover:bg-[#F3ECE2] flex items-center justify-center text-[#26211D] shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {servings !== baseServings && (
            <div className="flex items-center justify-between text-xs bg-[#FBF4E5] text-[#7A571F] rounded-xl px-3 py-2">
              <span>Mængder tilpasset fra {baseServings} til {servings} pers.</span>
              <button
                type="button"
                onClick={() => setServings(baseServings)}
                className="inline-flex items-center gap-1 font-semibold underline"
              >
                <RotateCcw className="w-3 h-3" />
                Nulstil
              </button>
            </div>
          )}

          {/* Ingredients List */}
          <div className="space-y-5">
            {groupedIngredients.map(({ group, items }, gIdx) => (
              <div key={gIdx} className="space-y-2">
                {group && (
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#C25E3E] pt-1">
                    {group}
                  </h3>
                )}
                <ul className="space-y-1.5">
                  {items.map((ing) => {
                    const checked = checkedIngredients.has(ing.id);
                    const scaled = scaleAmount(ing.amount, scaleFactor);
                    return (
                      <li key={ing.id}>
                        <button
                          type="button"
                          onClick={() => toggleIngredientCheck(ing.id)}
                          className={`w-full text-left flex items-start gap-3 rounded-xl px-3 py-2.5 transition-colors ${
                            checked
                              ? "bg-[#FAF7F2] text-[#9A8E83]"
                              : "hover:bg-[#FAF7F2] text-[#26211D]"
                          }`}
                        >
                          <span
                            className={`mt-0.5 h-5 w-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                              checked
                                ? "bg-[#5A7358] border-[#5A7358] text-white"
                                : "border-[#D4C7B7] bg-white"
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                          </span>
                          <span
                            className={`text-[15px] leading-snug ${
                              checked ? "line-through" : ""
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

          <button
            type="button"
            onClick={handleSendToShoppingList}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#F3ECE2] hover:bg-[#EAE0D3] text-[#26211D] py-3 px-4 text-sm font-semibold transition-colors"
          >
            <ShoppingBasket className="w-4 h-4 text-[#C25E3E]" />
            {checkedIngredients.size > 0 &&
            checkedIngredients.size < recipe.ingredients.length
              ? `Send ${recipe.ingredients.length - checkedIngredients.size} manglende til indkøbsliste`
              : "Tilføj alle til indkøbsliste"}
          </button>
        </section>

        {/* RIGHT COLUMN: Method Steps + Personal Notes */}
        <div className="md:col-span-7 space-y-6">
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl font-semibold text-[#26211D]">
                Fremgangsmåde
              </h2>
              {recipe.steps.length > 0 && (
                <span className="text-xs font-medium text-[#6E6359] bg-[#F3ECE2] rounded-full px-3 py-1">
                  {checkedSteps.size} af {recipe.steps.length} trin klaret
                </span>
              )}
            </div>

            <ol className="space-y-3">
              {recipe.steps.map((step, idx) => {
                const done = checkedSteps.has(step.id);
                const stepTimers = extractTimersFromText(step.text);
                const stepIngredients = matchIngredientsInStep(
                  step.text,
                  recipe.ingredients,
                  scaleFactor
                );
                return (
                  <li key={step.id}>
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => toggleStepCheck(step.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          toggleStepCheck(step.id);
                        }
                      }}
                      className={`w-full text-left flex gap-4 rounded-2xl border p-4 sm:p-5 transition-all cursor-pointer ${
                        done
                          ? "bg-[#FAF7F2] border-[#EFE7DC] opacity-65"
                          : "bg-white border-[#E8DFD3] shadow-[0_2px_8px_rgba(38,33,29,0.03)] hover:border-[#D8CBB9]"
                      }`}
                    >
                      <span
                        className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 transition-colors ${
                          done
                            ? "bg-[#5A7358] text-white"
                            : "bg-[#F7EAE4] text-[#C25E3E]"
                        }`}
                      >
                        {done ? <Check className="w-4 h-4" strokeWidth={3} /> : idx + 1}
                      </span>
                      <div className="flex-1 space-y-2.5 pt-0.5">
                        <p
                          className={`text-[15.5px] sm:text-base leading-relaxed ${
                            done ? "line-through text-[#7B7066]" : "text-[#26211D]"
                          }`}
                        >
                          {step.text}
                        </p>
                        {stepIngredients.length > 0 && !done && (
                          <div className="flex flex-wrap gap-1.5">
                            {stepIngredients.map((si) => (
                              <span
                                key={si.id}
                                className="inline-flex items-center rounded-full bg-[#ECF2EC] text-[#3F563E] px-2.5 py-0.5 text-[11px] font-semibold"
                              >
                                {si.label}
                              </span>
                            ))}
                          </div>
                        )}
                        {stepTimers.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {stepTimers.map((t) => (
                              <button
                                key={t.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  startTimer(`Trin ${idx + 1}: ${t.label}`, t.seconds);
                                }}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#F3ECE2] hover:bg-[#26211D] text-[#26211D] hover:text-white px-3 py-1.5 text-xs font-semibold transition-colors"
                              >
                                <Timer className="w-3.5 h-3.5 text-[#C25E3E]" />
                                Start timer: {t.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* Personal Notes Card */}
          <section className="rounded-3xl bg-[#FBF6EE] border border-[#E8DFD3] p-5 sm:p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-lg font-semibold text-[#26211D]">
                Egne noter & tips
              </h3>
              {!editingNotes && (
                <button
                  type="button"
                  onClick={() => setEditingNotes(true)}
                  className="text-xs font-semibold text-[#C25E3E] hover:underline"
                >
                  {recipe.notes ? "Redigér" : "+ Tilføj note"}
                </button>
              )}
            </div>

            {editingNotes ? (
              <div className="space-y-2.5">
                <textarea
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Skriv dine egne erfaringer med opskriften..."
                  className="w-full rounded-xl bg-white border border-[#E8DFD3] p-3 text-sm text-[#26211D] focus:outline-none focus:border-[#C25E3E]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setNotesDraft(recipe.notes || "");
                      setEditingNotes(false);
                    }}
                    className="rounded-full px-3.5 py-1.5 text-xs font-medium text-[#6E6359]"
                  >
                    Annuller
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveInlineNotes}
                    className="rounded-full bg-[#C25E3E] text-white px-4 py-1.5 text-xs font-semibold"
                  >
                    Gem note
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-[#5D534A] leading-relaxed">
                {recipe.notes ||
                  "Ingen noter endnu – skriv f.eks. tilpasninger eller serveringstips her."}
              </p>
            )}
          </section>
        </div>
      </div>
      {focusMode && (
        <CookingFocusModal
          recipe={recipe}
          servings={servings}
          checkedIngredients={checkedIngredients}
          onToggleIngredient={toggleIngredientCheck}
          onClose={() => setFocusMode(false)}
        />
      )}

      {showMealPlanModal && (
        <AddToMealPlanModal
          recipe={recipe}
          servings={servings}
          onClose={() => setShowMealPlanModal(false)}
        />
      )}

      {showShareModal && (
        <ShareRecipeModal
          recipe={recipe}
          servings={servings}
          onClose={() => setShowShareModal(false)}
        />
      )}

      {showHelperModal && (
        <KitchenHelperModal
          recipe={recipe}
          servings={servings}
          onSaveNote={async (updatedNotes) => {
            await saveRecipe({ ...recipe, notes: updatedNotes });
            setNotesDraft(updatedNotes);
          }}
          onClose={() => setShowHelperModal(false)}
        />
      )}
    </article>
  );
}
