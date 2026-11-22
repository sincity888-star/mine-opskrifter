export interface ExtractedTimer {
  id: string;
  label: string;
  seconds: number;
}

/**
 * Finds Danish duration phrases in a recipe step (e.g. "8–10 minutter", "18 min", "1,5 time")
 * and converts them into clickable kitchen timer definitions.
 */
export function extractTimersFromText(text: string): ExtractedTimer[] {
  const regex =
    /(\d+(?:[.,]\d+)?)\s*(?:[-–]\s*(\d+(?:[.,]\d+)?))?\s*(sekunder|sek\.?|minutter|minut|min\.?|timer|time|t\b)/gi;

  const timers: ExtractedTimer[] = [];
  const seenSeconds = new Set<number>();

  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const low = parseFloat(match[1].replace(",", "."));
    const high = match[2] ? parseFloat(match[2].replace(",", ".")) : null;
    const unitRaw = match[3].toLowerCase();

    // Use the upper-middle or primary value for ranges (e.g. "8-10 min" -> 8 min or 9 min; let's use lower bound for safety so food doesn't burn!)
    const chosenVal = high !== null ? low : low;
    if (Number.isNaN(chosenVal) || chosenVal <= 0) continue;

    let seconds = 0;
    let shortUnit = "min";
    if (unitRaw.startsWith("sek")) {
      seconds = Math.round(chosenVal);
      shortUnit = "sek";
    } else if (unitRaw.startsWith("min")) {
      seconds = Math.round(chosenVal * 60);
      shortUnit = "min";
    } else {
      seconds = Math.round(chosenVal * 3600);
      shortUnit = chosenVal === 1 ? "time" : "timer";
    }

    // Ignore absurdly long overnight fermentation (> 4 hours) as an active kitchen alarm timer?
    // Actually keep up to 24 hours, users can still tap if helpful, just deduplicate identical times per step.
    if (seconds <= 0 || seenSeconds.has(seconds)) continue;
    seenSeconds.add(seconds);

    const displayVal = String(chosenVal).replace(".", ",");
    timers.push({
      id: `${seconds}-${timers.length}`,
      label: `${displayVal} ${shortUnit}`,
      seconds,
    });
  }

  return timers;
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;

  const pad = (n: number) => String(n).padStart(2, "0");
  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

/**
 * Plays a gentle 3-note warm kitchen chime using the browser Web Audio API.
 */
export function playKitchenChime(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const notes = [587.33, 739.99, 880.0]; // D5 - F#5 - A5 (warm major triad)
    const now = ctx.currentTime;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);

      gain.gain.setValueAtTime(0.001, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.16 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.16 + 0.65);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.7);
    });
  } catch {
    // Ignore audio errors if blocked by browser policy
  }
}
