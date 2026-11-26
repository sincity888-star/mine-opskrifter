import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";
import {
  extractRecipeFromTextWithGemini,
  resolveGeminiApiKey,
} from "@/lib/gemini";
import { normalizeCategory } from "@/lib/categories";
import { generateId } from "@/lib/formatters";
import { RecipeDraft } from "@/types/recipe";

export const maxDuration = 60;

function isPrivateHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "::1" ||
    lower === "0.0.0.0" ||
    lower.endsWith(".local")
  ) {
    return true;
  }
  if (/^10\./.test(lower) || /^192\.168\./.test(lower) || /^172\.(1[6-9]|2\d|3[0-1])\./.test(lower)) {
    return true;
  }
  return false;
}

function resolveAbsoluteUrl(candidate: string | undefined | null, base: string): string {
  if (!candidate) return "";
  try {
    return new URL(candidate, base).toString();
  } catch {
    return "";
  }
}

function parseIsoDurationMinutes(value: unknown): number | null {
  if (typeof value === "number" && value >= 0) return Math.round(value);
  if (typeof value !== "string") return null;
  const match = value.match(/PT(?:(\d+)H)?(?:(\d+)M)?/i);
  if (!match) return null;
  const hours = match[1] ? Number(match[1]) : 0;
  const mins = match[2] ? Number(match[2]) : 0;
  const total = hours * 60 + mins;
  return total > 0 ? total : null;
}

function extractImageFromLd(imageField: unknown, baseUrl: string): string {
  if (!imageField) return "";
  if (typeof imageField === "string") return resolveAbsoluteUrl(imageField, baseUrl);
  if (Array.isArray(imageField)) {
    for (const entry of imageField) {
      const found = extractImageFromLd(entry, baseUrl);
      if (found) return found;
    }
    return "";
  }
  if (typeof imageField === "object" && imageField !== null) {
    const obj = imageField as Record<string, unknown>;
    if (typeof obj.url === "string") return resolveAbsoluteUrl(obj.url, baseUrl);
  }
  return "";
}

function findRecipeJsonLd(node: unknown): Record<string, unknown> | null {
  if (!node) return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findRecipeJsonLd(item);
      if (found) return found;
    }
    return null;
  }
  if (typeof node === "object" && node !== null) {
    const obj = node as Record<string, unknown>;
    const rawType = obj["@type"];
    const types = Array.isArray(rawType) ? rawType : [rawType];
    if (types.some((t) => typeof t === "string" && t.toLowerCase() === "recipe")) {
      return obj;
    }
    if (obj["@graph"]) {
      const found = findRecipeJsonLd(obj["@graph"]);
      if (found) return found;
    }
  }
  return null;
}

function parseIngredientLineBasic(line: string) {
  const cleaned = line.replace(/\s+/g, " ").trim();
  const match = cleaned.match(
    /^([\d.,/½¼¾⅓⅔–-]+)\s*(kg|g|mg|l|dl|cl|ml|spsk\.?|tsk\.?|stk\.?|fed|knivspids|nip|bundt|håndfuld|dåse|dåser|pakke|pk\.?|cups?|tbsp\.?|tsp\.?|oz|lb)?\s+(.+)$/i
  );
  if (match) {
    return {
      id: generateId(),
      amount: match[1].trim(),
      unit: (match[2] ?? "").replace(/\.$/, "").trim(),
      name: match[3].trim(),
    };
  }
  return {
    id: generateId(),
    amount: "",
    unit: "",
    name: cleaned,
  };
}

