import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { MealPlanDraft, MealPlanEntry, Recipe, RecipeDraft, ShoppingItem } from "@/types/recipe";
import { normalizeCategory } from "@/lib/categories";
import { generateId } from "@/lib/formatters";
import { SEED_RECIPES } from "@/lib/seedData";
import { getClientHouseholdId } from "@/lib/auth";
import { uploadRecipeImageIfCloud } from "./imageStorage";

let cachedClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  );
}

function getSupabase(): SupabaseClient {
  if (!cachedClient) {
    cachedClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
  }
  return cachedClient;
}

interface RecipeRow {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  category: string;
  tags: string[] | null;
  prep_minutes: number | null;
  cook_minutes: number | null;
  servings: number;
  ingredients: Recipe["ingredients"] | null;
  steps: Recipe["steps"] | null;
  notes: string | null;
  source_url: string | null;
  source_type: Recipe["sourceType"] | null;
  is_favorite: boolean | null;
  created_at: string;
  updated_at: string;
}

interface ShoppingRow {
  id: string;
  name: string;
  amount: string | null;
  unit: string | null;
  recipe_id: string | null;
  recipe_title: string | null;
  checked: boolean;
  created_at: string;
}

interface MealPlanRow {
  id: string;
  plan_date: string;
  recipe_id: string | null;
  custom_title: string | null;
  servings: number;
  sort_order: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export class MissingMealPlansTableError extends Error {
  constructor() {
    super("Tabel 'meal_plans' mangler i Supabase. Kør supabase/schema.sql i SQL Editor.");
    this.name = "MissingMealPlansTableError";
  }
}

function isMissingTableErr(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const msg = (err.message ?? "").toLowerCase();
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the table")
  );
}

