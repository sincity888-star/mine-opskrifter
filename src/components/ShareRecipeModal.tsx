"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  ExternalLink,
  FileText,
  Printer,
  Share2,
  X,
} from "lucide-react";
import { Recipe } from "@/types/recipe";
import { formatDuration, scaleAmount } from "@/lib/formatters";
import { RecipeCover } from "./RecipeCover";
import { useApp } from "./AppProvider";

interface ShareRecipeModalProps {
  recipe: Recipe;
  servings: number;
  onClose: () => void;
}

export function formatRecipeAsShareText(
  recipe: Recipe,
  servings: number,
  shareUrl: string
): string {
  const baseServings = recipe.servings || 4;
  const factor = servings / baseServings;
  const dur = formatDuration(recipe.prepMinutes, recipe.cookMinutes);

  const lines: string[] = [
    `🍽️ ${recipe.title}`,
    `(${servings} pers.${dur ? ` · ${dur}` : ""})`,
    "",
    "INGREDIENSER:",
    ...recipe.ingredients.map((ing) => {
      const scaled = scaleAmount(ing.amount, factor);
      const qty = [scaled, ing.unit].filter(Boolean).join(" ");
      return `• ${qty ? `${qty} ` : ""}${ing.name}`;
    }),
    "",
    "FREMGANGSMÅDE:",
    ...recipe.steps.map((s, idx) => `${idx + 1}. ${s.text}`),
    "",
    `Fra Mine Opskrifter · På vores måde · by Sincity`,
    shareUrl,
  ];

  return lines.join("\n");
}

export function ShareRecipeModal({
  recipe,
  servings,
  onClose,
}: ShareRecipeModalProps) {
  const { showToast } = useApp();
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedText, setCopiedText] = useState(false);

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return `/del/${recipe.id}`;
    return `${window.location.origin}/del/${recipe.id}`;
  }, [recipe.id]);

  const canNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  const handleNativeShare = async () => {
    try {
      await navigator.share({
        title: `${recipe.title} – Mine Opskrifter`,
        text: recipe.description || `Opskrift på ${recipe.title} (by Sincity)`,
        url: shareUrl,
      });
    } catch {
      // User cancelled native share sheet
    }
  };

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    showToast("Delingslink kopieret!");
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyText = async () => {
    const text = formatRecipeAsShareText(recipe, servings, shareUrl);
    await navigator.clipboard.writeText(text);
    setCopiedText(true);
    showToast("Opskrift kopieret som tekst!");
    setTimeout(() => setCopiedText(false), 2000);
  };

  const handlePrint = () => {
    onClose();
    setTimeout(() => {
      window.print();
    }, 150);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Del opskriftskort"
      className="fixed inset-0 z-50 bg-[#26211D]/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-[#FAF7F2] rounded-t-3xl sm:rounded-3xl border border-[#E8DFD3] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-white border-b border-[#E8DFD3] flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C25E3E]">
              Send til venner & familie
            </p>
            <h2 className="font-editorial text-xl font-semibold text-[#26211D]">
              Del opskriftskort
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Luk"
            className="h-9 w-9 rounded-full bg-[#F3ECE2] flex items-center justify-center text-[#6E6359] hover:text-[#26211D]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Mini Recipe Card Preview */}
          <div className="rounded-2xl bg-white border border-[#E8DFD3] p-3 flex items-center gap-3.5 shadow-2xs">
            <div className="w-20 h-16 rounded-xl overflow-hidden shrink-0 border border-[#EFE7DC]">
              <RecipeCover
                imageUrl={recipe.imageUrl}
                title={recipe.title}
                category={recipe.category}
                className="w-full h-full"
              />
            </div>
            <div className="min-w-0">
              <p className="font-editorial text-base font-semibold text-[#26211D] truncate">
                {recipe.title}
              </p>
              <p className="text-xs text-[#6E6359] mt-0.5">
                {servings} pers. · {recipe.ingredients.length} ingredienser ·{" "}
                {recipe.steps.length} trin
              </p>
              <p className="text-[11px] text-[#C25E3E] font-medium mt-0.5">
                På vores måde · by Sincity
              </p>
            </div>
          </div>

          <p className="text-xs text-[#6E6359]">
            Modtageren kan åbne linket direkte uden adgangskode og se et rent,
            reklamefrit opskriftskort – uden adgang til resten af din kogebog.
          </p>

          {/* Share Actions */}
          <div className="space-y-2.5">
            {canNativeShare && (
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#C25E3E] hover:bg-[#A94D30] text-white py-3.5 px-5 text-sm font-semibold shadow-sm"
              >
                <Share2 className="w-4 h-4" />
                Del via SMS, WhatsApp eller Messenger
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="w-full inline-flex items-center justify-between gap-2 rounded-2xl bg-white border border-[#E8DFD3] hover:border-[#C25E3E] py-3 px-4 text-sm font-semibold text-[#26211D]"
            >
              <span className="inline-flex items-center gap-2.5">
                {copiedLink ? (
                  <Check className="w-4 h-4 text-[#5A7358]" />
                ) : (
                  <Copy className="w-4 h-4 text-[#C25E3E]" />
                )}
                {copiedLink ? "Link kopieret!" : "Kopiér reklamefrit link"}
              </span>
              <span className="text-xs font-normal text-[#8E8176]">/del/...</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyText()}
              className="w-full inline-flex items-center justify-between gap-2 rounded-2xl bg-white border border-[#E8DFD3] hover:border-[#C25E3E] py-3 px-4 text-sm font-semibold text-[#26211D]"
            >
              <span className="inline-flex items-center gap-2.5">
                {copiedText ? (
                  <Check className="w-4 h-4 text-[#5A7358]" />
                ) : (
                  <FileText className="w-4 h-4 text-[#5A7358]" />
                )}
                {copiedText
                  ? "Opskrift kopieret!"
                  : "Kopiér som pæn tekst (SMS)"}
              </span>
              <span className="text-xs font-normal text-[#8E8176]">
                {servings} pers.
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#F3ECE2] hover:bg-[#EAE0D3] py-3 px-4 text-xs sm:text-sm font-semibold text-[#26211D]"
              >
                <Printer className="w-4 h-4 text-[#C25E3E]" />
                Print / Gem PDF
              </button>

              <Link
                href={`/del/${recipe.id}`}
                target="_blank"
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#F3ECE2] hover:bg-[#EAE0D3] py-3 px-4 text-xs sm:text-sm font-semibold text-[#26211D]"
              >
                <ExternalLink className="w-4 h-4 text-[#5A7358]" />
                Åbn kort
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
