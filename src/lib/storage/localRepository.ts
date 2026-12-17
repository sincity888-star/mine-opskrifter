import { MealPlanDraft, MealPlanEntry, Recipe, RecipeDraft, ShoppingItem } from "@/types/recipe";
import { generateId } from "@/lib/formatters";
import { SEED_RECIPES } from "@/lib/seedData";

const DB_NAME = "mine-opskrifter-db";
const DB_VERSION = 2;
const RECIPES_STORE = "recipes";
const SHOPPING_STORE = "shopping_items";
const MEAL_PLANS_STORE = "meal_plans";
const SEEDED_FLAG_KEY = "mine-opskrifter-seeded-v1";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB er ikke tilgængelig."));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error ?? new Error("Kunne ikke åbne lokal database."));
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(RECIPES_STORE)) {
        db.createObjectStore(RECIPES_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(SHOPPING_STORE)) {
        db.createObjectStore(SHOPPING_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(MEAL_PLANS_STORE)) {
        db.createObjectStore(MEAL_PLANS_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
  });
}

async function putInStore<T>(storeName: string, value: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteFromStore(storeName: string, key: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function ensureSeeded(): Promise<void> {
  if (typeof window === "undefined") return;
  if (localStorage.getItem(SEEDED_FLAG_KEY) === "true") return;

  const existing = await getAllFromStore<Recipe>(RECIPES_STORE);
  if (existing.length === 0) {
    for (const recipe of SEED_RECIPES) {
      await putInStore(RECIPES_STORE, recipe);
    }
  }
  localStorage.setItem(SEEDED_FLAG_KEY, "true");
}

export const localRepository = {
  async listRecipes(): Promise<Recipe[]> {
    await ensureSeeded();
    const items = await getAllFromStore<Recipe>(RECIPES_STORE);
    return items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  async getRecipe(id: string): Promise<Recipe | null> {
    await ensureSeeded();
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(RECIPES_STORE, "readonly");
      const req = tx.objectStore(RECIPES_STORE).get(id);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => resolve((req.result as Recipe | undefined) ?? null);
    });
  },

  async saveRecipe(draft: RecipeDraft): Promise<Recipe> {
    const now = new Date().toISOString();
    const existing = draft.id ? await this.getRecipe(draft.id) : null;
    const recipe: Recipe = {
      ...draft,
      id: existing?.id ?? draft.id ?? generateId(),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await putInStore(RECIPES_STORE, recipe);
    return recipe;
  },

  async deleteRecipe(id: string): Promise<void> {
    await deleteFromStore(RECIPES_STORE, id);
  },

  async toggleFavorite(id: string): Promise<Recipe | null> {
    const existing = await this.getRecipe(id);
    if (!existing) return null;
    const updated: Recipe = {
      ...existing,
      isFavorite: !existing.isFavorite,
      updatedAt: new Date().toISOString(),
    };
    await putInStore(RECIPES_STORE, updated);
    return updated;
  },

  async listShoppingItems(): Promise<ShoppingItem[]> {
    const items = await getAllFromStore<ShoppingItem>(SHOPPING_STORE);
    return items.sort((a, b) => {
      if (a.checked !== b.checked) return a.checked ? 1 : -1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  },

  async addShoppingItems(
    newItems: Array<Omit<ShoppingItem, "id" | "createdAt" | "checked">>
  ): Promise<ShoppingItem[]> {
    const now = new Date().toISOString();
    const created: ShoppingItem[] = [];
    for (const item of newItems) {
      const record: ShoppingItem = {
        ...item,
        id: generateId(),
        checked: false,
        createdAt: now,
      };
      await putInStore(SHOPPING_STORE, record);
      created.push(record);
    }
    return created;
  },

  async toggleShoppingItem(id: string): Promise<ShoppingItem | null> {
    const all = await getAllFromStore<ShoppingItem>(SHOPPING_STORE);
    const target = all.find((i) => i.id === id);
    if (!target) return null;
    const updated: ShoppingItem = { ...target, checked: !target.checked };
    await putInStore(SHOPPING_STORE, updated);
    return updated;
  },

  async updateShoppingItem(
    id: string,
    patch: { amount?: string; unit?: string; recipeTitle?: string }
  ): Promise<ShoppingItem | null> {
    const all = await getAllFromStore<ShoppingItem>(SHOPPING_STORE);
    const target = all.find((i) => i.id === id);
    if (!target) return null;
    const updated: ShoppingItem = {
      ...target,
      ...(patch.amount !== undefined ? { amount: patch.amount } : {}),
      ...(patch.unit !== undefined ? { unit: patch.unit } : {}),
      ...(patch.recipeTitle !== undefined
        ? { recipeTitle: patch.recipeTitle }
        : {}),
    };
    await putInStore(SHOPPING_STORE, updated);
    return updated;
  },

  async deleteShoppingItem(id: string): Promise<void> {
    await deleteFromStore(SHOPPING_STORE, id);
  },

  async clearCheckedShoppingItems(): Promise<void> {
    const all = await getAllFromStore<ShoppingItem>(SHOPPING_STORE);
    for (const item of all) {
      if (item.checked) {
        await deleteFromStore(SHOPPING_STORE, item.id);
      }
    }
  },

  async restoreSeedRecipes(): Promise<void> {
    for (const recipe of SEED_RECIPES) {
      await putInStore(RECIPES_STORE, recipe);
    }
    localStorage.setItem(SEEDED_FLAG_KEY, "true");
  },

  async importRecipesBulk(recipes: Recipe[]): Promise<number> {
    let count = 0;
    for (const r of recipes) {
      await putInStore(RECIPES_STORE, r);
      count++;
    }
    return count;
  },

  async listMealPlanEntries(): Promise<MealPlanEntry[]> {
    const items = await getAllFromStore<MealPlanEntry>(MEAL_PLANS_STORE);
    return items.sort((a, b) => {
      if (a.planDate !== b.planDate) {
        return a.planDate.localeCompare(b.planDate);
      }
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });
  },

  async saveMealPlanEntry(draft: MealPlanDraft): Promise<MealPlanEntry> {
    const now = new Date().toISOString();
    const all = await getAllFromStore<MealPlanEntry>(MEAL_PLANS_STORE);
    const existing = draft.id ? all.find((e) => e.id === draft.id) : null;
    const entry: MealPlanEntry = {
      ...draft,
      id: existing?.id ?? draft.id ?? generateId(),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await putInStore(MEAL_PLANS_STORE, entry);
    return entry;
  },

  async deleteMealPlanEntry(id: string): Promise<void> {
    await deleteFromStore(MEAL_PLANS_STORE, id);
  },
};
