import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  createHouseholdSessionToken,
  hashFamilyCode,
  HOUSEHOLD_AUTH_COOKIE,
  HOUSEHOLD_ID_COOKIE,
  isHouseholdLockEnabled,
  verifyHouseholdSessionToken,
} from "@/lib/auth";
import { SEED_RECIPES } from "@/lib/seedData";

function getServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return null;
  return createClient(url, key);
}

function isMissingHouseholdsTable(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const msg = (err.message ?? "").toLowerCase();
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    msg.includes("households") && (msg.includes("does not exist") || msg.includes("could not find"))
  );
}

async function attachSessionCookies(
  res: NextResponse,
  householdId: string,
  householdName: string
) {
  const token = await createHouseholdSessionToken({
    householdId,
    householdName,
  });
  const maxAge = 60 * 60 * 24 * 90; // 90 dage på mobil & tablet
  const isProd = process.env.NODE_ENV === "production";

  res.cookies.set(HOUSEHOLD_AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge,
  });
  res.cookies.set(HOUSEHOLD_ID_COOKIE, householdId, {
    httpOnly: false,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge,
  });
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(HOUSEHOLD_AUTH_COOKIE)?.value;
  const session = await verifyHouseholdSessionToken(token);
  if (!session) {
    return NextResponse.json({
      authenticated: false,
      householdId: null,
      householdName: null,
      lockEnabled: isHouseholdLockEnabled(),
    });
  }
  return NextResponse.json({
    authenticated: true,
    householdId: session.householdId,
    householdName: session.householdName,
    lockEnabled: isHouseholdLockEnabled(),
  });
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as {
    mode?: "login" | "register";
    password?: string;
    familyName?: string;
    includeSeedRecipes?: boolean;
  };

  const mode = body.mode === "register" ? "register" : "login";
  const code = (body.password ?? "").trim();

  if (!code) {
    return NextResponse.json(
      { error: "Indtast venligst en familiekode." },
      { status: 400 }
    );
  }

  const supabase = getServerSupabase();
  const expectedOwnerCode = process.env.HOUSEHOLD_PASSWORD?.trim() ?? "";
  const codeHash = await hashFamilyCode(code);

  // --- REGISTER NEW FAMILY CODE ---
  if (mode === "register") {
    const familyName = (body.familyName ?? "").trim();
    if (familyName.length < 2 || familyName.length > 50) {
      return NextResponse.json(
        { error: "Indtast et familienavn på mellem 2 og 50 tegn." },
        { status: 400 }
      );
    }
    if (code.length < 6 || code.length > 64) {
      return NextResponse.json(
        { error: "Familiekoden skal være mindst 6 tegn lang." },
        { status: 400 }
      );
    }
    if (!supabase) {
      return NextResponse.json(
        { error: "Supabase er ikke konfigureret på serveren endnu." },
        { status: 503 }
      );
    }

    const { data: created, error: createErr } = await supabase
      .from("households")
      .insert({ name: familyName, code_hash: codeHash })
      .select("id, name")
      .single();

    if (createErr) {
      if (isMissingHouseholdsTable(createErr)) {
        return NextResponse.json(
          {
            error:
              "Databasen er ikke opdateret til flere familiekoder endnu. Kør supabase/migration_familiekoder.sql i Supabase SQL Editor.",
          },
          { status: 503 }
        );
      }
      if (createErr.code === "23505") {
        return NextResponse.json(
          { error: "Den familiekode er allerede i brug. Vælg en anden kode." },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: `Kunne ikke oprette familiekode: ${createErr.message}` },
        { status: 500 }
      );
    }

    // Optionally seed starter recipes for the new family
    if (body.includeSeedRecipes !== false) {
      const seedRows = SEED_RECIPES.map((r) => ({
        id: crypto.randomUUID(),
        household_id: created.id,
        title: r.title,
        description: r.description,
        image_url: r.imageUrl,
        category: r.category,
        tags: r.tags,
        prep_minutes: r.prepMinutes,
        cook_minutes: r.cookMinutes,
        servings: r.servings,
        ingredients: r.ingredients,
        steps: r.steps,
        notes: r.notes,
        source_url: r.sourceUrl,
        source_type: r.sourceType,
        is_favorite: r.isFavorite,
      }));
      await supabase.from("recipes").insert(seedRows);
    }

    const res = NextResponse.json({
      ok: true,
      household: { id: created.id, name: created.name },
    });
    await attachSessionCookies(res, created.id, created.name);
    return res;
  }

  // --- LOGIN WITH EXISTING FAMILY CODE ---
  if (supabase) {
    const { data: found, error: lookupErr } = await supabase
      .from("households")
      .select("id, name")
      .eq("code_hash", codeHash)
      .maybeSingle();

    if (found) {
      // If owner logs in and there happen to be unclaimed legacy rows, claim them safely
      if (
        expectedOwnerCode &&
        code.toLowerCase() === expectedOwnerCode.toLowerCase()
      ) {
        await Promise.all([
          supabase
            .from("recipes")
            .update({ household_id: found.id })
            .is("household_id", null),
          supabase
            .from("shopping_items")
            .update({ household_id: found.id })
            .is("household_id", null),
          supabase
            .from("meal_plans")
            .update({ household_id: found.id })
            .is("household_id", null),
        ]);
      }

      const res = NextResponse.json({
        ok: true,
        household: { id: found.id, name: found.name },
      });
      await attachSessionCookies(res, found.id, found.name);
      return res;
    }

    // First-time auto-setup for the owner's original HOUSEHOLD_PASSWORD
    if (
      expectedOwnerCode &&
      code.toLowerCase() === expectedOwnerCode.toLowerCase()
    ) {
      if (isMissingHouseholdsTable(lookupErr)) {
        // Fallback before SQL migration has been run
        const res = NextResponse.json({
          ok: true,
          household: { id: "legacy", name: "Mine Opskrifter · Sincity" },
        });
        await attachSessionCookies(res, "legacy", "Mine Opskrifter · Sincity");
        return res;
      }

      const { data: ownerHousehold, error: ownerErr } = await supabase
        .from("households")
        .insert({
          name: "Mine Opskrifter · Sincity",
          code_hash: codeHash,
        })
        .select("id, name")
        .single();

      if (!ownerErr && ownerHousehold) {
        await Promise.all([
          supabase
            .from("recipes")
            .update({ household_id: ownerHousehold.id })
            .is("household_id", null),
          supabase
            .from("shopping_items")
            .update({ household_id: ownerHousehold.id })
            .is("household_id", null),
          supabase
            .from("meal_plans")
            .update({ household_id: ownerHousehold.id })
            .is("household_id", null),
        ]);

        const res = NextResponse.json({
          ok: true,
          household: { id: ownerHousehold.id, name: ownerHousehold.name },
        });
        await attachSessionCookies(res, ownerHousehold.id, ownerHousehold.name);
        return res;
      }
    }
  } else if (
    expectedOwnerCode &&
    code.toLowerCase() === expectedOwnerCode.toLowerCase()
  ) {
    const res = NextResponse.json({
      ok: true,
      household: { id: "legacy", name: "Husstand" },
    });
    await attachSessionCookies(res, "legacy", "Husstand");
    return res;
  }

  return NextResponse.json(
    { error: "Forkert familiekode. Prøv igen eller opret en ny familiekode." },
    { status: 401 }
  );
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(HOUSEHOLD_AUTH_COOKIE);
  res.cookies.delete(HOUSEHOLD_ID_COOKIE);
  return res;
}
