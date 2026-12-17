export interface RecipeMetaEntry {
  rating?: number | null;
  lastCookedAt?: string | null;
}

const META_STORAGE_KEY = "mine-opskrifter-recipe-meta-v1";

export function loadRecipeMetaMap(): Record<string, RecipeMetaEntry> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(META_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, RecipeMetaEntry>) : {};
  } catch {
    return {};
  }
}

export function updateRecipeMeta(
  recipeId: string,
  patch: Partial<RecipeMetaEntry>
): Record<string, RecipeMetaEntry> {
  const map = loadRecipeMetaMap();
  const prev = map[recipeId] ?? {};
  map[recipeId] = { ...prev, ...patch };
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(META_STORAGE_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage quota errors
    }
  }
  return { ...map };
}

export function formatDaysAgoDanish(isoDate?: string | null): string {
  if (!isoDate) return "";
  const then = new Date(isoDate);
  if (Number.isNaN(then.getTime())) return "";
  const now = new Date();
  const diffMs =
    new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() -
    new Date(then.getFullYear(), then.getMonth(), then.getDate()).getTime();
  const days = Math.round(diffMs / 86400000);
  if (days <= 0) return "Lavet i dag";
  if (days === 1) return "Lavet i går";
  if (days < 14) return `Lavet for ${days} dage siden`;
  const weeks = Math.floor(days / 7);
  if (weeks < 8) return `Lavet for ${weeks} uger siden`;
  const months = Math.floor(days / 30);
  return `Lavet for ${months} mdr. siden`;
}
