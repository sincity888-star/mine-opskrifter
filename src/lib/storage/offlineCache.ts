import { Recipe, ShoppingItem } from "@/types/recipe";

const DB_NAME = "mine-opskrifter-offline-v1";
const DB_VERSION = 1;
const STORE_RECIPES = "recipes_mirror";
const STORE_SHOPPING = "shopping_mirror";
const STORE_QUEUE = "offline_queue";

export type OfflineOp =
  | { id: string; type: "toggle_shopping"; itemId: string; createdAt: string }
  | { id: string; type: "delete_shopping"; itemId: string; createdAt: string }
  | {
      id: string;
      type: "add_shopping";
      items: Array<Omit<ShoppingItem, "id" | "createdAt" | "checked">>;
      createdAt: string;
    }
  | { id: string; type: "clear_checked_shopping"; createdAt: string }
  | { id: string; type: "toggle_favorite"; recipeId: string; createdAt: string };

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_RECIPES)) {
        db.createObjectStore(STORE_RECIPES, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_SHOPPING)) {
        db.createObjectStore(STORE_SHOPPING, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
  });
}

async function replaceAllInStore<T>(storeName: string, items: T[]): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      const store = tx.objectStore(storeName);
      store.clear();
      for (const item of items) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore mirror write failures
  }
}

async function readAllFromStore<T>(storeName: string): Promise<T[]> {
  try {
    const db = await openOfflineDb();
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(storeName, "readonly");
      const req = tx.objectStore(storeName).getAll();
      req.onerror = () => reject(req.error);
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
    });
  } catch {
    return [];
  }
}

export async function saveOfflineMirror(
  recipes: Recipe[],
  shoppingItems: ShoppingItem[]
): Promise<void> {
  await Promise.all([
    replaceAllInStore(STORE_RECIPES, recipes),
    replaceAllInStore(STORE_SHOPPING, shoppingItems),
  ]);
}

export async function loadOfflineMirror(): Promise<{
  recipes: Recipe[];
  shoppingItems: ShoppingItem[];
}> {
  const [recipes, shoppingItems] = await Promise.all([
    readAllFromStore<Recipe>(STORE_RECIPES),
    readAllFromStore<ShoppingItem>(STORE_SHOPPING),
  ]);
  recipes.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  shoppingItems.sort((a, b) => {
    if (a.checked !== b.checked) return a.checked ? 1 : -1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
  return { recipes, shoppingItems };
}

export async function enqueueOfflineOp(op: OfflineOp): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, "readwrite");
      tx.objectStore(STORE_QUEUE).put(op);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore queue error
  }
}

export async function listOfflineOps(): Promise<OfflineOp[]> {
  const ops = await readAllFromStore<OfflineOp>(STORE_QUEUE);
  return ops.sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
}

export async function removeOfflineOp(id: string): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, "readwrite");
      tx.objectStore(STORE_QUEUE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}
