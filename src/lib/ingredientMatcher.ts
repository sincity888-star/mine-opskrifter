import { RecipeIngredient } from "@/types/recipe";
import { scaleAmount } from "./formatters";

export interface MatchedStepIngredient {
  id: string;
  label: string; // e.g. "3 spsk hvedemel"
  name: string;
}

const STOP_WORDS = new Set([
  "frisk",
  "friske",
  "hakket",
  "finthakket",
  "fintrevet",
  "groftrevet",
  "revet",
  "skivet",
  "stødt",
  "blødt",
  "koldt",
  "varmt",
  "lunken",
  "økologisk",
  "god",
  "lidt",
  "efter",
  "smag",
  "eller",
  "og",
  "med",
  "i",
  "til",
  "af",
  "tern",
  "skiver",
  "blandede",
]);

function extractKeywords(ingredientName: string): string[] {
  const cleaned = ingredientName
    .toLowerCase()
    .replace(/[(),.]/g, " ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  return cleaned;
}

/**
 * Matches ingredients from the recipe against a single step's text and returns
 * compact scaled chips (e.g. "1,5 dl piskefløde") so the cook doesn't have to scroll up.
 */
export function matchIngredientsInStep(
  stepText: string,
  ingredients: RecipeIngredient[],
  scaleFactor: number
): MatchedStepIngredient[] {
  const lowerStep = stepText.toLowerCase();
  const matched: MatchedStepIngredient[] = [];
  const seenIds = new Set<string>();

  for (const ing of ingredients) {
    if (seenIds.has(ing.id)) continue;
    const keywords = extractKeywords(ing.name);
    if (keywords.length === 0) continue;

    // Match if any meaningful keyword (or its plural/stem prefix >= 4 chars) appears in the step
    const hit = keywords.some((kw) => {
      if (lowerStep.includes(kw)) return true;
      if (kw.length >= 5 && lowerStep.includes(kw.slice(0, -1))) return true;
      return false;
    });

    if (hit) {
      seenIds.add(ing.id);
      const scaled = scaleAmount(ing.amount, scaleFactor);
      const qty = [scaled, ing.unit].filter(Boolean).join(" ");
      matched.push({
        id: ing.id,
        label: qty ? `${qty} ${ing.name}` : ing.name,
        name: ing.name,
      });
    }
  }

  return matched.slice(0, 6);
}