function extractStepsFromLd(instructions: unknown): string[] {
  if (!instructions) return [];
  if (typeof instructions === "string") {
    return instructions
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (Array.isArray(instructions)) {
    const out: string[] = [];
    for (const item of instructions) {
      if (typeof item === "string" && item.trim()) {
        out.push(item.trim());
      } else if (typeof item === "object" && item !== null) {
        const obj = item as Record<string, unknown>;
        if (typeof obj.text === "string" && obj.text.trim()) {
          out.push(obj.text.trim());
        } else if (Array.isArray(obj.itemListElement)) {
          out.push(...extractStepsFromLd(obj.itemListElement));
        }
      }
    }
    return out;
  }
  return [];
}

function buildDraftFromJsonLd(
  ld: Record<string, unknown>,
  sourceUrl: string,
  fallbackImage: string
): RecipeDraft {
  const rawIngs = Array.isArray(ld.recipeIngredient) ? ld.recipeIngredient : [];
  const ingredients = rawIngs
    .filter((i): i is string => typeof i === "string" && i.trim().length > 0)
    .map(parseIngredientLineBasic);

  const steps = extractStepsFromLd(ld.recipeInstructions).map((text) => ({
    id: generateId(),
    text,
  }));

  let servings = 4;
  if (typeof ld.recipeYield === "number" && ld.recipeYield > 0) {
    servings = Math.round(ld.recipeYield);
  } else if (typeof ld.recipeYield === "string") {
    const m = ld.recipeYield.match(/\d+/);
    if (m) servings = Math.max(1, Number(m[0]));
  } else if (Array.isArray(ld.recipeYield) && ld.recipeYield.length > 0) {
    const m = String(ld.recipeYield[0]).match(/\d+/);
    if (m) servings = Math.max(1, Number(m[0]));
  }

  const categoryRaw = Array.isArray(ld.recipeCategory)
    ? String(ld.recipeCategory[0] ?? "")
    : typeof ld.recipeCategory === "string"
      ? ld.recipeCategory
      : "";

  const keywordsRaw =
    typeof ld.keywords === "string"
      ? ld.keywords.split(",").map((k) => k.trim()).filter(Boolean).slice(0, 4)
      : Array.isArray(ld.keywords)
        ? ld.keywords.map((k) => String(k).trim()).filter(Boolean).slice(0, 4)
        : [];

  return {
    title: typeof ld.name === "string" ? ld.name.trim() : "Importeret opskrift",
    description: typeof ld.description === "string" ? ld.description.trim() : "",
    imageUrl: extractImageFromLd(ld.image, sourceUrl) || fallbackImage,
    category: normalizeCategory(categoryRaw),
    tags: keywordsRaw,
    prepMinutes: parseIsoDurationMinutes(ld.prepTime),
    cookMinutes: parseIsoDurationMinutes(ld.cookTime),
    servings,
    ingredients,
    steps,
    notes: "",
    sourceUrl,
    sourceType: "link",
    isFavorite: false,
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { url?: string };
    const rawUrl = body.url?.trim();
    if (!rawUrl) {
      return NextResponse.json(
        { error: "Indsæt venligst et gyldigt link til en opskrift." },
        { status: 400 }
      );
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl.startsWith("http") ? rawUrl : `https://${rawUrl}`);
    } catch {
      return NextResponse.json(
        { error: "Linket ser ikke gyldigt ud. Tjek at du har kopieret hele adressen." },
        { status: 400 }
      );
    }

    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      return NextResponse.json(
        { error: "Kun http- og https-links understøttes." },
        { status: 400 }
      );
    }

    if (isPrivateHostname(parsedUrl.hostname)) {
      return NextResponse.json(
        { error: "Lokale adresser kan ikke importeres." },
        { status: 400 }
      );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14000);

    let html = "";
    try {
      const res = await fetch(parsedUrl.toString(), {
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "da-DK,da;q=0.9,en;q=0.8",
        },
        redirect: "follow",
      });
      if (!res.ok) {
        return NextResponse.json(
          {
            error: `Siden svarede med fejl (${res.status}). Nogle sider (f.eks. Instagram) blokerer direkte links – tag i stedet et screenshot og brug Screenshot-fanen!`,
          },
          { status: 422 }
        );
      }
      html = await res.text();
    } catch (err) {
      const isAbort = err instanceof Error && err.name === "AbortError";
      return NextResponse.json(
        {
          error: isAbort
            ? "Siden tog for lang tid om at svare. Prøv igen eller tag et screenshot."
            : "Kunne ikke hente websiden. Prøv evt. at tage et screenshot af opskriften i stedet.",
        },
        { status: 422 }
      );
    } finally {
      clearTimeout(timer);
    }

    const $ = cheerio.load(html);

    // 1. Find structured JSON-LD Recipe data
    let recipeLd: Record<string, unknown> | null = null;
    $('script[type="application/ld+json"]').each((_, el) => {
      if (recipeLd) return;
      const rawJson = $(el).html();
      if (!rawJson) return;
      try {
        const parsed = JSON.parse(rawJson);
        const found = findRecipeJsonLd(parsed);
        if (found) recipeLd = found;
      } catch {
        // Ignore malformed JSON-LD blocks
      }
    });

    // 2. Find best hero image
    const ogImage =
      $('meta[property="og:image"]').attr("content") ||
      $('meta[name="twitter:image"]').attr("content") ||
      "";
    const ldImage = recipeLd
      ? extractImageFromLd(
          (recipeLd as Record<string, unknown>).image,
          parsedUrl.toString()
        )
      : "";
    const bestImageUrl =
      ldImage || resolveAbsoluteUrl(ogImage, parsedUrl.toString());

    const apiKey = resolveGeminiApiKey(request.headers.get("x-gemini-api-key"));

    // 3. If Gemini key is available, let Gemini normalize, translate to Danish & convert units
    if (apiKey) {
      const pageTitle = $("title").first().text().trim();
      $("script, style, nav, footer, aside, noscript, iframe, svg").remove();
      const mainText = ($("main").text() || $("article").text() || $("body").text())
        .replace(/\s+/g, " ")
        .trim();

      const combinedContent = [
        pageTitle ? `SIDETITEL: ${pageTitle}` : "",
        recipeLd ? `STRUKTURERET OPSKRIFTSDATA (JSON-LD):\n${JSON.stringify(recipeLd)}` : "",
        `SIDETEKST:\n${mainText.slice(0, 14000)}`,
      ]
        .filter(Boolean)
        .join("\n\n");

      try {
        const result = await extractRecipeFromTextWithGemini({
          apiKey,
          content: combinedContent,
          sourceUrl: parsedUrl.toString(),
          imageUrl: bestImageUrl,
        });

        return NextResponse.json({
          ...result,
          usedAi: true,
        });
      } catch (aiErr) {
        // If Gemini is temporarily overloaded (503/429) and we have JSON-LD, still succeed!
        if (recipeLd) {
          const draft = buildDraftFromJsonLd(
            recipeLd,
            parsedUrl.toString(),
            bestImageUrl
          );
          return NextResponse.json({
            draft,
            usedAi: false,
            warning:
              "Gemini havde midlertidigt travlt, så opskriften blev hentet direkte fra sidens egne data i stedet. Tjek gerne mål og oversættelse.",
          });
        }
        throw aiErr;
      }
    }

    // 4. Fallback without Gemini key: use JSON-LD directly if found!
    if (recipeLd) {
      const draft = buildDraftFromJsonLd(
        recipeLd,
        parsedUrl.toString(),
        bestImageUrl
      );
      return NextResponse.json({
        draft,
        usedAi: false,
        warning:
          "Importeret direkte fra sidens opskriftsdata (uden Gemini AI-nøgle). Tilføj en gratis Gemini API-nøgle under Indstillinger for automatisk oversættelse til dansk, målomregning og import fra alle sider.",
      });
    }

    return NextResponse.json(
      {
        error:
          "Denne side har ikke struktureret opskriftsdata, og der er ikke sat en Gemini API-nøgle endnu. Tilføj en gratis Gemini API-nøgle i Indstillinger (eller .env.local), så kan AI læse enhver opskriftsside automatisk.",
      },
      { status: 400 }
    );
  } catch (err) {
    console.error("import-url error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Der opstod en fejl ved import af linket.",
      },
      { status: 500 }
    );
  }
}
