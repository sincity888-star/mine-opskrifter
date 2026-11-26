import { NextRequest, NextResponse } from "next/server";

function extractFirstUrl(raw: string): string {
  const m = raw.match(/https?:\/\/[^\s"'<>]+/i);
  return m ? m[0] : "";
}

/**
 * Fallback route handler if a browser submits the Web Share Target POST directly
 * before the Service Worker is controlling the page.
 */
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const rawUrl = String(formData.get("url") || "").trim();
    const rawText = String(formData.get("text") || "").trim();
    const foundUrl = extractFirstUrl(rawUrl) || extractFirstUrl(rawText);

    const target = new URL("/tilfoej", request.url);
    if (foundUrl) {
      target.searchParams.set("sharedUrl", foundUrl);
    } else {
      target.searchParams.set("tab", "screenshot");
    }
    return NextResponse.redirect(target, 303);
  } catch {
    return NextResponse.redirect(new URL("/tilfoej", request.url), 303);
  }
}

export async function GET(request: NextRequest) {
  const urlParam = request.nextUrl.searchParams.get("url") ?? "";
  const textParam = request.nextUrl.searchParams.get("text") ?? "";
  const foundUrl = extractFirstUrl(urlParam) || extractFirstUrl(textParam);
  const target = new URL("/tilfoej", request.url);
  if (foundUrl) {
    target.searchParams.set("sharedUrl", foundUrl);
  }
  return NextResponse.redirect(target, 302);
}
