"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Recipe, RecipeDraft, ShoppingItem } from "@/types/recipe";
import { getRepository, getStorageMode, StorageMode } from "@/lib/storage";
import { planShoppingMerge } from "@/lib/shoppingUtils";
import { generateId } from "@/lib/formatters";
import { playKitchenChime } from "@/lib/timerUtils";
import {
  enqueueOfflineOp,
  listOfflineOps,
  loadOfflineMirror,
  removeOfflineOp,
  saveOfflineMirror,
} from "@/lib/storage/offlineCache";
import { subscribeToSupabaseChanges } from "@/lib/storage/supabaseRealtime";

export interface ActiveTimer {
  id: string;
  label: string;
  totalSeconds: number;
  remainingSeconds: number;
  running: boolean;
  finished: boolean;
}

interface ToastMessage {
  id: number;
  text: string;
  tone?: "success" | "info" | "error";
}

interface AppContextValue {
  recipes: Recipe[];
  shoppingItems: ShoppingItem[];
  loading: boolean;
  storageMode: StorageMode;
  isOnline: boolean;
  pendingSyncCount: number;
  uncheckedShoppingCount: number;
  timers: ActiveTimer[];
  startTimer: (label: string, seconds: number) => void;
  toggleTimerPause: (id: string) => void;
  adjustTimer: (id: string, deltaSeconds: number) => void;
  removeTimer: (id: string) => void;
  refreshAll: () => Promise<void>;
  saveRecipe: (draft: RecipeDraft) => Promise<Recipe>;
  deleteRecipe: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
  addShoppingItems: (
    items: Array<Omit<ShoppingItem, "id" | "createdAt" | "checked">>
  ) => Promise<{ added: number; merged: number }>;
  consolidateShoppingList: () => Promise<number>;
  toggleShoppingItem: (id: string) => Promise<void>;
  deleteShoppingItem: (id: string) => Promise<void>;
  clearCheckedShoppingItems: () => Promise<void>;
  restoreSeedRecipes: () => Promise<void>;
  importRecipesBulk: (recipes: Recipe[]) => Promise<number>;
  showToast: (text: string, tone?: ToastMessage["tone"]) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [shoppingItems, setShoppingItems] = useState<ShoppingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [timers, setTimers] = useState<ActiveTimer[]>([]);
  const [isOnline, setIsOnline] = useState(true);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const storageMode = getStorageMode();

  const showToast = useCallback(
    (text: string, tone: ToastMessage["tone"] = "success") => {
      const id = Date.now();
      setToast({ id, text, tone });
      window.setTimeout(() => {
        setToast((curr) => (curr?.id === id ? null : curr));
      }, 3200);
    },
    []
  );

