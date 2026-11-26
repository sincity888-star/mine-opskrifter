import { GoogleGenAI, Type } from "@google/genai";
import { normalizeCategory } from "./categories";
import { generateId } from "./formatters";
import { RecipeDraft, RecipeSourceType } from "@/types/recipe";

export function resolveGeminiApiKey(headerKey?: string | null): string {
  const fromHeader = headerKey?.trim();
  if (fromHeader) return fromHeader;
  return process.env.GEMINI_API_KEY?.trim() ?? "";
}

const RECIPE_SYSTEM_PROMPT = `Du er en dygtig dansk kogebogsredaktør for appen "Mine Opskrifter".
Din opgave er at omdanne opskrifter (fra links, tekst eller screenshots/fotos) til ét ensartet, rent og overskueligt dansk format ("på vores måde").

REGLER:
1. SPROG: Skriv ALTID hele opskriften på naturligt, fejlfrit dansk. Hvis kilden er på engelsk, svensk, norsk, tysk eller et andet sprog, skal du oversætte den naturligt til dansk og sætte "translated": true.
2. MÅL & TEMPERATURER: Omregn ALTID amerikanske/britiske mål til danske køkkenmål og sæt "convertedUnits": true hvis noget blev omregnet:
   - cups -> dl (f.eks. 1 cup væske = 2,4 dl) eller g for mel/sukker/smør hvor det er mest naturligt i et dansk køkken (f.eks. 1 cup mel = 120 g, 1 cup sukker = 200 g)
   - tbsp -> spsk, tsp -> tsk
   - oz -> g (1 oz ≈ 30 g), lb -> g (1 lb ≈ 450 g)
   - °F -> °C (afrundet til nærmeste 5 °C, f.eks. 350 °F = 175 °C, 400 °F = 200 °C)
   - inches -> cm
   Brug dansk komma ved decimaltal (f.eks. "1,5" i stedet for "1.5").
3. INGREDIENSER: Del hver ingrediens rent op i amount (kun tal/mængde, f.eks. "2", "1,5", "½", eller "" hvis "lidt/efter smag"), unit (f.eks. "g", "dl", "spsk", "tsk", "stk", "fed", eller ""), name (ingrediensnavn + evt. kort tilberedning som "finthakket løg"), og valgfri group (hvis opskriften har del-elementer som "Dej", "Sauce", "Topping").
4. FREMGANGSMÅDE: Skriv klare, handlingsorienterede og overskuelige trin uden madblog-fyldtekst, reklamer eller livshistorier. Hvert trin skal være let at læse, mens man står i køkkenet.
5. KATEGORI: Vælg den bedst passende kategori fra præcis denne liste:
   "Aftensmad", "Frokost", "Morgenmad", "Bagning", "Dessert", "Tilbehør", "Hurtigt", "Drikke".
6. BESKRIVELSE: Skriv en kort, appetitvækkende dansk beskrivelse på 1–2 sætninger.
7. TAGS: 2–4 korte danske tags (f.eks. "Vegetar", "Hverdagsmad", "Pasta", "Koldhævet").`;

const RECIPE_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    description: { type: Type.STRING },
    category: { type: Type.STRING },
    tags: { type: Type.ARRAY, items: { type: Type.STRING } },
    prepMinutes: { type: Type.INTEGER, nullable: true },
    cookMinutes: { type: Type.INTEGER, nullable: true },
    servings: { type: Type.INTEGER },
    ingredients: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          amount: { type: Type.STRING },
          unit: { type: Type.STRING },
          name: { type: Type.STRING },
          group: { type: Type.STRING, nullable: true },
        },
        required: ["amount", "unit", "name"],
      },
    },
    steps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    notes: { type: Type.STRING },
    detectedLanguage: { type: Type.STRING },
    translated: { type: Type.BOOLEAN },
    convertedUnits: { type: Type.BOOLEAN },
  },
  required: ["title", "description", "category", "servings", "ingredients", "steps"],
};

