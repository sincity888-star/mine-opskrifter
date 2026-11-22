"use client";

import React, { useState } from "react";
import { UtensilsCrossed } from "lucide-react";
import { getCategoryMeta } from "@/lib/categories";

interface RecipeCoverProps {
  imageUrl?: string;
  title: string;
  category: string;
  className?: string;
}

export function RecipeCover({
  imageUrl,
  title,
  category,
  className = "aspect-[4/3]",
}: RecipeCoverProps) {
  const [imgError, setImgError] = useState(false);
  const meta = getCategoryMeta(category);
  const showImage = Boolean(imageUrl && imageUrl.trim() && !imgError);

  if (showImage) {
    return (
      <div className={`relative overflow-hidden bg-[#EFE7DC] ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={title}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${meta.gradient} flex flex-col items-center justify-center p-6 text-center select-none ${className}`}
    >
      <div className="absolute inset-0 opacity-15 bg-[radial-gradient(circle_at_30%_25%,white_0%,transparent_55%)]" />
      <div className="relative z-10 flex flex-col items-center gap-2">
        <div className="h-12 w-12 rounded-2xl bg-[#FAF7F2]/80 backdrop-blur-sm flex items-center justify-center shadow-sm">
          <UtensilsCrossed className="w-6 h-6" style={{ color: meta.accent }} />
        </div>
        <span className="font-editorial text-sm font-medium text-[#26211D]/80 tracking-wide">
          {meta.name}
        </span>
      </div>
    </div>
  );
}
