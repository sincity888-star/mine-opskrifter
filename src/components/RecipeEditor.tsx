"use client";

import React, { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Crop,
  ImagePlus,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { RecipeDraft } from "@/types/recipe";
import { CATEGORY_NAMES } from "@/lib/categories";
import { generateId } from "@/lib/formatters";
import { fileToCompressedImage } from "@/lib/imageUtils";
import { getStoredClientGeminiKey } from "@/lib/storage";
import { RecipeCover } from "./RecipeCover";
import { ImageCropModal } from "./ImageCropModal";

interface RecipeEditorProps {
  initialDraft: RecipeDraft;
  sourceScreenshots?: string[];
  submitLabel?: string;
  onSave: (draft: RecipeDraft) => Promise<void>;
  onCancel?: () => void;
}

export function RecipeEditor({
  initialDraft,
  sourceScreenshots = [],
  submitLabel = "Gem opskrift",
  onSave,
  onCancel,
}: RecipeEditorProps) {
  const [draft, setDraft] = useState<RecipeDraft>(initialDraft);
  const [tagInput, setTagInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [generatingImg, setGeneratingImg] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);
  const [imgNotice, setImgNotice] = useState<string | null>(null);
  const [photoCandidates, setPhotoCandidates] = useState<string[]>([]);
  const [candidateIdx, setCandidateIdx] = useState(0);
  const [cropSource, setCropSource] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setImgError(null);
      const compressed = await fileToCompressedImage(file, 1400, 0.85);
      setDraft((prev) => ({ ...prev, imageUrl: compressed.dataUrl }));
    } catch (err) {
      setImgError(
        err instanceof Error ? err.message : "Kunne ikke indlæse foto."
      );
    } finally {
      e.target.value = "";
    }
  };

  const handleGenerateAiPhoto = async () => {
    if (!draft.title.trim()) {
      setImgError("Skriv en overskrift først, så vi ved hvilken ret der skal findes billede til.");
      return;
    }
    try {
      setImgError(null);
      setImgNotice(null);
      setGeneratingImg(true);
      const clientKey = getStoredClientGeminiKey();
      const res = await fetch("/api/generate-image", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(clientKey ? { "x-gemini-api-key": clientKey } : {}),
        },
        body: JSON.stringify({
          title: draft.title,
          description: draft.description,
          category: draft.category,
          ingredients: draft.ingredients.map((i) => i.name),
        }),
      });
      const data = (await res.json()) as {
        imageUrl?: string;
        candidates?: string[];
        notice?: string;
        error?: string;
      };
      if (!res.ok || !data.imageUrl) {
        throw new Error(data.error || "Kunne ikke finde eller generere madbillede.");
      }
      const list =
        Array.isArray(data.candidates) && data.candidates.length > 0
          ? data.candidates
          : [data.imageUrl];
      setPhotoCandidates(list);
      setCandidateIdx(0);
      setImgNotice(data.notice ?? null);
      setDraft((prev) => ({ ...prev, imageUrl: list[0] }));
    } catch (err) {
      setImgError(
        err instanceof Error ? err.message : "Kunne ikke finde eller generere billede."
      );
    } finally {
      setGeneratingImg(false);
    }
  };

  const handleNextPhotoCandidate = () => {
    if (photoCandidates.length < 2) return;
    const nextIdx = (candidateIdx + 1) % photoCandidates.length;
    setCandidateIdx(nextIdx);
    setDraft((prev) => ({ ...prev, imageUrl: photoCandidates[nextIdx] }));
  };

  const addIngredient = () => {
    setDraft((prev) => ({
      ...prev,
      ingredients: [
        ...prev.ingredients,
        { id: generateId(), amount: "", unit: "", name: "" },
      ],
    }));
  };

  const updateIngredient = (
    id: string,
    field: "amount" | "unit" | "name" | "group",
    value: string
  ) => {
    setDraft((prev) => ({
      ...prev,
      ingredients: prev.ingredients.map((ing) =>
        ing.id === id ? { ...ing, [field]: value } : ing
      ),
    }));
  };

  const removeIngredient = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      ingredients: prev.ingredients.filter((ing) => ing.id !== id),
    }));
  };

  const addStep = () => {
    setDraft((prev) => ({
      ...prev,
      steps: [...prev.steps, { id: generateId(), text: "" }],
    }));
  };

  const updateStep = (id: string, text: string) => {
    setDraft((prev) => ({
      ...prev,
      steps: prev.steps.map((s) => (s.id === id ? { ...s, text } : s)),
    }));
  };

  const moveStep = (index: number, direction: -1 | 1) => {
    setDraft((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.steps.length) return prev;
      const next = [...prev.steps];
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, steps: next };
    });
  };

  const removeStep = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      steps: prev.steps.filter((s) => s.id !== id),
    }));
  };

  const addTag = () => {
    const cleaned = tagInput.trim();
    if (!cleaned) return;
    if (!draft.tags.includes(cleaned)) {
      setDraft((prev) => ({ ...prev, tags: [...prev.tags, cleaned] }));
    }
    setTagInput("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) return;
    try {
      setSaving(true);
      const cleanedDraft: RecipeDraft = {
        ...draft,
        title: draft.title.trim(),
        description: draft.description.trim(),
        notes: draft.notes.trim(),
        sourceUrl: draft.sourceUrl.trim(),
        servings: Math.max(1, Number(draft.servings) || 4),
        ingredients: draft.ingredients
          .map((i) => ({
            ...i,
            amount: i.amount.trim(),
            unit: i.unit.trim(),
            name: i.name.trim(),
            group: i.group?.trim() || undefined,
          }))
          .filter((i) => i.name.length > 0),
        steps: draft.steps
          .map((s) => ({ ...s, text: s.text.trim() }))
          .filter((s) => s.text.length > 0),
      };
      await onSave(cleanedDraft);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Photo Studio Card */}
      <section className="rounded-3xl bg-white border border-[#E8DFD3] p-4 sm:p-6 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          <div className="md:col-span-5">
            <div className="relative rounded-2xl overflow-hidden border border-[#E8DFD3]">
              <RecipeCover
                imageUrl={draft.imageUrl}
                title={draft.title || "Ny opskrift"}
                category={draft.category}
                className="aspect-[4/3] w-full"
              />
              {generatingImg && (
                <div className="absolute inset-0 bg-[#26211D]/65 backdrop-blur-sm flex flex-col items-center justify-center text-white gap-2 p-4 text-center">
                  <Loader2 className="w-7 h-7 animate-spin" />
                  <span className="text-sm font-medium">
                    Skaber nordisk madbillede med AI...
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="md:col-span-7 space-y-3">
            <div>
              <h3 className="font-editorial text-lg font-semibold text-[#26211D]">
                Forsidebillede
              </h3>
              <p className="text-xs text-[#6E6359] mt-0.5">
                Upload dit eget foto, beskær madbilledet fra dit screenshot, eller
                lad AI generere et appetitligt madbillede.
              </p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F3ECE2] hover:bg-[#EAE0D3] text-[#26211D] px-4 py-2 text-xs sm:text-sm font-medium transition-colors"
              >
                <ImagePlus className="w-4 h-4 text-[#C25E3E]" />
                Vælg eget foto
              </button>

              {sourceScreenshots.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCropSource(sourceScreenshots[0])}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F3ECE2] hover:bg-[#EAE0D3] text-[#26211D] px-4 py-2 text-xs sm:text-sm font-medium transition-colors"
                >
                  <Crop className="w-4 h-4 text-[#C25E3E]" />
                  Beskær fra screenshot
                </button>
              )}

              <button
                type="button"
                onClick={handleGenerateAiPhoto}
                disabled={generatingImg}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#26211D] hover:bg-[#3A322C] text-[#FAF7F2] px-4 py-2 text-xs sm:text-sm font-medium transition-colors disabled:opacity-60"
              >
                {generatingImg ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4 text-[#E6B36A]" />
                )}
                Find / skab madbillede
              </button>

              {photoCandidates.length > 1 && (
                <button
                  type="button"
                  onClick={handleNextPhotoCandidate}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F7EAE4] hover:bg-[#F0DBD2] text-[#C25E3E] px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors"
                >
                  Næste forslag ({candidateIdx + 1}/{photoCandidates.length})
                </button>
              )}

              {draft.imageUrl && (
                <button
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, imageUrl: "" }))}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E8DFD3] px-3 py-2 text-xs font-medium text-[#6E6359] hover:text-[#9E3A2B]"
                >
                  <X className="w-3.5 h-3.5" />
                  Fjern billede
                </button>
              )}
            </div>

            {sourceScreenshots.length > 1 && (
              <div className="flex items-center gap-2 pt-1">
                <span className="text-xs text-[#6E6359]">Vælg screenshot at beskære:</span>
                {sourceScreenshots.map((src, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCropSource(src)}
                    className="h-10 w-10 rounded-lg overflow-hidden border-2 border-[#E8DFD3] hover:border-[#C25E3E]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt={`Screenshot ${idx + 1}`} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            {imgNotice && (
              <p className="text-xs text-[#7A571F] bg-[#FBF4E5] border border-[#EBD8AF] rounded-xl px-3 py-2">
                {imgNotice}
              </p>
            )}

            {imgError && (
              <p className="text-xs text-[#9E3A2B] bg-[#FDF1EE] border border-[#F2CFC7] rounded-xl px-3 py-2">
                {imgError}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Basic Details */}
      <section className="rounded-3xl bg-white border border-[#E8DFD3] p-4 sm:p-6 shadow-sm space-y-4">
        <h3 className="font-editorial text-lg font-semibold text-[#26211D]">
          Detaljer
        </h3>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-[#6E6359] uppercase tracking-wider mb-1.5">
              Overskrift *
            </label>
            <input
              type="text"
              required
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              placeholder="F.eks. Cremet citronpasta med spinat"
              className="w-full rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] px-4 py-3 text-base font-medium text-[#26211D] focus:outline-none focus:border-[#C25E3E]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6E6359] uppercase tracking-wider mb-1.5">
              Kort beskrivelse
            </label>
            <textarea
              rows={2}
              value={draft.description}
              onChange={(e) =>
                setDraft({ ...draft, description: e.target.value })
              }
              placeholder="1–2 sætninger om retten..."
              className="w-full rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] px-4 py-2.5 text-sm text-[#26211D] focus:outline-none focus:border-[#C25E3E]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6E6359] uppercase tracking-wider mb-1.5">
              Kategori
            </label>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_NAMES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setDraft({ ...draft, category: cat })}
                  className={`rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors ${
                    draft.category === cat
                      ? "bg-[#C25E3E] text-white shadow-sm"
                      : "bg-[#F3ECE2] text-[#6E6359] hover:text-[#26211D]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-1">
            <div>
              <label className="block text-xs font-semibold text-[#6E6359] uppercase tracking-wider mb-1">
                Arbejdstid (min)
              </label>
              <input
                type="number"
                min={0}
                value={draft.prepMinutes ?? ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    prepMinutes: e.target.value ? Number(e.target.value) : null,
                  })
                }
                placeholder="15"
                className="w-full rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] px-3 py-2.5 text-sm text-[#26211D] focus:outline-none focus:border-[#C25E3E]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6E6359] uppercase tracking-wider mb-1">
                Tilberedning (min)
              </label>
              <input
                type="number"
                min={0}
                value={draft.cookMinutes ?? ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    cookMinutes: e.target.value ? Number(e.target.value) : null,
                  })
                }
                placeholder="25"
                className="w-full rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] px-3 py-2.5 text-sm text-[#26211D] focus:outline-none focus:border-[#C25E3E]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6E6359] uppercase tracking-wider mb-1">
                Portioner
              </label>
              <input
                type="number"
                min={1}
                value={draft.servings}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    servings: Math.max(1, Number(e.target.value) || 1),
                  })
                }
                className="w-full rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] px-3 py-2.5 text-sm text-[#26211D] focus:outline-none focus:border-[#C25E3E]"
              />
            </div>
          </div>

          {/* Tags & Source URL */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-semibold text-[#6E6359] uppercase tracking-wider mb-1">
                Tags
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTag();
                    }
                  }}
                  placeholder="Tilføj tag (f.eks. Vegetar)"
                  className="flex-1 rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] px-3 py-2 text-sm focus:outline-none focus:border-[#C25E3E]"
                />
                <button
                  type="button"
                  onClick={addTag}
                  className="rounded-xl bg-[#F3ECE2] px-3 text-sm font-medium text-[#26211D] hover:bg-[#EAE0D3]"
                >
                  Tilføj
                </button>
              </div>
              {draft.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {draft.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-full bg-[#F3ECE2] px-2.5 py-0.5 text-xs text-[#26211D]"
                    >
                      #{tag}
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            tags: draft.tags.filter((t) => t !== tag),
                          })
                        }
                        className="text-[#6E6359] hover:text-[#9E3A2B]"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#6E6359] uppercase tracking-wider mb-1">
                Originalt kildelink (valgfrit)
              </label>
              <input
                type="url"
                value={draft.sourceUrl}
                onChange={(e) =>
                  setDraft({ ...draft, sourceUrl: e.target.value })
                }
                placeholder="https://..."
                className="w-full rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] px-3 py-2 text-sm focus:outline-none focus:border-[#C25E3E]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Ingredients */}
      <section className="rounded-3xl bg-white border border-[#E8DFD3] p-4 sm:p-6 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-editorial text-lg font-semibold text-[#26211D]">
            Ingredienser ({draft.ingredients.length})
          </h3>
          <button
            type="button"
            onClick={addIngredient}
            className="inline-flex items-center gap-1 rounded-full bg-[#F3ECE2] hover:bg-[#EAE0D3] px-3 py-1.5 text-xs font-semibold text-[#26211D]"
          >
            <Plus className="w-3.5 h-3.5" />
            Tilføj ingrediens
          </button>
        </div>

        <div className="space-y-2">
          {draft.ingredients.map((ing) => (
            <div
              key={ing.id}
              className="grid grid-cols-12 gap-2 items-center bg-[#FAF7F2] p-2 rounded-xl border border-[#EFE7DC]"
            >
              <input
                type="text"
                value={ing.amount}
                onChange={(e) =>
                  updateIngredient(ing.id, "amount", e.target.value)
                }
                placeholder="Mængde"
                className="col-span-3 sm:col-span-2 rounded-lg bg-white border border-[#E8DFD3] px-2.5 py-2 text-sm focus:outline-none focus:border-[#C25E3E]"
              />
              <input
                type="text"
                value={ing.unit}
                onChange={(e) =>
                  updateIngredient(ing.id, "unit", e.target.value)
                }
                placeholder="Enhed"
                className="col-span-3 sm:col-span-2 rounded-lg bg-white border border-[#E8DFD3] px-2.5 py-2 text-sm focus:outline-none focus:border-[#C25E3E]"
              />
              <input
                type="text"
                value={ing.name}
                onChange={(e) =>
                  updateIngredient(ing.id, "name", e.target.value)
                }
                placeholder="Ingrediens (f.eks. hakket løg)"
                className="col-span-5 sm:col-span-5 rounded-lg bg-white border border-[#E8DFD3] px-2.5 py-2 text-sm focus:outline-none focus:border-[#C25E3E]"
              />
              <input
                type="text"
                value={ing.group ?? ""}
                onChange={(e) =>
                  updateIngredient(ing.id, "group", e.target.value)
                }
                placeholder="Gruppe (valgfri)"
                className="hidden sm:block sm:col-span-2 rounded-lg bg-white border border-[#E8DFD3] px-2.5 py-2 text-xs text-[#6E6359] focus:outline-none focus:border-[#C25E3E]"
              />
              <button
                type="button"
                onClick={() => removeIngredient(ing.id)}
                aria-label="Fjern ingrediens"
                className="col-span-1 flex items-center justify-center h-9 text-[#8E8176] hover:text-[#9E3A2B]"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}

          {draft.ingredients.length === 0 && (
            <button
              type="button"
              onClick={addIngredient}
              className="w-full rounded-xl border border-dashed border-[#D8CBB9] py-4 text-sm text-[#6E6359] hover:border-[#C25E3E] hover:text-[#C25E3E]"
            >
              + Tilføj første ingrediens
            </button>
          )}
        </div>
      </section>

      {/* Steps */}
      <section className="rounded-3xl bg-white border border-[#E8DFD3] p-4 sm:p-6 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-editorial text-lg font-semibold text-[#26211D]">
            Fremgangsmåde ({draft.steps.length} trin)
          </h3>
          <button
            type="button"
            onClick={addStep}
            className="inline-flex items-center gap-1 rounded-full bg-[#F3ECE2] hover:bg-[#EAE0D3] px-3 py-1.5 text-xs font-semibold text-[#26211D]"
          >
            <Plus className="w-3.5 h-3.5" />
            Tilføj trin
          </button>
        </div>

        <div className="space-y-3">
          {draft.steps.map((step, index) => (
            <div
              key={step.id}
              className="flex gap-2.5 items-start bg-[#FAF7F2] p-3 rounded-2xl border border-[#EFE7DC]"
            >
              <span className="h-7 w-7 rounded-full bg-[#C25E3E] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-1">
                {index + 1}
              </span>
              <textarea
                rows={2}
                value={step.text}
                onChange={(e) => updateStep(step.id, e.target.value)}
                placeholder={`Beskriv trin ${index + 1}...`}
                className="flex-1 rounded-xl bg-white border border-[#E8DFD3] px-3 py-2 text-sm text-[#26211D] leading-relaxed focus:outline-none focus:border-[#C25E3E]"
              />
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => moveStep(index, -1)}
                  disabled={index === 0}
                  aria-label="Flyt trin op"
                  className="p-1 text-[#8E8176] hover:text-[#26211D] disabled:opacity-30"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => moveStep(index, 1)}
                  disabled={index === draft.steps.length - 1}
                  aria-label="Flyt trin ned"
                  className="p-1 text-[#8E8176] hover:text-[#26211D] disabled:opacity-30"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => removeStep(step.id)}
                  aria-label="Fjern trin"
                  className="p-1 text-[#8E8176] hover:text-[#9E3A2B]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}

          {draft.steps.length === 0 && (
            <button
              type="button"
              onClick={addStep}
              className="w-full rounded-xl border border-dashed border-[#D8CBB9] py-4 text-sm text-[#6E6359] hover:border-[#C25E3E] hover:text-[#C25E3E]"
            >
              + Tilføj første trin
            </button>
          )}
        </div>
      </section>

      {/* Personal Notes */}
      <section className="rounded-3xl bg-white border border-[#E8DFD3] p-4 sm:p-6 shadow-sm space-y-2">
        <h3 className="font-editorial text-lg font-semibold text-[#26211D]">
          Egne noter
        </h3>
        <textarea
          rows={2}
          value={draft.notes}
          onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
          placeholder="F.eks. 'Brug lidt ekstra citron næste gang' eller 'Ungerne elsker den med ris'..."
          className="w-full rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] px-4 py-2.5 text-sm text-[#26211D] focus:outline-none focus:border-[#C25E3E]"
        />
      </section>

      {/* Submit Actions */}
      <div className="flex items-center justify-end gap-3 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full px-5 py-3 text-sm font-medium text-[#6E6359] hover:bg-[#EFE7DC]"
          >
            Annuller
          </button>
        )}
        <button
          type="submit"
          disabled={saving || !draft.title.trim()}
          className="inline-flex items-center gap-2 rounded-full bg-[#C25E3E] hover:bg-[#A94D30] text-white px-7 py-3 text-sm sm:text-base font-semibold shadow-md transition-all active:scale-[0.98] disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Check className="w-4 h-4" />
          )}
          {saving ? "Gemmer..." : submitLabel}
        </button>
      </div>

      {cropSource && (
        <ImageCropModal
          imageSrc={cropSource}
          onConfirm={(croppedUrl) => {
            setDraft((prev) => ({ ...prev, imageUrl: croppedUrl }));
            setCropSource(null);
          }}
          onClose={() => setCropSource(null)}
        />
      )}
    </form>
  );
}