function rowToRecipe(row: RecipeRow): Recipe {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    imageUrl: row.image_url ?? "",
    category: normalizeCategory(row.category),
    tags: row.tags ?? [],
    prepMinutes: row.prep_minutes,
    cookMinutes: row.cook_minutes,
    servings: row.servings ?? 4,
    ingredients: Array.isArray(row.ingredients) ? row.ingredients : [],
    steps: Array.isArray(row.steps) ? row.steps : [],
    notes: row.notes ?? "",
    sourceUrl: row.source_url ?? "",
    sourceType: row.source_type ?? "manual",
    isFavorite: Boolean(row.is_favorite),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToShoppingItem(row: ShoppingRow): ShoppingItem {
  return {
    id: row.id,
    name: row.name,
    amount: row.amount ?? "",
    unit: row.unit ?? "",
    recipeId: row.recipe_id ?? undefined,
    recipeTitle: row.recipe_title ?? undefined,
    checked: Boolean(row.checked),
    createdAt: row.created_at,
  };
}

function rowToMealPlan(row: MealPlanRow): MealPlanEntry {
  return {
    id: row.id,
    planDate: row.plan_date,
    recipeId: row.recipe_id,
    customTitle: row.custom_title ?? "",
    servings: row.servings ?? 4,
    sortOrder: row.sort_order ?? 0,
    notes: row.notes ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const supabaseRepository = {
  async listRecipes(): Promise<Recipe[]> {
    const supabase = getSupabase();
    const householdId = getClientHouseholdId();
    let query = supabase
      .from("recipes")
      .select("*")
      .order("created_at", { ascending: false });
    if (householdId) {
      query = query.eq("household_id", householdId);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return ((data as RecipeRow[]) ?? []).map(rowToRecipe);
  },

  async getRecipe(id: string): Promise<Recipe | null> {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("recipes")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? rowToRecipe(data as RecipeRow) : null;
  },

  async saveRecipe(draft: RecipeDraft): Promise<Recipe> {
    const supabase = getSupabase();
    const householdId = getClientHouseholdId();
    const id = draft.id ?? generateId();
    const finalImageUrl = await uploadRecipeImageIfCloud(draft.imageUrl, id);
    const payload: Record<string, unknown> = {
      id,
      title: draft.title,
      description: draft.description,
      image_url: finalImageUrl,
      category: draft.category,
      tags: draft.tags,
      prep_minutes: draft.prepMinutes,
      cook_minutes: draft.cookMinutes,
      servings: draft.servings,
      ingredients: draft.ingredients,
      steps: draft.steps,
      notes: draft.notes,
      source_url: draft.sourceUrl,
      source_type: draft.sourceType,
      is_favorite: draft.isFavorite,
    };
    if (householdId) {
      payload.household_id = householdId;
    }

    const { data, error } = await supabase
      .from("recipes")
      .upsert(payload, { onConflict: "id" })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return rowToRecipe(data as RecipeRow);
  },

  async deleteRecipe(id: string): Promise<void> {
    const supabase = getSupabase();
    const householdId = getClientHouseholdId();
    let query = supabase.from("recipes").delete().eq("id", id);
    if (householdId) {
      query = query.eq("household_id", householdId);
    }
    const { error } = await query;
    if (error) throw new Error(error.message);
  },

  async toggleFavorite(id: string): Promise<Recipe | null> {
    const existing = await this.getRecipe(id);
    if (!existing) return null;
    const supabase = getSupabase();
    const householdId = getClientHouseholdId();
    let query = supabase
      .from("recipes")
      .update({ is_favorite: !existing.isFavorite })
      .eq("id", id);
    if (householdId) {
      query = query.eq("household_id", householdId);
    }
    const { data, error } = await query.select("*").single();
    if (error) throw new Error(error.message);
    return rowToRecipe(data as RecipeRow);
  },

  async listShoppingItems(): Promise<ShoppingItem[]> {
    const supabase = getSupabase();
    const householdId = getClientHouseholdId();
    let query = supabase
      .from("shopping_items")
      .select("*")
      .order("checked", { ascending: true })
      .order("created_at", { ascending: false });
    if (householdId) {
      query = query.eq("household_id", householdId);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return ((data as ShoppingRow[]) ?? []).map(rowToShoppingItem);
  },

  async addShoppingItems(
    newItems: Array<Omit<ShoppingItem, "id" | "createdAt" | "checked">>
  ): Promise<ShoppingItem[]> {
    const supabase = getSupabase();
    const householdId = getClientHouseholdId();
    const rows = newItems.map((item) => ({
      id: generateId(),
      ...(householdId ? { household_id: householdId } : {}),
      name: item.name,
      amount: item.amount,
      unit: item.unit,
      recipe_id: item.recipeId ?? null,
      recipe_title: item.recipeTitle ?? "",
      checked: false,
    }));
    const { data, error } = await supabase
      .from("shopping_items")
      .insert(rows)
      .select("*");
    if (error) throw new Error(error.message);
    return ((data as ShoppingRow[]) ?? []).map(rowToShoppingItem);
  },

  async toggleShoppingItem(id: string): Promise<ShoppingItem | null> {
    const supabase = getSupabase();
    const householdId = getClientHouseholdId();
    let fetchQuery = supabase
      .from("shopping_items")
      .select("*")
      .eq("id", id);
    if (householdId) {
      fetchQuery = fetchQuery.eq("household_id", householdId);
    }
    const { data: current, error: fetchErr } = await fetchQuery.maybeSingle();
    if (fetchErr) throw new Error(fetchErr.message);
    if (!current) return null;

    let updateQuery = supabase
      .from("shopping_items")
      .update({ checked: !(current as ShoppingRow).checked })
      .eq("id", id);
    if (householdId) {
      updateQuery = updateQuery.eq("household_id", householdId);
    }
    const { data, error } = await updateQuery.select("*").single();
    if (error) throw new Error(error.message);
    return rowToShoppingItem(data as ShoppingRow);
  },

  async updateShoppingItem(
    id: string,
    patch: { amount?: string; unit?: string; recipeTitle?: string }
  ): Promise<ShoppingItem | null> {
    const supabase = getSupabase();
    const householdId = getClientHouseholdId();
    const updatePayload: Record<string, string> = {};
    if (patch.amount !== undefined) updatePayload.amount = patch.amount;
    if (patch.unit !== undefined) updatePayload.unit = patch.unit;
    if (patch.recipeTitle !== undefined) {
      updatePayload.recipe_title = patch.recipeTitle;
    }
    let query = supabase
      .from("shopping_items")
      .update(updatePayload)
      .eq("id", id);
    if (householdId) {
      query = query.eq("household_id", householdId);
    }
    const { data, error } = await query.select("*").maybeSingle();
    if (error) throw new Error(error.message);
    return data ? rowToShoppingItem(data as ShoppingRow) : null;
  },

  async deleteShoppingItem(id: string): Promise<void> {
    const supabase = getSupabase();
    const householdId = getClientHouseholdId();
    let query = supabase.from("shopping_items").delete().eq("id", id);
    if (householdId) {
      query = query.eq("household_id", householdId);
    }
    const { error } = await query;
    if (error) throw new Error(error.message);
  },

  async clearCheckedShoppingItems(): Promise<void> {
    const supabase = getSupabase();
    const householdId = getClientHouseholdId();
    let query = supabase
      .from("shopping_items")
      .delete()
      .eq("checked", true);
    if (householdId) {
      query = query.eq("household_id", householdId);
    }
    const { error } = await query;
    if (error) throw new Error(error.message);
  },

  async restoreSeedRecipes(): Promise<void> {
    const householdId = getClientHouseholdId();
    for (const recipe of SEED_RECIPES) {
      await this.saveRecipe(
        householdId ? { ...recipe, id: generateId() } : recipe
      );
    }
  },

  async importRecipesBulk(recipes: Recipe[]): Promise<number> {
    const householdId = getClientHouseholdId();
    let count = 0;
    for (const r of recipes) {
      await this.saveRecipe(householdId ? { ...r, id: generateId() } : r);
      count++;
    }
    return count;
  },

  async listMealPlanEntries(): Promise<MealPlanEntry[]> {
    const supabase = getSupabase();
    const householdId = getClientHouseholdId();
    let query = supabase
      .from("meal_plans")
      .select("*")
      .order("plan_date", { ascending: true })
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (householdId) {
      query = query.eq("household_id", householdId);
    }
    const { data, error } = await query;
    if (error) {
      if (isMissingTableErr(error)) {
        throw new MissingMealPlansTableError();
      }
      throw new Error(error.message);
    }
    return ((data as MealPlanRow[]) ?? []).map(rowToMealPlan);
  },

  async saveMealPlanEntry(draft: MealPlanDraft): Promise<MealPlanEntry> {
    const supabase = getSupabase();
    const householdId = getClientHouseholdId();
    const id = draft.id ?? generateId();
    const payload: Record<string, unknown> = {
      id,
      plan_date: draft.planDate,
      recipe_id: draft.recipeId,
      custom_title: draft.customTitle,
      servings: draft.servings,
      sort_order: draft.sortOrder,
      notes: draft.notes,
    };
    if (householdId) {
      payload.household_id = householdId;
    }
    const { data, error } = await supabase
      .from("meal_plans")
      .upsert(payload, { onConflict: "id" })
      .select("*")
      .single();
    if (error) {
      if (isMissingTableErr(error)) {
        throw new MissingMealPlansTableError();
      }
      throw new Error(error.message);
    }
    return rowToMealPlan(data as MealPlanRow);
  },

  async deleteMealPlanEntry(id: string): Promise<void> {
    const supabase = getSupabase();
    const householdId = getClientHouseholdId();
    let query = supabase.from("meal_plans").delete().eq("id", id);
    if (householdId) {
      query = query.eq("household_id", householdId);
    }
    const { error } = await query;
    if (error) {
      if (isMissingTableErr(error)) {
        throw new MissingMealPlansTableError();
      }
      throw new Error(error.message);
    }
  },
};
