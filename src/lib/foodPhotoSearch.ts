import { Type } from "@google/genai";
import { FAST_JSON_MODELS, generateStructuredJsonWithFallback } from "./gemini";

const USER_AGENT = "MineOpskrifterPWA/1.0 (https://mine-opskrifter.vercel.app)";

const QUERY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    queries: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: ["queries"],
};

async function buildFoodSearchQueries(params: {
  apiKey?: string;
  title: string;
  category?: string;
}): Promise<string[]> {
  const queries: string[] = [];

  if (params.apiKey) {
    try {
      const raw = await generateStructuredJsonWithFallback({
        apiKey: params.apiKey,
        models: FAST_JSON_MODELS,
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `Lav 3 korte søgeord på engelsk (2-3 ord hver) til at finde et appetitligt madfoto af den danske ret "${params.title}"${
                  params.category ? ` (kategori: ${params.category})` : ""
                }. Returnér f.eks. ["cinnamon rolls", "kanelsnegle", "sweet pastry"].`,
              },
            ],
          },
        ],
        responseSchema: QUERY_SCHEMA,
        perModelTimeoutMs: 4500,
      });
      const parsed = JSON.parse(raw) as { queries?: string[] };
      for (const q of parsed.queries ?? []) {
        if (typeof q === "string" && q.trim()) queries.push(q.trim());
      }
    } catch {
      // Fallback below if text model fails
    }
  }

  queries.push(params.title.trim());
  return Array.from(new Set(queries)).slice(0, 4);
}

async function searchTheMealDb(query: string): Promise<string[]> {
  try {
    const res = await fetch(
      `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(query)}`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      meals?: Array<{ strMealThumb?: string }>;
    };
    return (data.meals ?? [])
      .map((m) => m.strMealThumb)
      .filter((u): u is string => Boolean(u && u.startsWith("http")))
      .slice(0, 3);
  } catch {
    return [];
  }
}

async function searchWikipediaImages(
  lang: "da" | "en",
  query: string
): Promise<string[]> {
  try {
    const url = `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      query
    )}&gsrlimit=4&prop=pageimages&piprop=thumbnail&pithumbsize=1000&format=json`;
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          { title?: string; thumbnail?: { source?: string; width?: number; height?: number } }
        >;
      };
    };
    const pages = Object.values(data.query?.pages ?? {});
    return pages
      .map((p) => p.thumbnail)
      .filter(
        (t): t is { source: string; width?: number; height?: number } =>
          Boolean(
            t?.source &&
              /\.(jpe?g|png|webp)(\?|$)/i.test(t.source) &&
              (t.width ?? 600) >= 350 &&
              !t.source.toLowerCase().includes("flag") &&
              !t.source.toLowerCase().includes("map") &&
              !t.source.toLowerCase().includes("logo")
          )
      )
      .map((t) => t.source);
  } catch {
    return [];
  }
}

async function searchWikimediaCommons(query: string): Promise<string[]> {
  try {
    const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      `${query} food`
    )}&gsrlimit=6&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=1000&format=json`;
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title?: string;
            imageinfo?: Array<{
              thumburl?: string;
              url?: string;
              mime?: string;
              width?: number;
              height?: number;
            }>;
          }
        >;
      };
    };
    const pages = Object.values(data.query?.pages ?? {});
    const out: string[] = [];
    for (const p of pages) {
      const info = p.imageinfo?.[0];
      if (!info) continue;
      if (info.mime !== "image/jpeg" && info.mime !== "image/png") continue;
      if ((info.width ?? 0) < 500 || (info.height ?? 0) < 350) continue;
      const lowerTitle = (p.title ?? "").toLowerCase();
      if (
        lowerTitle.includes("logo") ||
        lowerTitle.includes("icon") ||
        lowerTitle.includes("diagram") ||
        lowerTitle.includes("map")
      ) {
        continue;
      }
      const chosen = info.thumburl || info.url;
      if (chosen) out.push(chosen);
    }
    return out;
  } catch {
    return [];
  }
}

export async function findFreeFoodPhotos(params: {
  apiKey?: string;
  title: string;
  category?: string;
}): Promise<string[]> {
  const queries = await buildFoodSearchQueries(params);
  const primary = queries[0] ?? params.title;
  const secondary = queries[1] ?? primary;

  const [mealDb, wpEn, wpDa, commons] = await Promise.all([
    searchTheMealDb(primary),
    searchWikipediaImages("en", primary),
    searchWikipediaImages("da", params.title),
    searchWikimediaCommons(secondary),
  ]);

  const combined = Array.from(
    new Set([...mealDb, ...wpDa, ...wpEn, ...commons])
  );
  return combined.slice(0, 8);
}
