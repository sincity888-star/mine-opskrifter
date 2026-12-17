export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

export function speakDanish(
  text: string,
  options?: { onStart?: () => void; onEnd?: () => void; rate?: number }
): void {
  if (!isSpeechSynthesisSupported() || !text.trim()) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "da-DK";
    utterance.rate = options?.rate ?? 0.98;

    const voices = window.speechSynthesis.getVoices();
    const danishVoice = voices.find((v) =>
      v.lang.toLowerCase().startsWith("da")
    );
    if (danishVoice) {
      utterance.voice = danishVoice;
    }

    utterance.onstart = () => options?.onStart?.();
    utterance.onend = () => options?.onEnd?.();
    utterance.onerror = () => options?.onEnd?.();

    window.speechSynthesis.speak(utterance);
  } catch {
    options?.onEnd?.();
  }
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}

export type VoiceCommand = "next" | "prev" | "repeat" | "ingredients";

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function isVoiceCommandsSupported(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function parseDanishVoiceCommand(transcript: string): VoiceCommand | null {
  const lower = transcript.toLowerCase().trim();
  if (
    lower.includes("næste") ||
    lower.includes("videre") ||
    lower.includes("next")
  ) {
    return "next";
  }
  if (
    lower.includes("tilbage") ||
    lower.includes("forrige") ||
    lower.includes("back")
  ) {
    return "prev";
  }
  if (
    lower.includes("gentag") ||
    lower.includes("læs") ||
    lower.includes("igen")
  ) {
    return "repeat";
  }
  if (lower.includes("ingrediens")) {
    return "ingredients";
  }
  return null;
}

export function createVoiceCommandListener(
  onCommand: (cmd: VoiceCommand) => void,
  onStatusChange?: (listening: boolean) => void
): { start: () => void; stop: () => void } {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) {
    return { start: () => {}, stop: () => {} };
  }

  let active = false;
  let recognition: SpeechRecognitionLike | null = null;

  const start = () => {
    if (active) return;
    active = true;
    try {
      recognition = new Ctor();
      recognition.lang = "da-DK";
      recognition.continuous = true;
      recognition.interimResults = false;

      recognition.onresult = (event) => {
        const idx = event.results.length - 1;
        const transcript = event.results[idx]?.[0]?.transcript ?? "";
        const cmd = parseDanishVoiceCommand(transcript);
        if (cmd) {
          onCommand(cmd);
        }
      };

      recognition.onerror = (ev) => {
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
          active = false;
          onStatusChange?.(false);
        }
      };

      recognition.onend = () => {
        if (active) {
          try {
            recognition?.start();
          } catch {
            active = false;
            onStatusChange?.(false);
          }
        } else {
          onStatusChange?.(false);
        }
      };

      recognition.start();
      onStatusChange?.(true);
    } catch {
      active = false;
      onStatusChange?.(false);
    }
  };

  const stop = () => {
    active = false;
    try {
      recognition?.stop();
    } catch {
      // Ignore
    }
    recognition = null;
    onStatusChange?.(false);
  };

  return { start, stop };
}
