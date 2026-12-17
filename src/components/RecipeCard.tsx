"use client";

import React from "react";
import Link from "next/link";
import { Camera, Clock, Heart, Link2, Star, Users } from "lucide-react";
import { Recipe } from "@/types/recipe";
import { formatDuration } from "@/lib/formatters";
import { getCategoryMeta } from "@/lib/categories";
import { useApp } from "./AppProvider";
import { RecipeCover } from "./RecipeCover";

interface RecipeCardProps {
  recipe: Recipe;
  onToggleFavorite: (id: string) => void;
}

export function RecipeCard({ recipe, onToggleFavorite }: RecipeCardProps) {
  const { getRecipeMeta } = useApp();
  const meta = getRecipeMeta(recipe.id);
  const duration = formatDuration(recipe.prepMinutes, recipe.cookMinutes);
  const catMeta = getCategoryMeta(recipe.category);

  return (
    <article className="group relative flex flex-col rounded-2xl bg-white border border-[#E8DFD3] overflow-hidden shadow-[0_2px_10px_rgba(38,33,29,0.04)] hover:shadow-[0_10px_28px_rgba(38,33,29,0.09)] hover:border-[#D9CCBC] transition-all duration-300">
      <Link href={`/opskrift/${recipe.id}`} className="block relative">
        <RecipeCover
          imageUrl={recipe.imageUrl}
          title={recipe.title}
          category={recipe.category}
          className="aspect-[4/3] w-full"
        />

        {/* Category Badge */}
        <span
          className="absolute top-3 left-3 inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide shadow-sm backdrop-blur-md"
          style={{
            backgroundColor: "rgba(250, 247, 242, 0.92)",
            color: catMeta.accent,
          }}
        >
          {recipe.category}
        </span>

        {/* Source Badge */}
        {recipe.sourceType !== "manual" && (
          <span
            title={
              recipe.sourceType === "link"
                ? "Importeret fra link"
                : "Importeret fra screenshot"
            }
            className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-[#26211D]/70 text-[#FAF7F2] px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-sm"
          >
            {recipe.sourceType === "link" ? (
              <>
                <Link2 className="w-3 h-3" /> Link
              </>
            ) : (
              <>
                <Camera className="w-3 h-3" /> Screenshot
              </>
            )}
          </span>
        )}
      </Link>

      {/* Favorite Button */}
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onToggleFavorite(recipe.id);
        }}
        aria-label={
          recipe.isFavorite ? "Fjern fra favoritter" : "Tilføj til favoritter"
        }
        className={`absolute top-3 right-3 h-9 w-9 rounded-full flex items-center justify-center backdrop-blur-md shadow-sm transition-all active:scale-90 ${
          recipe.isFavorite
            ? "bg-[#C25E3E] text-white"
            : "bg-[#FAF7F2]/90 text-[#6E6359] hover:text-[#C25E3E]"
        }`}
      >
        <Heart
          className="w-4 h-4"
          fill={recipe.isFavorite ? "currentColor" : "none"}
        />
      </button>

      {/* Card Body */}
      <Link
        href={`/opskrift/${recipe.id}`}
        className="flex flex-1 flex-col p-4 sm:p-5"
      >
        <h2 className="font-editorial text-lg sm:text-[19px] font-semibold text-[#26211D] leading-snug line-clamp-2 group-hover:text-[#C25E3E] transition-colors">
          {recipe.title}
        </h2>

        {recipe.description && (
          <p className="mt-1.5 text-sm text-[#6E6359] leading-relaxed line-clamp-2">
            {recipe.description}
          </p>
        )}

        <div className="mt-auto pt-4 flex items-center justify-between gap-2 text-xs text-[#6E6359] border-t border-[#F3ECE2]">
          <div className="flex items-center gap-3">
            {duration && (
              <span className="inline-flex items-center gap-1 font-medium">
                <Clock className="w-3.5 h-3.5 text-[#C25E3E]" />
                {duration}
              </span>
            )}
            <span className="inline-flex items-center gap-1 font-medium">
              <Users className="w-3.5 h-3.5 text-[#5A7358]" />
              {recipe.servings} pers.
            </span>
            {meta.rating && meta.rating > 0 && (
              <span className="inline-flex items-center gap-0.5 font-semibold text-[#C25E3E]">
                <Star className="w-3.5 h-3.5 fill-current" />
                {meta.rating}
              </span>
            )}
          </div>
          <span className="text-[11px] text-[#8E8176]">
            {recipe.ingredients.length} ingredienser
          </span>
        </div>
      </Link>
    </article>
  );
}
