import { ShoppingItem } from "@/types/recipe";

export type SupermarketAisle =
  | "Frugt & Grønt"
  | "Kød & Fisk"
  | "Mejeri & Æg"
  | "Brød & Bagværk"
  | "Kolonial & Krydderier"
  | "Frost & Øvrige";

export const AISLE_ORDER: SupermarketAisle[] = [
  "Frugt & Grønt",
  "Brød & Bagværk",
  "Kød & Fisk",
  "Mejeri & Æg",
  "Kolonial & Krydderier",
  "Frost & Øvrige",
];

export const AISLE_META: Record<
  SupermarketAisle,
  { emoji: string; accent: string; bgSoft: string }
> = {
  "Frugt & Grønt": { emoji: "🥬", accent: "#4E6B50", bgSoft: "#E9F0E9" },
  "Brød & Bagværk": { emoji: "🥖", accent: "#9B683B", bgSoft: "#F4ECE4" },
  "Kød & Fisk": { emoji: "🥩", accent: "#A34535", bgSoft: "#F7EAE7" },
  "Mejeri & Æg": { emoji: "🧈", accent: "#B17B2B", bgSoft: "#F7F1E2" },
  "Kolonial & Krydderier": {
    emoji: "🫙",
    accent: "#7B6148",
    bgSoft: "#F3ECE2",
  },
  "Frost & Øvrige": { emoji: "❄️", accent: "#5D6B7D", bgSoft: "#EAEFF4" },
};

const AISLE_KEYWORDS: Array<{ aisle: SupermarketAisle; words: string[] }> = [
  {
    aisle: "Frugt & Grønt",
    words: [
      "løg",
      "rødløg",
      "skalotteløg",
      "forårsløg",
      "porre",
      "hvidløg",
      "æble",
      "pære",
      "citron",
      "lime",
      "appelsin",
      "banan",
      "bær",
      "jordbær",
      "blåbær",
      "hindbær",
      "svampe",
      "champignon",
      "kantarel",
      "portobello",
      "persille",
      "timian",
      "rosmarin",
      "basilikum",
      "koriander",
      "dild",
      "purløg",
      "mynte",
      "tomat",
      "cherrytomat",
      "agurk",
      "peberfrugt",
      "chili",
      "jalapeno",
      "gulerod",
      "gulerødder",
      "kartoffel",
      "kartofler",
      "sød kartoffel",
      "broccoli",
      "blomkål",
      "spidskål",
      "hvidkål",
      "rødkål",
      "grønkål",
      "spinat",
      "salat",
      "rucola",
      "avocado",
      "squash",
      "courgette",
      "aubergine",
      "selleri",
      "bladselleri",
      "knoldselleri",
      "ingefær",
      "rødbede",
      "asparges",
      "ærter",
      "majs",
      "bønner",
      "grøntsag",
      "krydderurt",
    ],
  },
  {
    aisle: "Kød & Fisk",
    words: [
      "hakket",
      "kalv",
      "flæsk",
      "svinekød",
      "svinemørbrad",
      "kotelet",
      "oksekød",
      "bøf",
      "entrecote",
      "culotte",
      "kylling",
      "kalkun",
      "and",
      "lammekød",
      "lam",
      "bacon",
      "pancetta",
      "skinke",
      "pølse",
      "medister",
      "chorizo",
      "spegepølse",
      "laks",
      "torsk",
      "rødspætte",
      "makrel",
      "tun",
      "rejer",
      "muslinger",
      "fisk",
      "kød",
    ],
  },
  {
    aisle: "Mejeri & Æg",
    words: [
      "mælk",
      "sødmælk",
      "letmælk",
      "minimælk",
      "skummetmælk",
      "kærnemælk",
      "fløde",
      "piskefløde",
      "madlavningsfløde",
      "creme fraiche",
      "cremefraiche",
      "yoghurt",
      "skyr",
      "græsk yoghurt",
      "smør",
      "kærgården",
      "margarine",
      "æg",
      "æggeblomme",
      "æggehvide",
      "parmesan",
      "mozzarella",
      "cheddar",
      "feta",
      "ricotta",
      "mascarpone",
      "flødeost",
      "hytteost",
      "ost",
      "revet ost",
      "gær",
    ],
  },
  {
    aisle: "Brød & Bagværk",
    words: [
      "brød",
      "rugbrød",
      "toast",
      "franskbrød",
      "boller",
      "flutes",
      "baguette",
      "pitabrød",
      "tortilla",
      "burgerbolle",
      "pølsebrød",
      "butterdej",
      "tærtedej",
      "filodej",
      "pizzadej",
      "rasp",
      "crouton",
    ],
  },
  {
    aisle: "Kolonial & Krydderier",
    words: [
      "mel",
      "hvedemel",
      "grahamsmel",
      "ølandshvede",
      "rugmel",
      "maizena",
      "majsstivelse",
      "bagepulver",
      "natron",
      "vanilje",
      "sukker",
      "farin",
      "flormelis",
      "perlesukker",
      "sirup",
      "honning",
      "salt",
      "flagesalt",
      "peber",
      "karry",
      "kanel",
      "kardemomme",
      "paprika",
      "spidskommen",
      "oregano",
      "gurkemeje",
      "muskat",
      "laurbær",
      "ris",
      "jasminris",
      "basmati",
      "risotto",
      "pasta",
      "spaghetti",
      "tagliatelle",
      "fettuccine",
      "penne",
      "lasagne",
      "nudler",
      "havregryn",
      "kerner",
      "græskarkerner",
      "solsikkekerner",
      "sesam",
      "nødder",
      "mandler",
      "valnødder",
      "olie",
      "olivenolie",
      "rapsolie",
      "eddike",
      "balsamico",
      "soja",
      "bouillon",
      "fond",
      "hakkede tomater",
      "tomatpuré",
      "kokosmælk",
      "sennep",
      "ketchup",
      "mayonnaise",
      "chokolade",
      "kakao",
      "kaffe",
      "te",
      "vin",
      "hvidvin",
      "rødvin",
      "linser",
      "kikærter",
      "mangochutney",
      "pesto",
    ],
  },
];

