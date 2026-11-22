import { RecipeCategory } from "@/types/recipe";

export interface CategoryMeta {
  name: RecipeCategory;
  accent: string;
  bgSoft: string;
  gradient: string;
  emoji: string;
}

export const RECIPE_CATEGORIES: CategoryMeta[] = [
  {
    name: "Aftensmad",
    accent: "#B85334",
    bgSoft: "#F7EAE4",
    gradient: "from-[#E8CFC2] via-[#D9B5A0] to-[#C28D73]",
    emoji: "🍲",
  },
  {
    name: "Hurtigt",
    accent: "#C06B2B",
    bgSoft: "#F8EEE3",
    gradient: "from-[#F0DCC7] via-[#E4C29F] to-[#CFA175]",
    emoji: "⚡",
  },
  {
    name: "Bagning",
    accent: "#9B683B",
    bgSoft: "#F4ECE4",
    gradient: "from-[#E8DACB] via-[#D6BEA4] to-[#BC9A77]",
    emoji: "🥐",
  },
  {
    name: "Frokost",
    accent: "#4E6B50",
    bgSoft: "#E9F0E9",
    gradient: "from-[#D5E2D4] via-[#B8CDB7] to-[#8FA98E]",
    emoji: "🥗",
  },
  {
    name: "Morgenmad",
    accent: "#B17B2B",
    bgSoft: "#F7F1E2",
    gradient: "from-[#EFE3C8] via-[#E2CCA2] to-[#CCA971]",
    emoji: "☕",
  },
  {
    name: "Dessert",
    accent: "#9E4F5E",
    bgSoft: "#F5E9EC",
    gradient: "from-[#ECD4D9] via-[#DBB3BC] to-[#C28B98]",
    emoji: "🍰",
  },
  {
    name: "Tilbehør",
    accent: "#5A7358",
    bgSoft: "#ECF2EC",
    gradient: "from-[#DBE5DA] via-[#C1D2BF] to-[#9AB397]",
    emoji: "🌿",
  },
  {
    name: "Drikke",
    accent: "#5D6B7D",
    bgSoft: "#EAEFF4",
    gradient: "from-[#D6DFE8] via-[#B9C8D7] to-[#92A7BC]",
    emoji: "🫖",
  },
];

export const CATEGORY_NAMES: RecipeCategory[] = RECIPE_CATEGORIES.map((c) => c.name);

export function getCategoryMeta(category: string): CategoryMeta {
  return (
    RECIPE_CATEGORIES.find(
      (c) => c.name.toLowerCase() === category.toLowerCase()
    ) ?? RECIPE_CATEGORIES[0]
  );
}

export function normalizeCategory(input?: string | null): RecipeCategory {
  if (!input) return "Aftensmad";
  const cleaned = input.trim().toLowerCase();
  const exact = RECIPE_CATEGORIES.find((c) => c.name.toLowerCase() === cleaned);
  if (exact) return exact.name;

  if (cleaned.includes("bag") || cleaned.includes("brød") || cleaned.includes("bolle") || cleaned.includes("kage")) {
    return "Bagning";
  }
  if (cleaned.includes("dessert") || cleaned.includes("sød") || cleaned.includes("is")) {
    return "Dessert";
  }
  if (cleaned.includes("morgen") || cleaned.includes("brunch") || cleaned.includes("grød")) {
    return "Morgenmad";
  }
  if (cleaned.includes("frokost") || cleaned.includes("salat") || cleaned.includes("sandwich")) {
    return "Frokost";
  }
  if (cleaned.includes("tilbehør") || cleaned.includes("sauce") || cleaned.includes("dip") || cleaned.includes("dressing")) {
    return "Tilbehør";
  }
  if (cleaned.includes("drik") || cleaned.includes("cocktail") || cleaned.includes("smoothie") || cleaned.includes("kaffe")) {
    return "Drikke";
  }
  if (cleaned.includes("hurtig")) {
    return "Hurtigt";
  }
  return "Aftensmad";
}
