import { NextRequest, NextResponse } from "next/server";
import { Type } from "@google/genai";
import {
  FAST_JSON_MODELS,
  generateStructuredJsonWithFallback,
  resolveGeminiApiKey,
} from "@/lib/gemini";

export const maxDuration = 60;

const HELPER_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    answer: { type: Type.STRING },
    noteSuggestion: { type: Type.STRING },
  },
  required: ["answer", "noteSuggestion"],
};

export async function POST(request: NextRequest) {
  try {
    const apiKey = resolveGeminiApiKey(request.headers.get("x-gemini-api-key"));
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "Mangler Gemini API-nøgle for at bruge AI-Køkkenhjælperen.",
        },
        { status: 400 }
      );
    }

    const body = (await request.json()) as {
      title?: string;
      servings?: number;
      ingredients?: string[];
      steps?: string[];
      question?: string;
    };

    if (!body.question?.trim() || !body.title?.trim()) {
      return NextResponse.json(
        { error: "Skriv venligst et spørgsmål til opskriften." },
        { status: 400 }
      );
    }

    const ingList = (body.ingredients ?? []).slice(0, 30).join(", ");
    const stepSummary = (body.steps ?? []).slice(0, 12).join(" | ");

    const prompt = `Du er en erfaren, venlig dansk kok og køkkenhjælper i appen "Mine Opskrifter".
Brugeren står i køkkenet med denne opskrift:
- Ret: "${body.title}" (${body.servings ?? 4} pers.)
- Ingredienser: ${ingList}
- Fremgangsmåde (kort): ${stepSummary.slice(0, 2000)}

SPØRGSMÅL FRA BRUGEREN:
"${body.question.trim()}"

REGLER:
- Svar på naturligt, konkret dansk (2–5 korte sætninger eller korte punkter).
- Brug altid danske mål (dl, g, spsk, tsk, °C).
- Giv direkte brugbare erstatninger, tider/temperaturer (fx til airfryer) eller tilpasninger præcis til denne ret.
- Lav også et helt kort 1-sætnings resumé i "noteSuggestion", som brugeren kan gemme som sin egen note på opskriften.`;

    const rawText = await generateStructuredJsonWithFallback({
      apiKey,
      models: FAST_JSON_MODELS,
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      responseSchema: HELPER_SCHEMA,
      perModelTimeoutMs: 8000,
    });

    const parsed = JSON.parse(rawText) as {
      answer?: string;
      noteSuggestion?: string;
    };

    return NextResponse.json({
      answer: parsed.answer?.trim() || "Kunne ikke danne et svar.",
      noteSuggestion: parsed.noteSuggestion?.trim() || "",
    });
  } catch (err) {
    console.error("kitchen-helper error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Køkkenhjælperen har travlt lige nu. Prøv igen om et øjeblik.",
      },
      { status: 500 }
    );
  }
}
