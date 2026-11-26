import { NextRequest, NextResponse } from "next/server";
import {
  generateDishImageWithGemini,
  resolveGeminiApiKey,
} from "@/lib/gemini";
import { findFreeFoodPhotos } from "@/lib/foodPhotoSearch";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const apiKey = resolveGeminiApiKey(request.headers.get("x-gemini-api-key"));
    const body = (await request.json()) as {
      title?: string;
      description?: string;
      category?: string;
      ingredients?: string[];
    };

    const title = body.title?.trim();
    if (!title) {
      return NextResponse.json(
        {
          error:
            "Skriv først en overskrift på opskriften, så vi ved hvilken ret der skal findes billede til.",
        },
        { status: 400 }
      );
    }

    // 1. Try Gemini AI image generation if API key is present
    if (apiKey) {
      try {
        const imageUrl = await generateDishImageWithGemini({
          apiKey,
          title,
          description: body.description?.trim(),
          category: body.category,
          ingredients: body.ingredients,
        });
        return NextResponse.json({
          imageUrl,
          candidates: [imageUrl],
          source: "ai",
        });
      } catch (aiErr) {
        console.warn(
          "Gemini image generation unavailable, falling back to free food photo search:",
          aiErr instanceof Error ? aiErr.message.slice(0, 140) : aiErr
        );
      }
    }

    // 2. Automatic free fallback: find real food photos via Wikipedia / Wikimedia / TheMealDB
    const candidates = await findFreeFoodPhotos({
      apiKey,
      title,
      category: body.category,
    });

    if (candidates.length > 0) {
      return NextResponse.json({
        imageUrl: candidates[0],
        candidates,
        source: "photo-search",
        notice: apiKey
          ? "Google AI Studio's gratis plan tillader ikke AI-billedgenerering (limit: 0) – fandt i stedet ægte madfotos til retten! Tryk 'Næste forslag' hvis du vil vælge et andet foto."
          : "Fandt gratis madfotos til retten ud fra overskriften.",
      });
    }

    return NextResponse.json(
      {
        error:
          "Google's gratis Gemini API-plan tillader ikke AI-billedgenerering (limit: 0), og vi fandt desværre ikke et matchende foto automatisk. Prøv at vælge et foto fra din enhed eller beskær fra dit screenshot.",
      },
      { status: 422 }
    );
  } catch (err) {
    console.error("generate-image error:", err);
    return NextResponse.json(
      {
        error: "Kunne ikke finde eller generere madbillede lige nu.",
      },
      { status: 500 }
    );
  }
}
