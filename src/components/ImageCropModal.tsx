"use client";

import React, { useRef, useState } from "react";
import { Check, Crop, X } from "lucide-react";
import { cropImageFromDataUrl, NormalizedCrop } from "@/lib/imageUtils";

interface ImageCropModalProps {
  imageSrc: string;
  onConfirm: (croppedDataUrl: string) => void;
  onClose: () => void;
}

type DragMode = "move" | "nw" | "ne" | "sw" | "se" | null;

export function ImageCropModal({
  imageSrc,
  onConfirm,
  onClose,
}: ImageCropModalProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [crop, setCrop] = useState<NormalizedCrop>({
    x: 0.1,
    y: 0.12,
    width: 0.8,
    height: 0.45,
  });
  const [saving, setSaving] = useState(false);
  const dragState = useRef<{
    mode: DragMode;
    startX: number;
    startY: number;
    initialCrop: NormalizedCrop;
  } | null>(null);

  const clamp = (val: number, min: number, max: number) =>
    Math.min(max, Math.max(min, val));

  const startDrag = (mode: DragMode) => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragState.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      initialCrop: { ...crop },
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const state = dragState.current;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!state || !rect || rect.width === 0 || rect.height === 0) return;

    const dx = (e.clientX - state.startX) / rect.width;
    const dy = (e.clientY - state.startY) / rect.height;
    const c = state.initialCrop;
    const minSize = 0.12;

    if (state.mode === "move") {
      setCrop({
        ...c,
        x: clamp(c.x + dx, 0, 1 - c.width),
        y: clamp(c.y + dy, 0, 1 - c.height),
      });
      return;
    }

    let left = c.x;
    let top = c.y;
    let right = c.x + c.width;
    let bottom = c.y + c.height;

    if (state.mode === "nw" || state.mode === "sw") {
      left = clamp(c.x + dx, 0, right - minSize);
    }
    if (state.mode === "ne" || state.mode === "se") {
      right = clamp(c.x + c.width + dx, left + minSize, 1);
    }
    if (state.mode === "nw" || state.mode === "ne") {
      top = clamp(c.y + dy, 0, bottom - minSize);
    }
    if (state.mode === "sw" || state.mode === "se") {
      bottom = clamp(c.y + c.height + dy, top + minSize, 1);
    }

    setCrop({
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
    });
  };

  const endDrag = () => {
    dragState.current = null;
  };

  const handleConfirm = async () => {
    try {
      setSaving(true);
      const cropped = await cropImageFromDataUrl(imageSrc, crop);
      onConfirm(cropped);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#26211D]/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-3xl bg-[#FAF7F2] border border-[#E8DFD3] shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
        <div className="px-5 py-4 border-b border-[#E8DFD3] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Crop className="w-5 h-5 text-[#C25E3E]" />
            <h3 className="font-editorial text-lg font-semibold text-[#26211D]">
              Beskær madbillede
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-full bg-[#F3ECE2] flex items-center justify-center text-[#6E6359] hover:text-[#26211D]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="px-5 pt-3 text-xs text-[#6E6359]">
          Træk rammen og hjørnerne hen over selve madbilledet på dit screenshot.
        </p>

        <div className="p-4 flex-1 overflow-auto flex items-center justify-center">
          <div
            ref={containerRef}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className="relative inline-block max-h-[55dvh] select-none touch-none rounded-xl overflow-hidden bg-[#26211D]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageSrc}
              alt="Screenshot til beskæring"
              draggable={false}
              className="block max-h-[55dvh] max-w-full object-contain opacity-45"
            />

            {/* Highlighted crop box */}
            <div
              onPointerDown={startDrag("move")}
              style={{
                left: `${crop.x * 100}%`,
                top: `${crop.y * 100}%`,
                width: `${crop.width * 100}%`,
                height: `${crop.height * 100}%`,
              }}
              className="absolute border-2 border-white shadow-[0_0_0_9999px_rgba(38,33,29,0.55)] cursor-move"
            >
              {/* 4 corner handles */}
              {(
                [
                  ["nw", "-top-2.5 -left-2.5 cursor-nwse-resize"],
                  ["ne", "-top-2.5 -right-2.5 cursor-nesw-resize"],
                  ["sw", "-bottom-2.5 -left-2.5 cursor-nesw-resize"],
                  ["se", "-bottom-2.5 -right-2.5 cursor-nwse-resize"],
                ] as const
              ).map(([corner, posClass]) => (
                <button
                  key={corner}
                  type="button"
                  aria-label={`Juster hjørne ${corner}`}
                  onPointerDown={startDrag(corner)}
                  className={`absolute ${posClass} h-6 w-6 rounded-full bg-[#C25E3E] border-2 border-white shadow-md`}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="px-5 py-4 border-t border-[#E8DFD3] bg-white flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-4 py-2.5 text-sm font-medium text-[#6E6359] hover:bg-[#F3ECE2]"
          >
            Annuller
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-[#C25E3E] hover:bg-[#A94D30] text-white px-5 py-2.5 text-sm font-semibold shadow-sm disabled:opacity-60"
          >
            <Check className="w-4 h-4" />
            {saving ? "Beskærer..." : "Brug udsnit"}
          </button>
        </div>
      </div>
    </div>
  );
}
