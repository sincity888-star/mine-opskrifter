"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  List,
  Mic,
  MicOff,
  Timer,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Recipe } from "@/types/recipe";
import { scaleAmount } from "@/lib/formatters";
import { extractTimersFromText, formatCountdown } from "@/lib/timerUtils";
import { matchIngredientsInStep } from "@/lib/ingredientMatcher";
import {
  createVoiceCommandListener,
  isSpeechSynthesisSupported,
  isVoiceCommandsSupported,
  speakDanish,
  stopSpeaking,
  VoiceCommand,
} from "@/lib/speechUtils";
import { useApp } from "./AppProvider";

interface CookingFocusModalProps {
  recipe: Recipe;
  servings: number;
  checkedIngredients: Set<string>;
  onToggleIngredient: (id: string) => void;
  onClose: () => void;
}

export function CookingFocusModal({
  recipe,
  servings,
  checkedIngredients,
  onToggleIngredient,
  onClose,
}: CookingFocusModalProps) {
  const { timers, startTimer } = useApp();
  const [stepIdx, setStepIdx] = useState(0);
  const [showIngredients, setShowIngredients] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [listening, setListening] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const voiceListenerRef = useRef<{ start: () => void; stop: () => void } | null>(
    null
  );

  const speechSupported = useMemo(() => isSpeechSynthesisSupported(), []);
  const voiceSupported = useMemo(() => isVoiceCommandsSupported(), []);

  const steps = recipe.steps;
  const totalSteps = steps.length;
  const currentStep = steps[stepIdx];
  const scaleFactor = servings / (recipe.servings || 4);
  const stepTimers = currentStep ? extractTimersFromText(currentStep.text) : [];
  const stepIngredients = useMemo(
    () =>
      currentStep
        ? matchIngredientsInStep(
            currentStep.text,
            recipe.ingredients,
            scaleFactor
          )
        : [],
    [currentStep, recipe.ingredients, scaleFactor]
  );

  const speakCurrentStep = useCallback(
    (idxToSpeak: number) => {
      const target = steps[idxToSpeak];
      if (!target) return;
      speakDanish(`Trin ${idxToSpeak + 1}. ${target.text}`, {
        onStart: () => setSpeaking(true),
        onEnd: () => setSpeaking(false),
      });
    },
    [steps]
  );

  useEffect(() => {
    if (autoSpeak && !showIngredients && currentStep) {
      speakCurrentStep(stepIdx);
    }
  }, [stepIdx, autoSpeak, showIngredients, currentStep, speakCurrentStep]);

  // Clean up speech & voice listener on close/unmount
  useEffect(() => {
    return () => {
      stopSpeaking();
      voiceListenerRef.current?.stop();
    };
  }, []);

  const handleToggleVoice = () => {
    if (listening) {
      voiceListenerRef.current?.stop();
      setListening(false);
      return;
    }
    if (!voiceListenerRef.current) {
      voiceListenerRef.current = createVoiceCommandListener(
        (cmd: VoiceCommand) => {
          if (cmd === "next") {
            setShowIngredients(false);
            setStepIdx((i) => Math.min(totalSteps - 1, i + 1));
          } else if (cmd === "prev") {
            setShowIngredients(false);
            setStepIdx((i) => Math.max(0, i - 1));
          } else if (cmd === "repeat") {
            setStepIdx((curr) => {
              speakCurrentStep(curr);
              return curr;
            });
          } else if (cmd === "ingredients") {
            setShowIngredients((v) => !v);
          }
        },
        (isNowListening) => setListening(isNowListening)
      );
    }
    voiceListenerRef.current.start();
  };

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setStepIdx((i) => Math.min(totalSteps - 1, i + 1));
      if (e.key === "ArrowLeft") setStepIdx((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [totalSteps, onClose]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = endX - touchStartX.current;
    if (diff < -60 && stepIdx < totalSteps - 1) {
      setStepIdx((i) => i + 1);
    } else if (diff > 60 && stepIdx > 0) {
      setStepIdx((i) => i - 1);
    }
    touchStartX.current = null;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#FAF7F2] flex flex-col safe-top safe-bottom"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Top Bar */}
      <header className="px-4 sm:px-8 py-4 border-b border-[#E8DFD3] flex items-center justify-between gap-3 bg-white/80 backdrop-blur-md">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C25E3E]">
            Fokus-madlavning · {servings} pers.
          </p>
          <h2 className="font-editorial text-lg sm:text-xl font-semibold text-[#26211D] truncate">
            {recipe.title}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {speechSupported && !showIngredients && currentStep && (
            <button
              type="button"
              onClick={() => {
                if (speaking) {
                  stopSpeaking();
                  setSpeaking(false);
                  setAutoSpeak(false);
                } else {
                  setAutoSpeak(true);
                  speakCurrentStep(stepIdx);
                }
              }}
              title={speaking ? "Stop oplæsning" : "Læs trin højt på dansk"}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs sm:text-sm font-semibold border transition-colors ${
                speaking || autoSpeak
                  ? "bg-[#5A7358] text-white border-[#5A7358]"
                  : "bg-[#F3ECE2] text-[#26211D] border-[#E8DFD3]"
              }`}
            >
              {speaking || autoSpeak ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">
                {speaking ? "Læser..." : autoSpeak ? "Auto-læs" : "Læs højt"}
              </span>
            </button>
          )}

          {voiceSupported && (
            <button
              type="button"
              onClick={handleToggleVoice}
              title="Håndfri stemmestyring (sig 'næste', 'tilbage', 'gentag')"
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs sm:text-sm font-semibold border transition-colors ${
                listening
                  ? "bg-[#C25E3E] text-white border-[#C25E3E] animate-pulse"
                  : "bg-[#F3ECE2] text-[#26211D] border-[#E8DFD3]"
              }`}
            >
              {listening ? (
                <Mic className="w-4 h-4" />
              ) : (
                <MicOff className="w-4 h-4" />
              )}
              <span className="hidden md:inline">
                {listening ? "Lytter" : "Stemme"}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowIngredients((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold border transition-colors ${
              showIngredients
                ? "bg-[#26211D] text-white border-[#26211D]"
                : "bg-[#F3ECE2] text-[#26211D] border-[#E8DFD3]"
            }`}
          >
            <List className="w-4 h-4" />
            <span className="hidden sm:inline">Ingredienser</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Luk fokusvisning"
            className="h-10 w-10 rounded-full bg-[#F3ECE2] hover:bg-[#EAE0D3] flex items-center justify-center text-[#26211D]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Progress bar */}
      {totalSteps > 0 && (
        <div className="h-1.5 w-full bg-[#EFE7DC]">
          <div
            className="h-full bg-[#C25E3E] transition-all duration-300"
            style={{ width: `${((stepIdx + 1) / totalSteps) * 100}%` }}
          />
        </div>
      )}

      {/* Active timers pill strip if running */}
      {timers.length > 0 && (
        <div className="px-4 sm:px-8 pt-3 flex flex-wrap gap-2">
          {timers.map((t) => (
            <span
              key={t.id}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                t.finished
                  ? "bg-[#C25E3E] text-white animate-pulse"
                  : "bg-[#26211D] text-[#FAF7F2]"
              }`}
            >
              <Timer className="w-3.5 h-3.5" />
              {t.label}: {t.finished ? "Færdig!" : formatCountdown(t.remainingSeconds)}
            </span>
          ))}
        </div>
      )}

      {/* Main Stage */}
      <div className="flex-1 overflow-y-auto px-5 sm:px-10 py-6 flex flex-col justify-center max-w-3xl mx-auto w-full">
        {showIngredients ? (
          <div className="rounded-3xl bg-white border border-[#E8DFD3] p-5 sm:p-7 shadow-sm space-y-3 my-auto">
            <div className="flex items-center justify-between pb-2 border-b border-[#F3ECE2]">
              <h3 className="font-editorial text-2xl font-semibold text-[#26211D]">
                Ingredienser ({servings} pers.)
              </h3>
              <button
                type="button"
                onClick={() => setShowIngredients(false)}
                className="text-xs font-semibold text-[#C25E3E]"
              >
                Tilbage til trin {stepIdx + 1}
              </button>
            </div>
            <ul className="divide-y divide-[#F3ECE2]">
              {recipe.ingredients.map((ing) => {
                const checked = checkedIngredients.has(ing.id);
                const scaled = scaleAmount(ing.amount, scaleFactor);
                return (
                  <li key={ing.id}>
                    <button
                      type="button"
                      onClick={() => onToggleIngredient(ing.id)}
                      className="w-full flex items-center gap-3 py-3 text-left"
                    >
                      <span
                        className={`h-6 w-6 rounded-md border flex items-center justify-center shrink-0 ${
                          checked
                            ? "bg-[#5A7358] border-[#5A7358] text-white"
                            : "border-[#D4C7B7] bg-white"
                        }`}
                      >
                        {checked && <Check className="w-4 h-4" strokeWidth={3} />}
                      </span>
                      <span
                        className={`text-base sm:text-lg ${
                          checked ? "line-through text-[#9A8E83]" : "text-[#26211D]"
                        }`}
                      >
                        {(scaled || ing.unit) && (
                          <strong className="font-semibold mr-1.5">
                            {[scaled, ing.unit].filter(Boolean).join(" ")}
                          </strong>
                        )}
                        {ing.name}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : currentStep ? (
          <div className="space-y-6 my-auto">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#F7EAE4] text-[#C25E3E] px-4 py-1.5 text-sm font-bold">
              Trin {stepIdx + 1} af {totalSteps}
            </div>

            <p className="font-editorial text-2xl sm:text-3xl md:text-4xl text-[#26211D] leading-snug">
              {currentStep.text}
            </p>

            {stepIngredients.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {stepIngredients.map((si) => (
                  <span
                    key={si.id}
                    className="inline-flex items-center rounded-full bg-[#ECF2EC] border border-[#D3E0D2] text-[#3F563E] px-3.5 py-1.5 text-xs sm:text-sm font-semibold"
                  >
                    {si.label}
                  </span>
                ))}
              </div>
            )}

            {listening && (
              <p className="text-xs text-[#C25E3E] font-medium">
                🎙️ Håndfri aktiv: Sig &ldquo;næste&rdquo;, &ldquo;tilbage&rdquo;, &ldquo;gentag&rdquo; eller &ldquo;ingredienser&rdquo;
              </p>
            )}

            {stepTimers.length > 0 && (
              <div className="flex flex-wrap gap-2.5 pt-2">
                {stepTimers.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => startTimer(`Trin ${stepIdx + 1}: ${t.label}`, t.seconds)}
                    className="inline-flex items-center gap-2 rounded-full bg-[#26211D] hover:bg-[#3A322C] text-[#FAF7F2] px-5 py-3 text-sm sm:text-base font-semibold shadow-sm active:scale-95 transition-transform"
                  >
                    <Timer className="w-4 h-4 text-[#E6B36A]" />
                    Start timer: {t.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <p className="text-center text-[#6E6359]">Ingen trin fundet i opskriften.</p>
        )}
      </div>

      {/* Bottom Huge Step Controls */}
      <footer className="px-4 sm:px-8 py-4 border-t border-[#E8DFD3] bg-white flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
          disabled={stepIdx === 0}
          className="inline-flex items-center gap-2 rounded-2xl bg-[#F3ECE2] hover:bg-[#EAE0D3] text-[#26211D] px-5 py-4 text-base font-semibold disabled:opacity-35"
        >
          <ChevronLeft className="w-5 h-5" />
          Forrige
        </button>

        <span className="text-xs text-[#8E8176] hidden sm:inline">
          Swipe eller brug piletaster
        </span>

        {stepIdx < totalSteps - 1 ? (
          <button
            type="button"
            onClick={() => setStepIdx((i) => Math.min(totalSteps - 1, i + 1))}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#C25E3E] hover:bg-[#A94D30] text-white px-7 py-4 text-base font-semibold shadow-sm"
          >
            Næste trin
            <ChevronRight className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#5A7358] hover:bg-[#4B6149] text-white px-7 py-4 text-base font-semibold shadow-sm"
          >
            <Check className="w-5 h-5" />
            Færdig!
          </button>
        )}
      </footer>
    </div>
  );
}
