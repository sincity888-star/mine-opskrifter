"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { RecipeCard } from "@/components/RecipeCard";

export default function FavoritesPage() {
  const { recipes, loading, toggleFavorite } = useApp();

  const favorites = useMemo(
    () => recipes.filter((r) => r.isFavorite),
    [recipes]
  );

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C25E3E]">
          Livretter
        </p>
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#26211D] tracking-tight mt-0.5">
          Favoritter ({favorites.length})
        </h1>
        <p className="text-sm text-[#6E6359] mt-1">
          De opskrifter du vender tilbage til igen og igen.
        </p>
      </header>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="aspect-[4/3] rounded-2xl bg-[#EFE7DC] animate-pulse"
            />
          ))}
        </div>
      ) : favorites.length > 0 ? (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {favorites.map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              onToggleFavorite={toggleFavorite}
            />
          ))}
        </section>
      ) : (
        <section className="rounded-3xl bg-white border border-[#E8DFD3] p-10 text-center max-w-md mx-auto my-10 space-y-4">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-[#F7EAE4] text-[#C25E3E] flex items-center justify-center">
            <Heart className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl font-semibold text-[#26211D]">
              Ingen favoritter endnu
            </h2>
            <p className="text-sm text-[#6E6359]">
              Tryk på hjertet på en opskrift for at gemme den her som livret.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex items-center rounded-full bg-[#C25E3E] hover:bg-[#A94D30] text-white px-5 py-2.5 text-sm font-semibold"
          >
            Udforsk opskrifter
          </Link>
        </section>
      )}
    </div>
  );
}
