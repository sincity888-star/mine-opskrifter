import { NextRequest, NextResponse } from "next/server";
import {
  createHouseholdSessionToken,
  HOUSEHOLD_AUTH_COOKIE,
  isHouseholdLockEnabled,
} from "@/lib/auth";

export async function POST(request: NextRequest) {
  if (!isHouseholdLockEnabled()) {
    return NextResponse.json({ ok: true, lockEnabled: false });
  }

  const expectedPassword = process.env.HOUSEHOLD_PASSWORD!.trim();
  const body = (await request.json().catch(() => ({}))) as {
    password?: string;
  };

  if (!body.password || body.password.trim() !== expectedPassword) {
    return NextResponse.json(
      { error: "Forkert adgangskode. Prøv igen." },
      { status: 401 }
    );
  }

  const token = await createHouseholdSessionToken(expectedPassword);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(HOUSEHOLD_AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 90, // 90 dage på mobil & tablet
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(HOUSEHOLD_AUTH_COOKIE);
  return res;
}