interface RawGeminiRecipe {
  title?: string;
  description?: string;
  category?: string;
  tags?: string[];
  prepMinutes?: number | null;
  cookMinutes?: number | null;
  servings?: number;
  ingredients?: Array<{
    amount?: string;
    unit?: string;
    name?: string;
    group?: string | null;
  }>;
  steps?: string[];
  notes?: string;
  detectedLanguage?: string;
  translated?: boolean;
  convertedUnits?: boolean;
}

function mapRawToDraft(
  raw: RawGeminiRecipe,
  sourceType: RecipeSourceType,
  sourceUrl = "",
  imageUrl = ""
): {
  draft: RecipeDraft;
  detectedLanguage?: string;
  translated?: boolean;
  convertedUnits?: boolean;
} {
  const ingredients = (raw.ingredients ?? [])
    .filter((i) => i && i.name && i.name.trim().length > 0)
    .map((i) => ({
      id: generateId(),
      amount: (i.amount ?? "").trim(),
      unit: (i.unit ?? "").trim(),
      name: (i.name ?? "").trim(),
      group: i.group?.trim() || undefined,
    }));

  const steps = (raw.steps ?? [])
    .filter((s) => typeof s === "string" && s.trim().length > 0)
    .map((text) => ({
      id: generateId(),
      text: text.trim(),
    }));

  const servings =
    typeof raw.servings === "number" && raw.servings > 0 && raw.servings <= 100
      ? Math.round(raw.servings)
      : 4;

  const draft: RecipeDraft = {
    title: raw.title?.trim() || "Ny opskrift",
    description: raw.description?.trim() || "",
    imageUrl,
    category: normalizeCategory(raw.category),
    tags: Array.isArray(raw.tags)
      ? raw.tags
          .map((t) => String(t).trim())
          .filter(Boolean)
          .slice(0, 5)
      : [],
    prepMinutes:
      typeof raw.prepMinutes === "number" && raw.prepMinutes >= 0
        ? Math.round(raw.prepMinutes)
        : null,
    cookMinutes:
      typeof raw.cookMinutes === "number" && raw.cookMinutes >= 0
        ? Math.round(raw.cookMinutes)
        : null,
    servings,
    ingredients,
    steps,
    notes: raw.notes?.trim() || "",
    sourceUrl,
    sourceType,
    isFavorite: false,
  };

  return {
    draft,
    detectedLanguage: raw.detectedLanguage,
    translated: raw.translated,
    convertedUnits: raw.convertedUnits,
  };
}

const TEXT_VISION_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.1-flash-lite",
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-flash-lite-latest",
];

const FAST_JSON_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.8-flash",
  "gemini-3.7-flash",
];

const IMAGE_GEN_MODELS = [
  "gemini-3.1-flash-image",
  "gemini-3.1-flash-lite-image",
  "gemini-3-pro-image",
];

function isRetryableModelError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("404") ||
    msg.includes("NOT_FOUND") ||
    msg.includes("503") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("429") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("500") ||
    msg.includes("TIMEOUT")
  );
}

/**
 * Runs structured JSON generation across a prioritized list of Gemini models
 * with per-attempt timeout so a slow/overloaded model quickly falls back.
 */
