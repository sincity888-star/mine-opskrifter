import { NextRequest, NextResponse } from "next/server";
import {
  HOUSEHOLD_AUTH_COOKIE,
  isHouseholdLockEnabled,
  verifyHouseholdSessionToken,
} from "@/lib/auth";

const PUBLIC_PATHS = [
  "/login",
  "/del",
  "/api/auth",
  "/manifest.webmanifest",
  "/sw.js",
  "/favicon.ico",
];

export async function middleware(request: NextRequest) {
  if (!isHouseholdLockEnabled()) {
    return NextResponse.next();
  }

  const { pathname } = request.nextUrl;

  if (
    PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`)) ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/icons") ||
    pathname.startsWith("/demo")
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get(HOUSEHOLD_AUTH_COOKIE)?.value;
  const expectedPassword = process.env.HOUSEHOLD_PASSWORD!.trim();
  const valid = await verifyHouseholdSessionToken(token, expectedPassword);

  if (valid) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: "Ikke logget ind. Lås appen op først." },
      { status: 401 }
    );
  }

  const loginUrl = new URL("/login", request.url);
  if (pathname !== "/") {
    loginUrl.searchParams.set("next", pathname);
  }
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
