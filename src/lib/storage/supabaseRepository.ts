import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { Recipe, RecipeDraft, ShoppingItem } from "@/types/recipe";
import { normalizeCategory } from "@/lib/categories";
import { generateId } from "@/lib/formatters";
import { SEED_RECIPES } from "@/lib/seedData";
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

export const supabaseRepository = {
  async listRecipes(): Promise<Recipe[]> {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("recipes")
      .select("*")
      .order("created_at", { ascending: false });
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
    const id = draft.id ?? generateId();
    const finalImageUrl = await uploadRecipeImageIfCloud(draft.imageUrl, id);
    const payload = {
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
    const { error } = await supabase.from("recipes").delete().eq("id", id);
    if (error) throw new Error(error.message);
  },

  async toggleFavorite(id: string): Promise<Recipe | null> {
    const existing = await this.getRecipe(id);
    if (!existing) return null;
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("recipes")
      .update({ is_favorite: !existing.isFavorite })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return rowToRecipe(data as RecipeRow);
  },

  async listShoppingItems(): Promise<ShoppingItem[]> {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("shopping_items")
      .select("*")
      .order("checked", { ascending: true })
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return ((data as ShoppingRow[]) ?? []).map(rowToShoppingItem);
  },

  async addShoppingItems(
    newItems: Array<Omit<ShoppingItem, "id" | "createdAt" | "checked">>
  ): Promise<ShoppingItem[]> {
    const supabase = getSupabase();
    const rows = newItems.map((item) => ({
      id: generateId(),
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
    const { data: current, error: fetchErr } = await supabase
      .from("shopping_items")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (fetchErr) throw new Error(fetchErr.message);
    if (!current) return null;

    const { data, error } = await supabase
      .from("shopping_items")
      .update({ checked: !(current as ShoppingRow).checked })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return rowToShoppingItem(data as ShoppingRow);
  },

  async updateShoppingItem(
    id: string,
    patch: { amount?: string; unit?: string; recipeTitle?: string }
  ): Promise<ShoppingItem | null> {
    const supabase = getSupabase();
    const updatePayload: Record<string, string> = {};
    if (patch.amount !== undefined) updatePayload.amount = patch.amount;
    if (patch.unit !== undefined) updatePayload.unit = patch.unit;
    if (patch.recipeTitle !== undefined) {
      updatePayload.recipe_title = patch.recipeTitle;
    }
    const { data, error } = await supabase
      .from("shopping_items")
      .update(updatePayload)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? rowToShoppingItem(data as ShoppingRow) : null;
  },

  async deleteShoppingItem(id: string): Promise<void> {
    const supabase = getSupabase();
    const { error } = await supabase.from("shopping_items").delete().eq("id", id);
    if (error) throw new Error(error.message);
  },

  async clearCheckedShoppingItems(): Promise<void> {
    const supabase = getSupabase();
    const { error } = await supabase
      .from("shopping_items")
      .delete()
      .eq("checked", true);
    if (error) throw new Error(error.message);
  },

  async restoreSeedRecipes(): Promise<void> {
    for (const recipe of SEED_RECIPES) {
      await this.saveRecipe(recipe);
    }
  },

  async importRecipesBulk(recipes: Recipe[]): Promise<number> {
    let count = 0;
    for (const r of recipes) {
      await this.saveRecipe(r);
      count++;
    }
    return count;
  },
};
