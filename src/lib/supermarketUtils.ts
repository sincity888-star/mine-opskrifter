export type SupermarketId =
  | "rema1000"
  | "kvickly"
  | "netto"
  | "foetex"
  | "bilka"
  | "lidl";

export interface SupermarketInfo {
  id: SupermarketId;
  name: string;
  shortName: string;
  accent: string;
  bgSoft: string;
  searchUrl: (query: string) => string;
}

export const SUPERMARKETS: SupermarketInfo[] = [
  {
    id: "rema1000",
    name: "REMA 1000",
    shortName: "REMA 1000",
    accent: "#003B73",
    bgSoft: "#E9F0F8",
    searchUrl: (q) =>
      `https://shop.rema1000.dk/soeg?q=${encodeURIComponent(q)}`,
  },
  {
    id: "kvickly",
    name: "Kvickly",
    shortName: "Kvickly",
    accent: "#B01E28",
    bgSoft: "#FAECEE",
    searchUrl: (q) =>
      `https://etilbudsavis.dk/soeg/${encodeURIComponent(q)}`,
  },
  {
    id: "netto",
    name: "Netto",
    shortName: "Netto",
    accent: "#8A6D00",
    bgSoft: "#FDF6DC",
    searchUrl: (q) =>
      `https://etilbudsavis.dk/soeg/${encodeURIComponent(q)}`,
  },
  {
    id: "foetex",
    name: "føtex",
    shortName: "føtex",
    accent: "#0A3A5E",
    bgSoft: "#EAF1F6",
    searchUrl: (q) =>
      `https://www.foetex.dk/soeg/?q=${encodeURIComponent(q)}`,
  },
  {
    id: "bilka",
    name: "Bilka",
    shortName: "Bilka",
    accent: "#005AA0",
    bgSoft: "#E8F2FB",
    searchUrl: (q) =>
      `https://www.bilka.dk/soeg/?q=${encodeURIComponent(q)}`,
  },
  {
    id: "lidl",
    name: "Lidl",
    shortName: "Lidl",
    accent: "#0050AA",
    bgSoft: "#EBF1FA",
    searchUrl: (q) =>
      `https://etilbudsavis.dk/soeg/${encodeURIComponent(q)}`,
  },
];

export function getSupermarketInfo(id: SupermarketId): SupermarketInfo {
  return SUPERMARKETS.find((s) => s.id === id) ?? SUPERMARKETS[0];
}

export interface StoredPriceEntry {
  price: number;
  source: "manual" | "ai";
  updatedAt: string;
}

const SELECTED_STORE_KEY = "mine-opskrifter-supermarket-v1";
const PRICE_BOOK_KEY = "mine-opskrifter-pricebook-v1";

export function getSelectedSupermarket(): SupermarketId {
  if (typeof window === "undefined") return "rema1000";
  const saved = localStorage.getItem(SELECTED_STORE_KEY) as SupermarketId | null;
  if (saved && SUPERMARKETS.some((s) => s.id === saved)) return saved;
  return "rema1000";
}

export function setSelectedSupermarket(id: SupermarketId): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(SELECTED_STORE_KEY, id);
}

export function normalizePriceItemKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/^(frisk|friske|økologisk|økologiske)\s+/i, "");
}

type PriceBookMap = Record<string, StoredPriceEntry>;

export function loadPriceBook(): PriceBookMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(PRICE_BOOK_KEY);
    return raw ? (JSON.parse(raw) as PriceBookMap) : {};
  } catch {
    return {};
  }
}

function savePriceBook(book: PriceBookMap): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PRICE_BOOK_KEY, JSON.stringify(book));
  } catch {
    // Ignore storage quota errors
  }
}

export function makePriceKey(store: SupermarketId, itemName: string): string {
  return `${store}::${normalizePriceItemKey(itemName)}`;
}

export function setStoredItemPrice(
  store: SupermarketId,
  itemName: string,
  price: number,
  source: "manual" | "ai"
): PriceBookMap {
  const book = loadPriceBook();
  const key = makePriceKey(store, itemName);
  if (price > 0) {
    book[key] = {
      price: Math.round(price * 100) / 100,
      source,
      updatedAt: new Date().toISOString(),
    };
  } else {
    delete book[key];
  }
  savePriceBook(book);
  return { ...book };
}

export function bulkMergeAiPrices(
  store: SupermarketId,
  entries: Array<{ name: string; price: number }>
): PriceBookMap {
  const book = loadPriceBook();
  const now = new Date().toISOString();
  for (const entry of entries) {
    if (!(entry.price > 0)) continue;
    const key = makePriceKey(store, entry.name);
    // Never overwrite user's own manual price with an AI estimate
    if (book[key]?.source === "manual") continue;
    book[key] = {
      price: Math.round(entry.price * 100) / 100,
      source: "ai",
      updatedAt: now,
    };
  }
  savePriceBook(book);
  return { ...book };
}

export function formatDkk(amount: number): string {
  return amount.toLocaleString("da-DK", {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}
