import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/storage/supabaseRepository";
import { isHouseholdLockEnabled } from "@/lib/auth";

export async function GET() {
  return NextResponse.json({
    hasServerGeminiKey: Boolean(process.env.GEMINI_API_KEY?.trim()),
    hasSupabase: isSupabaseConfigured(),
    hasHouseholdLock: isHouseholdLockEnabled(),
  });
}
