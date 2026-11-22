export const HOUSEHOLD_AUTH_COOKIE = "mo_household_auth";

export function isHouseholdLockEnabled(): boolean {
  return Boolean(process.env.HOUSEHOLD_PASSWORD?.trim());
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

export async function createHouseholdSessionToken(
  password: string
): Promise<string> {
  return computeHmacHex(password, "mine-opskrifter-by-sincity-v1");
}

export async function verifyHouseholdSessionToken(
  token: string | undefined,
  password: string
): Promise<boolean> {
  if (!token) return false;
  const expected = await createHouseholdSessionToken(password);
  if (token.length !== expected.length) return false;
  let mismatch = 0;
  for (let i = 0; i < token.length; i++) {
    mismatch |= token.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return mismatch === 0;
}
