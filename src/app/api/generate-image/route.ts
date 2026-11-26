import { NextRequest, NextResponse } from "next/server";
import {
  generateDishImageWithGemini,
  resolveGeminiApiKey,
} from "@/lib/gemini";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const apiKey = resolveGeminiApiKey(request.headers.get("x-gemini-api-key"));
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "Mangler Gemini API-nøgle for at generere et madbillede. Indtast din nøgle under Indstillinger (eller sæt GEMINI_API_KEY i .env.local).",
        },
        { status: 400 }
      );
    }

    const body = (await request.json()) as {
      title?: string;
      description?: string;
      category?: string;
      ingredients?: string[];
    };

    if (!body.title?.trim()) {
      return NextResponse.json(
        { error: "Skriv først en overskrift på opskriften, så AI ved hvilken ret der skal laves billede af." },
        { status: 400 }
      );
    }

    const imageUrl = await generateDishImageWithGemini({
      apiKey,
      title: body.title.trim(),
      description: body.description?.trim(),
      category: body.category,
      ingredients: body.ingredients,
    });

    return NextResponse.json({ imageUrl });
  } catch (err) {
    console.error("generate-image error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Kunne ikke generere madbillede lige nu.",
      },
      { status: 500 }
    );
  }
}
