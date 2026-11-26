import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import { resolveGeminiApiKey } from "@/lib/gemini";
import { getSupermarketInfo, SupermarketId } from "@/lib/supermarketUtils";

const PRICE_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-3.1-flash-lite",
  "gemini-flash-lite-latest",
];

const PRICE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    estimates: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          estimatedDkk: { type: Type.NUMBER },
          packNote: { type: Type.STRING },
        },
        required: ["id", "estimatedDkk"],
      },
    },
  },
  required: ["estimates"],
};

export async function POST(request: NextRequest) {
  try {
    const apiKey = resolveGeminiApiKey(request.headers.get("x-gemini-api-key"));
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "Mangler Gemini API-nøgle for at estimere supermarkedspriser.",
        },
        { status: 400 }
      );
    }

    const body = (await request.json()) as {
      store?: SupermarketId;
      items?: Array<{ id: string; name: string; amount?: string; unit?: string }>;
    };

    const items = (body.items ?? []).slice(0, 40);
    if (items.length === 0) {
      return NextResponse.json({ estimates: [] });
    }

    const storeInfo = getSupermarketInfo(body.store ?? "rema1000");
    const ai = new GoogleGenAI({ apiKey });

    const listText = items
      .map(
        (it) =>
          `- id="${it.id}": ${[it.amount, it.unit, it.name].filter(Boolean).join(" ")}`
      )
      .join("\n");

    const prompt = `Du er en dansk indkøbs-prisberegner.
Estimér typiske almindelige danske butikspriser i DKK (kroner) for varerne nedenfor hos supermarkedet "${storeInfo.name}" i Danmark.

REGLER:
- Giv et realistisk dansk normalpris-estimat for den mindste almindelige pakke/størrelse man køber i ${storeInfo.name} til opskriften (f.eks. 1 liter sødmælk ca. 13-15 kr, 200 g smør ca. 22-26 kr, 1 pose løg ca. 10-14 kr, 500 g hakket kalv/flæsk ca. 40-50 kr).
- Hvis varen er en basisvare man typisk køber en hel pakke af (f.eks. "2 spsk karry" -> 1 bøtte karry, eller "1 tsk salt" -> 1 pakke salt), estimér prisen for én almindelig pakning i ${storeInfo.name}, og skriv kort hvad pakningen dækker i "packNote" (f.eks. "1 glas/bøtte", "500 g bakke", "1 liter").
- Returnér et positivt tal i DKK for hvert id.`;

    let rawText = "";
    let lastErr: unknown = null;

    for (const model of PRICE_MODELS) {
      try {
        const res = await ai.models.generateContent({
          model,
          contents: [
            {
              role: "user",
              parts: [{ text: `${prompt}\n\nVARER:\n${listText}` }],
            },
          ],
          config: {
            responseMimeType: "application/json",
            responseSchema: PRICE_SCHEMA,
            temperature: 0.2,
          },
        });
        if (res.text) {
          rawText = res.text;
          break;
        }
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes("404") ||
          msg.includes("NOT_FOUND") ||
          msg.includes("503") ||
          msg.includes("UNAVAILABLE") ||
          msg.includes("429") ||
          msg.includes("RESOURCE_EXHAUSTED")
        ) {
          continue;
        }
        throw err;
      }
    }

    if (!rawText) {
      throw lastErr instanceof Error
        ? lastErr
        : new Error("Kunne ikke hente prisestimater lige nu.");
    }

    const parsed = JSON.parse(rawText) as {
      estimates?: Array<{
        id: string;
        estimatedDkk: number;
        packNote?: string;
      }>;
    };

    return NextResponse.json({
      store: storeInfo.id,
      storeName: storeInfo.name,
      estimates: (parsed.estimates ?? []).filter(
        (e) => e && e.id && typeof e.estimatedDkk === "number" && e.estimatedDkk > 0
      ),
    });
  } catch (err) {
    console.error("estimate-prices error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Kunne ikke estimere priser lige nu.",
      },
      { status: 500 }
    );
  }
}
