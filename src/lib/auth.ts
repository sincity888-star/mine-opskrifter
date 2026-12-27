export const HOUSEHOLD_AUTH_COOKIE = "mo_household_auth";
export const HOUSEHOLD_ID_COOKIE = "mo_household_id";

export interface HouseholdSession {
  householdId: string;
  householdName: string;
}

export function isHouseholdLockEnabled(): boolean {
  return Boolean(process.env.HOUSEHOLD_PASSWORD?.trim());
}

export function getSessionSecret(): string {
  return (
    process.env.HOUSEHOLD_PASSWORD?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    "mine-opskrifter-by-sincity-secret"
  );
}

function utf8ToBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlToUtf8(b64url: string): string {
  const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

async function computeHmacHex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function hashFamilyCode(code: string): Promise<string> {
  const normalized = code.trim().toLowerCase();
  const enc = new TextEncoder();
  const data = enc.encode(`mo-family-code-v1:${normalized}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function createHouseholdSessionToken(
  session: HouseholdSession
): Promise<string> {
  const payload = utf8ToBase64Url(
    JSON.stringify({ hid: session.householdId, name: session.householdName })
  );
  const sig = await computeHmacHex(getSessionSecret(), payload);
  return `${payload}.${sig}`;
}

export async function verifyHouseholdSessionToken(
  token: string | undefined
): Promise<HouseholdSession | null> {
  if (!token) return null;
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return null;

  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = await computeHmacHex(getSessionSecret(), payload);

  if (sig.length !== expectedSig.length) return null;
  let mismatch = 0;
  for (let i = 0; i < sig.length; i++) {
    mismatch |= sig.charCodeAt(i) ^ expectedSig.charCodeAt(i);
  }
  if (mismatch !== 0) return null;

  try {
    const parsed = JSON.parse(base64UrlToUtf8(payload)) as {
      hid?: string;
      name?: string;
    };
    if (!parsed.hid || !parsed.name) return null;
    return {
      householdId: parsed.hid,
      householdName: parsed.name,
    };
  } catch {
    return null;
  }
}

export function getClientHouseholdId(): string | null {
  if (typeof document === "undefined") return null;
  const cookies = document.cookie.split(";");
  for (const raw of cookies) {
    const [k, ...rest] = raw.trim().split("=");
    if (k === HOUSEHOLD_ID_COOKIE) {
      const value = decodeURIComponent(rest.join("=")).trim();
      if (!value || value === "legacy") return null;
      return value;
    }
  }
  return null;
}