export function categorizeShoppingItem(name: string): SupermarketAisle {
  const lower = name.toLowerCase();
  if (lower.includes("frosne") || lower.includes("frost") || lower.includes("is ")) {
    return "Frost & Øvrige";
  }

  for (const group of AISLE_KEYWORDS) {
    for (const word of group.words) {
      if (lower.includes(word)) {
        return group.aisle;
      }
    }
  }
  return "Frost & Øvrige";
}

function normalizeUnit(unit: string): string {
  const u = unit.trim().toLowerCase().replace(/\.$/, "");
  if (u === "gram" || u === "gr") return "g";
  if (u === "kilogram" || u === "kilo") return "kg";
  if (u === "liter") return "l";
  if (u === "styk" || u === "stykker") return "stk";
  if (u === "spiseske" || u === "spiseskefulde") return "spsk";
  if (u === "teske" || u === "teskefulde") return "tsk";
  if (u === "fed hvidløg") return "fed";
  return u;
}

function normalizeName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/^(frisk|friske|økologisk|økologiske)\s+/i, "");
}

function parseNumericAmount(raw: string): number | null {
  const str = raw.trim().replace(",", ".");
  if (!str) return null;
  const unicodeMap: Record<string, number> = {
    "¼": 0.25,
    "½": 0.5,
    "¾": 0.75,
    "⅓": 1 / 3,
    "⅔": 2 / 3,
  };
  for (const [sym, val] of Object.entries(unicodeMap)) {
    if (str === sym) return val;
    if (str.endsWith(sym)) {
      const whole = parseFloat(str.slice(0, -1).trim());
      if (!Number.isNaN(whole)) return whole + val;
    }
  }
  const frac = str.match(/^(\d+)\/(\d+)$/);
  if (frac && Number(frac[2]) !== 0) {
    return Number(frac[1]) / Number(frac[2]);
  }
  if (/^\d+(\.\d+)?$/.test(str)) {
    return parseFloat(str);
  }
  return null;
}

function formatMergedAmount(value: number): string {
  if (value <= 0) return "";
  const rounded = Math.round(value * 100) / 100;
  if (Number.isInteger(rounded)) return String(rounded);
  return (Math.round(rounded * 10) / 10).toString().replace(".", ",");
}

/**
 * Converts compatible units (e.g. g/kg or ml/dl/l) into a common base unit so
 * amounts can be added accurately. Returns null if units aren't compatible.
 */