  // Kitchen countdown tick
  useEffect(() => {
    const hasRunning = timers.some((t) => t.running && !t.finished);
    if (!hasRunning) return;

    const interval = window.setInterval(() => {
      let anyJustFinished = false;
      setTimers((prev) =>
        prev.map((t) => {
          if (!t.running || t.finished) return t;
          const nextRemaining = t.remainingSeconds - 1;
          if (nextRemaining <= 0) {
            anyJustFinished = true;
            return { ...t, remainingSeconds: 0, running: false, finished: true };
          }
          return { ...t, remainingSeconds: nextRemaining };
        })
      );
      if (anyJustFinished) {
        playKitchenChime();
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [timers]);

  const startTimer = useCallback(
    (label: string, seconds: number) => {
      const id = generateId();
      setTimers((prev) => [
        ...prev,
        {
          id,
          label,
          totalSeconds: seconds,
          remainingSeconds: seconds,
          running: true,
          finished: false,
        },
      ]);
      showToast(`Timer startet: ${label}`, "info");
    },
    [showToast]
  );

  const toggleTimerPause = useCallback((id: string) => {
    setTimers((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              running: t.finished ? false : !t.running,
            }
          : t
      )
    );
  }, []);

  const adjustTimer = useCallback((id: string, deltaSeconds: number) => {
    setTimers((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const next = Math.max(10, t.remainingSeconds + deltaSeconds);
        return {
          ...t,
          remainingSeconds: next,
          totalSeconds: Math.max(t.totalSeconds, next),
          finished: false,
          running: true,
        };
      })
    );
  }, []);

  const removeTimer = useCallback((id: string) => {
    setTimers((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const repo = getRepository();
      const [r, s] = await Promise.all([
        repo.listRecipes(),
        repo.listShoppingItems(),
      ]);
      setRecipes(r);
      setShoppingItems(s);
      void saveOfflineMirror(r, s);
    } catch (err) {
      console.warn("Falling back to offline mirror:", err);
      const mirror = await loadOfflineMirror();
      if (mirror.recipes.length > 0 || mirror.shoppingItems.length > 0) {
        setRecipes(mirror.recipes);
        setShoppingItems(mirror.shoppingItems);
      } else {
        showToast("Kunne ikke hente dine opskrifter.", "error");
      }
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const flushOfflineQueue = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    const ops = await listOfflineOps();
    setPendingSyncCount(ops.length);
    if (ops.length === 0) return;

    const repo = getRepository();
    let syncedAny = false;
    for (const op of ops) {
      try {
        if (op.type === "toggle_shopping") {
          await repo.toggleShoppingItem(op.itemId);
        } else if (op.type === "delete_shopping") {
          await repo.deleteShoppingItem(op.itemId);
        } else if (op.type === "clear_checked_shopping") {
          await repo.clearCheckedShoppingItems();
        } else if (op.type === "add_shopping") {
          await repo.addShoppingItems(op.items);
        } else if (op.type === "toggle_favorite") {
          await repo.toggleFavorite(op.recipeId);
        }
        await removeOfflineOp(op.id);
        syncedAny = true;
      } catch {
        break;
      }
    }
    const remaining = await listOfflineOps();
    setPendingSyncCount(remaining.length);
    if (syncedAny) {
      await refreshAll();
      if (remaining.length === 0) {
        showToast("Offline-ændringer synkroniseret til skyen!");
      }
    }
  }, [refreshAll, showToast]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsOnline(navigator.onLine);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const handleOnline = () => {
      setIsOnline(true);
      void flushOfflineQueue().then(() => refreshAll());
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        void flushOfflineQueue().then(() => refreshAll());
      }
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("visibilitychange", handleVisibility);

    void listOfflineOps().then((ops) => setPendingSyncCount(ops.length));
    void flushOfflineQueue().then(() => refreshAll());

    const unsubscribeRealtime = subscribeToSupabaseChanges(() => {
      void refreshAll();
    });

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("visibilitychange", handleVisibility);
      unsubscribeRealtime();
    };
  }, [flushOfflineQueue, refreshAll]);

  const saveRecipe = useCallback(
    async (draft: RecipeDraft) => {
      const repo = getRepository();
      const saved = await repo.saveRecipe(draft);
      setRecipes((prev) => {
        const exists = prev.some((r) => r.id === saved.id);
        if (exists) {
          return prev.map((r) => (r.id === saved.id ? saved : r));
        }
        return [saved, ...prev];
      });
      return saved;
    },
    []
  );

  const deleteRecipe = useCallback(async (id: string) => {
    const repo = getRepository();
    await repo.deleteRecipe(id);
    setRecipes((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const toggleFavorite = useCallback(
    async (id: string) => {
      const repo = getRepository();
      const nextRecipes = recipes.map((r) =>
        r.id === id ? { ...r, isFavorite: !r.isFavorite } : r
      );
      setRecipes(nextRecipes);
      void saveOfflineMirror(nextRecipes, shoppingItems);
      try {
        const updated = await repo.toggleFavorite(id);
        if (updated) {
          setRecipes((prev) => prev.map((r) => (r.id === id ? updated : r)));
        }
      } catch {
        await enqueueOfflineOp({
          id: generateId(),
          type: "toggle_favorite",
          recipeId: id,
          createdAt: new Date().toISOString(),
        });
        setPendingSyncCount((c) => c + 1);
      }
    },
    [recipes, shoppingItems]
  );

  const addShoppingItems = useCallback(
    async (items: Array<Omit<ShoppingItem, "id" | "createdAt" | "checked">>) => {
      if (items.length === 0) return { added: 0, merged: 0 };
      const repo = getRepository();
      const plan = planShoppingMerge(shoppingItems, items);

      try {
        const updatedRecords: ShoppingItem[] = [];
        for (const patch of plan.toUpdate) {
          const res = await repo.updateShoppingItem(patch.id, {
            amount: patch.amount,
            unit: patch.unit,
            recipeTitle: patch.recipeTitle,
          });
          if (res) updatedRecords.push(res);
        }

        const created =
          plan.toCreate.length > 0
            ? await repo.addShoppingItems(plan.toCreate)
            : [];

        setShoppingItems((prev) => {
          const next = prev.map((existing) => {
            const match = updatedRecords.find((u) => u.id === existing.id);
            return match ?? existing;
          });
          const combined = [...created, ...next];
          void saveOfflineMirror(recipes, combined);
          return combined;
        });

        return { added: created.length, merged: updatedRecords.length };
      } catch {
        // Offline fallback: update local state + mirror + queue for sync
        const now = new Date().toISOString();
        const optimisticCreated: ShoppingItem[] = plan.toCreate.map((c) => ({
          ...c,
          id: generateId(),
          checked: false,
          createdAt: now,
        }));
        const nextList = [
          ...optimisticCreated,
          ...shoppingItems.map((ex) => {
            const p = plan.toUpdate.find((u) => u.id === ex.id);
            return p ? { ...ex, ...p } : ex;
          }),
        ];
        setShoppingItems(nextList);
        void saveOfflineMirror(recipes, nextList);
        await enqueueOfflineOp({
          id: generateId(),
          type: "add_shopping",
          items,
          createdAt: now,
        });
        setPendingSyncCount((c) => c + 1);
        return {
          added: plan.toCreate.length,
          merged: plan.toUpdate.length,
        };
      }
    },
    [shoppingItems, recipes]
  );

  const consolidateShoppingList = useCallback(async () => {
    const unchecked = shoppingItems.filter((i) => !i.checked);
    if (unchecked.length < 2) return 0;

    const repo = getRepository();
    const keepList: ShoppingItem[] = [];
    const toDeleteIds: string[] = [];
    const patches = new Map<
      string,
      { amount: string; unit: string; recipeTitle?: string }
    >();

    for (const item of unchecked) {
      const plan = planShoppingMerge(keepList, [
        {
          name: item.name,
          amount: item.amount,
          unit: item.unit,
          recipeId: item.recipeId,
          recipeTitle: item.recipeTitle,
        },
      ]);

      if (plan.toUpdate.length > 0) {
        const u = plan.toUpdate[0];
        const target = keepList.find((k) => k.id === u.id);
        if (target) {
          target.amount = u.amount;
          target.unit = u.unit;
          target.recipeTitle = u.recipeTitle;
        }
        patches.set(u.id, {
          amount: u.amount,
          unit: u.unit,
          recipeTitle: u.recipeTitle,
        });
        toDeleteIds.push(item.id);
      } else {
        keepList.push({ ...item });
      }
    }

    for (const [id, patch] of patches.entries()) {
      await repo.updateShoppingItem(id, patch);
    }
    for (const id of toDeleteIds) {
      await repo.deleteShoppingItem(id);
    }

    if (toDeleteIds.length > 0) {
      await refreshAll();
    }
    return toDeleteIds.length;
  }, [shoppingItems, refreshAll]);

  const toggleShoppingItem = useCallback(
    async (id: string) => {
      const repo = getRepository();
      const nextList = shoppingItems
        .map((item) =>
          item.id === id ? { ...item, checked: !item.checked } : item
        )
        .sort((a, b) => Number(a.checked) - Number(b.checked));
      setShoppingItems(nextList);
      void saveOfflineMirror(recipes, nextList);
      try {
        await repo.toggleShoppingItem(id);
      } catch {
        await enqueueOfflineOp({
          id: generateId(),
          type: "toggle_shopping",
          itemId: id,
          createdAt: new Date().toISOString(),
        });
        setPendingSyncCount((c) => c + 1);
      }
    },
    [shoppingItems, recipes]
  );

  const deleteShoppingItem = useCallback(
    async (id: string) => {
      const repo = getRepository();
      const nextList = shoppingItems.filter((i) => i.id !== id);
      setShoppingItems(nextList);
      void saveOfflineMirror(recipes, nextList);
      try {
        await repo.deleteShoppingItem(id);
      } catch {
        await enqueueOfflineOp({
          id: generateId(),
          type: "delete_shopping",
          itemId: id,
          createdAt: new Date().toISOString(),
        });
        setPendingSyncCount((c) => c + 1);
      }
    },
    [shoppingItems, recipes]
  );

  const clearCheckedShoppingItems = useCallback(async () => {
    const repo = getRepository();
    const nextList = shoppingItems.filter((i) => !i.checked);
    setShoppingItems(nextList);
    void saveOfflineMirror(recipes, nextList);
    try {
      await repo.clearCheckedShoppingItems();
    } catch {
      await enqueueOfflineOp({
        id: generateId(),
        type: "clear_checked_shopping",
        createdAt: new Date().toISOString(),
      });
      setPendingSyncCount((c) => c + 1);
    }
  }, [shoppingItems, recipes]);

  const restoreSeedRecipes = useCallback(async () => {
    const repo = getRepository();
    await repo.restoreSeedRecipes();
    await refreshAll();
  }, [refreshAll]);

  const importRecipesBulk = useCallback(
    async (imported: Recipe[]) => {
      const repo = getRepository();
      const count = await repo.importRecipesBulk(imported);
      await refreshAll();
      return count;
    },
    [refreshAll]
  );

  const uncheckedShoppingCount = useMemo(
    () => shoppingItems.filter((item) => !item.checked).length,
    [shoppingItems]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      recipes,
      shoppingItems,
      loading,
      storageMode,
      isOnline,
      pendingSyncCount,
      uncheckedShoppingCount,
      timers,
      startTimer,
      toggleTimerPause,
      adjustTimer,
      removeTimer,
      refreshAll,
      saveRecipe,
      deleteRecipe,
      toggleFavorite,
      addShoppingItems,
      consolidateShoppingList,
      toggleShoppingItem,
      deleteShoppingItem,
      clearCheckedShoppingItems,
      restoreSeedRecipes,
      importRecipesBulk,
      showToast,
    }),
    [
      recipes,
      shoppingItems,
      loading,
      storageMode,
      isOnline,
      pendingSyncCount,
      uncheckedShoppingCount,
      timers,
      startTimer,
      toggleTimerPause,
      adjustTimer,
      removeTimer,
      refreshAll,
      saveRecipe,
      deleteRecipe,
      toggleFavorite,
      addShoppingItems,
      consolidateShoppingList,
      toggleShoppingItem,
      deleteShoppingItem,
      clearCheckedShoppingItems,
      restoreSeedRecipes,
      importRecipesBulk,
      showToast,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 px-4 w-full max-w-md pointer-events-none"
        >
          <div
            className={`mx-auto w-fit max-w-full rounded-full px-5 py-2.5 text-sm font-medium shadow-lg backdrop-blur-md transition-all ${
              toast.tone === "error"
                ? "bg-[#9E3A2B] text-white"
                : toast.tone === "info"
                  ? "bg-[#26211D] text-[#FAF7F2]"
                  : "bg-[#5A7358] text-white"
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProvider");
  }
  return ctx;
}