export async function generateStructuredJsonWithFallback(params: {
  apiKey: string;
  models?: string[];
  contents: Parameters<GoogleGenAI["models"]["generateContent"]>[0]["contents"];
  responseSchema: Record<string, unknown>;
  systemInstruction?: string;
  perModelTimeoutMs?: number;
}): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: params.apiKey });
  const models = params.models ?? TEXT_VISION_MODELS;
  const timeoutMs = params.perModelTimeoutMs ?? 9000;
  let lastError: unknown = null;

  for (const model of models) {
    try {
      const response = await Promise.race([
        ai.models.generateContent({
          model,
          contents: params.contents,
          config: {
            ...(params.systemInstruction
              ? { systemInstruction: params.systemInstruction }
              : {}),
            responseMimeType: "application/json",
            responseSchema: params.responseSchema,
            temperature: 0.2,
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("TIMEOUT")), timeoutMs)
        ),
      ]);
      if (response.text) return response.text;
    } catch (err) {
      lastError = err;
      if (isRetryableModelError(err)) {
        continue;
      }
      throw err;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("Gemini har midlertidigt travlt. Prøv igen om et øjeblik.");
}

export { FAST_JSON_MODELS };

async function generateRecipeJsonWithFallback(
  apiKey: string,
  contents: Parameters<GoogleGenAI["models"]["generateContent"]>[0]["contents"]
): Promise<string> {
  return generateStructuredJsonWithFallback({
    apiKey,
    models: TEXT_VISION_MODELS,
    contents,
    systemInstruction: RECIPE_SYSTEM_PROMPT,
    responseSchema: RECIPE_RESPONSE_SCHEMA,
    perModelTimeoutMs: 12000,
  });
}

export async function extractRecipeFromTextWithGemini(params: {
  apiKey: string;
  content: string;
  sourceUrl: string;
  imageUrl: string;
}) {
  const text = await generateRecipeJsonWithFallback(params.apiKey, [
    {
      role: "user",
      parts: [
        {
          text: `Udtræk opskriften fra følgende webside-indhold og returnér den i vores ensartede danske kogebogsformat:\n\nURL: ${params.sourceUrl}\n\nINDHOLD:\n${params.content.slice(0, 28000)}`,
        },
      ],
    },
  ]);

  const parsed = JSON.parse(text) as RawGeminiRecipe;
  return mapRawToDraft(parsed, "link", params.sourceUrl, params.imageUrl);
}

export async function extractRecipeFromImagesWithGemini(params: {
  apiKey: string;
  images: Array<{ base64: string; mimeType: string }>;
}) {
  const parts = [
    ...params.images.map((img) => ({
      inlineData: {
        data: img.base64,
        mimeType: img.mimeType || "image/jpeg",
      },
    })),
    {
      text:
        params.images.length > 1
          ? "Aflæs opskriften på tværs af disse screenshots/billeder og saml dem til én samlet, ren dansk opskrift i vores format (oversæt til dansk og omregn evt. amerikanske mål til danske mål)."
          : "Aflæs hele opskriften fra dette screenshot/foto og omskriv den til vores rene danske opskriftsformat (oversæt til dansk og omregn evt. amerikanske mål til danske mål).",
    },
  ];

  const text = await generateRecipeJsonWithFallback(params.apiKey, [
    { role: "user", parts },
  ]);

  const parsed = JSON.parse(text) as RawGeminiRecipe;
  return mapRawToDraft(parsed, "screenshot", "", "");
}

export async function generateDishImageWithGemini(params: {
  apiKey: string;
  title: string;
  description?: string;
  category?: string;
  ingredients?: string[];
}): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: params.apiKey });
  const ingSummary = (params.ingredients ?? []).slice(0, 6).join(", ");
  const prompt = `Warm Nordic editorial food photography of "${params.title}"${
    params.description ? ` (${params.description})` : ""
  }${ingSummary ? `, featuring ${ingSummary}` : ""}. Served on matte handmade stoneware ceramics on a warm natural linen and oak table, soft Scandinavian morning window daylight, Kinfolk cookbook magazine aesthetic, appetizing, realistic, shallow depth of field, 4:3 horizontal composition, strictly no text, no watermarks, no logos.`;

  const errors: string[] = [];

  for (const model of IMAGE_GEN_MODELS) {
    try {
      const response = await Promise.race([
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseModalities: ["IMAGE", "TEXT"],
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("TIMEOUT")), 12000)
        ),
      ]);
      const parts = response.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType || "image/png";
          return `data:${mime};base64,${part.inlineData.data}`;
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`${model}: ${msg}`);
      // Free Tier sets limit: 0 for all Gemini image generation models; fail fast to fallback
      if (msg.includes("limit: 0") || msg.includes("RESOURCE_EXHAUSTED")) {
        break;
      }
    }
  }

  throw new Error(errors[0] ?? "AI_IMAGE_UNAVAILABLE");
}
