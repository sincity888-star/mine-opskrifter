"use client";

import React, { useState } from "react";
import { BookmarkPlus, Check, Loader2, Send, Sparkles, X } from "lucide-react";
import { Recipe } from "@/types/recipe";
import { scaleAmount } from "@/lib/formatters";
import { getStoredClientGeminiKey } from "@/lib/storage";
import { useApp } from "./AppProvider";

interface KitchenHelperModalProps {
  recipe: Recipe;
  servings: number;
  onSaveNote: (newNoteText: string) => Promise<void>;
  onClose: () => void;
}

const PRESET_QUESTIONS = [
  {
    label: "Mangler en ingrediens?",
    prompt:
      "Hvilke af ingredienserne i denne ret kan nemmest erstattes, hvis man mangler noget i køleskabet, og med hvad?",
  },
  {
    label: "Lav i airfryer",
    prompt:
      "Kan denne ret (eller dele af den) laves i airfryer? Giv konkrete grader i °C og minuttal.",
  },
  {
    label: "Gør vegetarisk",
    prompt:
      "Hvordan gør jeg denne opskrift vegetarisk uden at miste smag og fylde?",
  },
  {
    label: "Gør børnevenlig",
    prompt:
      "Hvordan kan jeg tilpasse denne ret, så den er ekstra børnevenlig og mild?",
  },
] as const;

export function KitchenHelperModal({
  recipe,
  servings,
  onSaveNote,
  onClose,
}: KitchenHelperModalProps) {
  const { showToast } = useApp();
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const [noteSuggestion, setNoteSuggestion] = useState("");
  const [savedNote, setSavedNote] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scaleFactor = servings / (recipe.servings || 4);

  const askHelper = async (q: string) => {
    const cleanQ = q.trim();
    if (!cleanQ || loading) return;

    setError(null);
    setAnswer(null);
    setSavedNote(false);
    setLoading(true);
    setQuestion(cleanQ);

    try {
      const clientKey = getStoredClientGeminiKey();
      const res = await fetch("/api/kitchen-helper", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(clientKey ? { "x-gemini-api-key": clientKey } : {}),
        },
        body: JSON.stringify({
          title: recipe.title,
          servings,
          ingredients: recipe.ingredients.map((i) => {
            const s = scaleAmount(i.amount, scaleFactor);
            return [s, i.unit, i.name].filter(Boolean).join(" ");
          }),
          steps: recipe.steps.map((s) => s.text),
          question: cleanQ,
        }),
      });
      const data = (await res.json()) as {
        answer?: string;
        noteSuggestion?: string;
        error?: string;
      };
      if (!res.ok || !data.answer) {
        throw new Error(data.error || "Kunne ikke få svar lige nu.");
      }
      setAnswer(data.answer);
      setNoteSuggestion(data.noteSuggestion || data.answer);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Der opstod en fejl."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSaveToNotes = async () => {
    const textToAdd = noteSuggestion || answer;
    if (!textToAdd) return;
    const combined = recipe.notes
      ? `${recipe.notes}\n• ${textToAdd}`
      : textToAdd;
    await onSaveNote(combined);
    setSavedNote(true);
    showToast("Tilføjet til dine noter på opskriften!");
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AI-Køkkenhjælper"
      className="fixed inset-0 z-50 bg-[#26211D]/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-[#FAF7F2] rounded-t-3xl sm:rounded-3xl border border-[#E8DFD3] shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-white border-b border-[#E8DFD3] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-[#26211D] text-[#E6B36A] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C25E3E]">
                AI-Køkkenhjælper
              </p>
              <h2 className="font-editorial text-lg font-semibold text-[#26211D] truncate">
                {recipe.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Luk"
            className="h-9 w-9 rounded-full bg-[#F3ECE2] flex items-center justify-center text-[#6E6359]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* 1-click Presets */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6E6359]">
              Hurtige spørgsmål
            </p>
            <div className="flex flex-wrap gap-2">
              {PRESET_QUESTIONS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  disabled={loading}
                  onClick={() => void askHelper(preset.prompt)}
                  className="rounded-full bg-white border border-[#E8DFD3] hover:border-[#C25E3E] hover:text-[#C25E3E] px-3.5 py-1.5 text-xs font-semibold text-[#26211D] transition-colors disabled:opacity-50"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Question Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void askHelper(question);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="F.eks. 'Jeg har ikke piskefløde – hvad kan jeg bruge?'"
              className="flex-1 rounded-2xl bg-white border border-[#E8DFD3] px-4 py-3 text-sm text-[#26211D] focus:outline-none focus:border-[#C25E3E]"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="inline-flex items-center justify-center rounded-2xl bg-[#C25E3E] hover:bg-[#A94D30] text-white px-4 py-3 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </button>
          </form>

          {/* Loading State */}
          {loading && (
            <div className="rounded-2xl bg-white border border-[#E8DFD3] p-5 flex items-center gap-3 text-sm text-[#6E6359]">
              <Loader2 className="w-5 h-5 animate-spin text-[#C25E3E]" />
              <span>Køkkenhjælperen kigger på dine ingredienser...</span>
            </div>
          )}

          {/* Answer */}
          {answer && !loading && (
            <div className="rounded-2xl bg-white border border-[#D3E0D2] p-4 sm:p-5 space-y-3 shadow-xs">
              <p className="text-sm sm:text-[15px] text-[#26211D] leading-relaxed whitespace-pre-line">
                {answer}
              </p>

              <div className="pt-2 border-t border-[#F3ECE2] flex justify-end">
                <button
                  type="button"
                  disabled={savedNote}
                  onClick={() => void handleSaveToNotes()}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                    savedNote
                      ? "bg-[#ECF2EC] text-[#4A6248]"
                      : "bg-[#F3ECE2] hover:bg-[#EAE0D3] text-[#26211D]"
                  }`}
                >
                  {savedNote ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Gemt i dine noter
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="w-3.5 h-3.5 text-[#C25E3E]" />
                      Gem tip i noter
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {error && (
            <p className="text-xs text-[#9E3A2B] bg-[#FDF1EE] border border-[#F2CFC7] rounded-xl px-3 py-2">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
