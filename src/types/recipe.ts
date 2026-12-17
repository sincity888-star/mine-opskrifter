export type RecipeCategory =
  | "Aftensmad"
  | "Frokost"
  | "Morgenmad"
  | "Bagning"
  | "Dessert"
  | "Tilbehør"
  | "Hurtigt"
  | "Drikke";

export type RecipeSourceType = "link" | "screenshot" | "manual";

export interface RecipeIngredient {
  id: string;
  amount: string;
  unit: string;
  name: string;
  group?: string;
}

export interface RecipeStep {
  id: string;
  text: string;
}

export interface Recipe {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  category: RecipeCategory;
  tags: string[];
  prepMinutes: number | null;
  cookMinutes: number | null;
  servings: number;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  notes: string;
  sourceUrl: string;
  sourceType: RecipeSourceType;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export type RecipeDraft = Omit<Recipe, "id" | "createdAt" | "updatedAt"> & {
  id?: string;
};

export interface ShoppingItem {
  id: string;
  name: string;
  amount: string;
  unit: string;
  recipeId?: string;
  recipeTitle?: string;
  checked: boolean;
  createdAt: string;
}

export interface ImportApiResponse {
  draft: RecipeDraft;
  detectedLanguage?: string;
  translated?: boolean;
  convertedUnits?: boolean;
  usedAi?: boolean;
  warning?: string;
}

export interface MealPlanEntry {
  id: string;
  planDate: string; // "YYYY-MM-DD"
  recipeId: string | null;
  customTitle: string;
  servings: number;
  sortOrder: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type MealPlanDraft = Omit<
  MealPlanEntry,
  "id" | "createdAt" | "updatedAt"
> & {
  id?: string;
};
