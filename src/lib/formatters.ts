export function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // UUIDv4 fallback compatible with Postgres UUID columns
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function formatDuration(
  prepMinutes: number | null,
  cookMinutes: number | null
): string {
  const total = (prepMinutes ?? 0) + (cookMinutes ?? 0);
  if (total <= 0) return "";
  if (total < 60) return `${total} min`;
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (mins === 0) return `${hours} t`;
  return `${hours} t ${mins} min`;
}

const UNICODE_FRACTIONS: Record<string, number> = {
  "¼": 0.25,
  "½": 0.5,
  "¾": 0.75,
  "⅓": 1 / 3,
  "⅔": 2 / 3,
  "⅛": 0.125,
};

function parseSingleNumber(raw: string): number | null {
  const str = raw.trim().replace(",", ".");
  if (!str) return null;

  // Mixed unicode fraction e.g. "1 ½" or "1½"
  for (const [sym, val] of Object.entries(UNICODE_FRACTIONS)) {
    if (str === sym) return val;
    if (str.endsWith(sym)) {
      const whole = parseFloat(str.slice(0, -sym.length).trim());
      if (!Number.isNaN(whole)) return whole + val;
    }
  }

  // Mixed fraction e.g. "1 1/2"
  const mixedMatch = str.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixedMatch) {
    const whole = Number(mixedMatch[1]);
    const num = Number(mixedMatch[2]);
    const den = Number(mixedMatch[3]);
    if (den !== 0) return whole + num / den;
  }

  // Simple fraction e.g. "1/2"
  const fracMatch = str.match(/^(\d+)\/(\d+)$/);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    if (den !== 0) return num / den;
  }

  if (/^\d+(\.\d+)?$/.test(str)) {
    return parseFloat(str);
  }

  return null;
}

function formatDanishNumber(value: number): string {
  if (value <= 0) return "";
  // Friendly fractions for small kitchen values
  const rounded = Math.round(value * 100) / 100;
  const whole = Math.floor(rounded);
  const frac = rounded - whole;

  const near = (target: number) => Math.abs(frac - target) < 0.03;

  if (rounded < 10) {
    if (near(0)) return `${whole}`;
    if (near(0.25)) return whole > 0 ? `${whole}¼` : "¼";
    if (near(0.5)) return whole > 0 ? `${whole}½` : "½";
    if (near(0.75)) return whole > 0 ? `${whole}¾` : "¾";
    if (near(1 / 3)) return whole > 0 ? `${whole}⅓` : "⅓";
    if (near(2 / 3)) return whole > 0 ? `${whole}⅔` : "⅔";
  }

  if (rounded >= 100) {
    return `${Math.round(rounded)}`;
  }

  const fixed = Number.isInteger(rounded)
    ? `${rounded}`
    : (Math.round(rounded * 10) / 10).toString().replace(".", ",");

  return fixed;
}

export function scaleAmount(amount: string, factor: number): string {
  const trimmed = amount.trim();
  if (!trimmed || Math.abs(factor - 1) < 0.001) return trimmed;

  // Handle ranges like "2-3" or "2 - 3"
  const rangeMatch = trimmed.match(/^(.+?)\s*[-–]\s*(.+)$/);
  if (rangeMatch) {
    const low = parseSingleNumber(rangeMatch[1]);
    const high = parseSingleNumber(rangeMatch[2]);
    if (low !== null && high !== null) {
      return `${formatDanishNumber(low * factor)}–${formatDanishNumber(high * factor)}`;
    }
  }

  const num = parseSingleNumber(trimmed);
  if (num !== null) {
    return formatDanishNumber(num * factor);
  }

  return trimmed;
}

export function extractDomain(url: string): string {
  if (!url) return "";
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