function trySumAmounts(
  amtA: string,
  unitA: string,
  amtB: string,
  unitB: string
): { amount: string; unit: string } | null {
  const uA = normalizeUnit(unitA);
  const uB = normalizeUnit(unitB);

  const nA = parseNumericAmount(amtA);
  const nB = parseNumericAmount(amtB);

  // If one side has no amount and same unit, keep the non-empty one
  if (nA === null && nB === null && uA === uB) {
    return { amount: amtA || amtB, unit: unitA || unitB };
  }
  if (nA === null || nB === null) {
    if (uA === uB) {
      if (amtA && !amtB) return { amount: amtA, unit: unitA || unitB };
      if (!amtA && amtB) return { amount: amtB, unit: unitA || unitB };
    }
    return null;
  }

  // Exact same unit
  if (uA === uB) {
    const sum = nA + nB;
    if (uA === "g" && sum >= 1000) {
      return { amount: formatMergedAmount(sum / 1000), unit: "kg" };
    }
    if (uA === "dl" && sum >= 10) {
      return { amount: formatMergedAmount(sum / 10), unit: "l" };
    }
    return { amount: formatMergedAmount(sum), unit: unitA || unitB };
  }

  // Weight conversion (g <-> kg)
  const weightFactor: Record<string, number> = { g: 1, kg: 1000 };
  if (uA in weightFactor && uB in weightFactor) {
    const totalG = nA * weightFactor[uA] + nB * weightFactor[uB];
    if (totalG >= 1000) {
      return { amount: formatMergedAmount(totalG / 1000), unit: "kg" };
    }
    return { amount: formatMergedAmount(totalG), unit: "g" };
  }

  // Volume conversion (ml <-> cl <-> dl <-> l)
  const volFactor: Record<string, number> = {
    ml: 1,
    cl: 10,
    dl: 100,
    l: 1000,
  };
  if (uA in volFactor && uB in volFactor) {
    const totalMl = nA * volFactor[uA] + nB * volFactor[uB];
    if (totalMl >= 1000) {
      return { amount: formatMergedAmount(totalMl / 1000), unit: "l" };
    }
    if (totalMl >= 100) {
      return { amount: formatMergedAmount(totalMl / 100), unit: "dl" };
    }
    return { amount: formatMergedAmount(totalMl), unit: "ml" };
  }

  return null;
}

export function combineRecipeTitles(a?: string, b?: string): string {
  const parts = new Set<string>();
  for (const src of [a, b]) {
    if (!src) continue;
    for (const part of src.split(" + ")) {
      const clean = part.trim();
      if (clean) parts.add(clean);
    }
  }
  return Array.from(parts).join(" + ");
}

export interface MergePlan {
  toUpdate: Array<{
    id: string;
    amount: string;
    unit: string;
    recipeTitle?: string;
  }>;
  toCreate: Array<Omit<ShoppingItem, "id" | "createdAt" | "checked">>;
}

/**
 * Computes which incoming shopping items should merge into existing unchecked
 * items vs. be inserted as new items.
 */
export function planShoppingMerge(
  existingItems: ShoppingItem[],
  incoming: Array<Omit<ShoppingItem, "id" | "createdAt" | "checked">>
): MergePlan {
  // Work with mutable snapshots of unchecked existing items
  const pool = existingItems
    .filter((i) => !i.checked)
    .map((i) => ({ ...i }));

  const updatedMap = new Map<
    string,
    { id: string; amount: string; unit: string; recipeTitle?: string }
  >();
  const toCreate: Array<Omit<ShoppingItem, "id" | "createdAt" | "checked">> =
    [];

  for (const inc of incoming) {
    const incKey = normalizeName(inc.name);
    if (!incKey) continue;

    // 1. Try matching against existing pool
    const matchExisting = pool.find((ex) => {
      if (normalizeName(ex.name) !== incKey) return false;
      return (
        trySumAmounts(ex.amount, ex.unit, inc.amount, inc.unit) !== null
      );
    });

    if (matchExisting) {
      const summed = trySumAmounts(
        matchExisting.amount,
        matchExisting.unit,
        inc.amount,
        inc.unit
      )!;
      matchExisting.amount = summed.amount;
      matchExisting.unit = summed.unit;
      matchExisting.recipeTitle = combineRecipeTitles(
        matchExisting.recipeTitle,
        inc.recipeTitle
      );
      updatedMap.set(matchExisting.id, {
        id: matchExisting.id,
        amount: matchExisting.amount,
        unit: matchExisting.unit,
        recipeTitle: matchExisting.recipeTitle,
      });
      continue;
    }

    // 2. Try matching against items already queued in toCreate
    const matchPending = toCreate.find((p) => {
      if (normalizeName(p.name) !== incKey) return false;
      return trySumAmounts(p.amount, p.unit, inc.amount, inc.unit) !== null;
    });

    if (matchPending) {
      const summed = trySumAmounts(
        matchPending.amount,
        matchPending.unit,
        inc.amount,
        inc.unit
      )!;
      matchPending.amount = summed.amount;
      matchPending.unit = summed.unit;
      matchPending.recipeTitle = combineRecipeTitles(
        matchPending.recipeTitle,
        inc.recipeTitle
      );
      continue;
    }

    toCreate.push({ ...inc });
  }

  return {
    toUpdate: Array.from(updatedMap.values()),
    toCreate,
  };
}
