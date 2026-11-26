import { NextRequest, NextResponse } from "next/server";
import {
  extractRecipeFromImagesWithGemini,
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
            "Mangler Gemini API-nøgle for at aflæse screenshots. Indtast en gratis nøgle under Indstillinger (eller sæt GEMINI_API_KEY i .env.local).",
        },
        { status: 400 }
      );
    }

    const body = (await request.json()) as {
      images?: Array<{ base64: string; mimeType?: string }>;
    };

    const images = (body.images ?? []).filter((img) => img?.base64);
    if (images.length === 0) {
      return NextResponse.json(
        { error: "Upload venligst mindst ét screenshot eller foto af opskriften." },
        { status: 400 }
      );
    }

    const result = await extractRecipeFromImagesWithGemini({
      apiKey,
      images: images.slice(0, 4).map((img) => ({
        base64: img.base64,
        mimeType: img.mimeType || "image/jpeg",
      })),
    });

    return NextResponse.json({
      ...result,
      usedAi: true,
    });
  } catch (err) {
    console.error("import-image error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Kunne ikke aflæse opskriften fra billedet. Prøv et tydeligere screenshot.",
      },
      { status: 500 }
    );
  }
}
