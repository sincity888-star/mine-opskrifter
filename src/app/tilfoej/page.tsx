"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ClipboardPaste,
  ImagePlus,
  Link2,
  Loader2,
  PenLine,
  RotateCcw,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { ImportApiResponse, RecipeDraft } from "@/types/recipe";
import { generateId } from "@/lib/formatters";
import { CompressedImage, fileToCompressedImage } from "@/lib/imageUtils";
import { getStoredClientGeminiKey } from "@/lib/storage";
import { useApp } from "@/components/AppProvider";
import { RecipeEditor } from "@/components/RecipeEditor";

type ImportTab = "link" | "screenshot" | "manual";

function createEmptyDraft(sourceType: RecipeDraft["sourceType"] = "manual"): RecipeDraft {
  return {
    title: "",
    description: "",
    imageUrl: "",
    category: "Aftensmad",
    tags: [],
    prepMinutes: 15,
    cookMinutes: 25,
    servings: 4,
    ingredients: [{ id: generateId(), amount: "", unit: "", name: "" }],
    steps: [{ id: generateId(), text: "" }],
    notes: "",
    sourceUrl: "",
    sourceType,
    isFavorite: false,
  };
}

function AddRecipeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { saveRecipe, showToast } = useApp();

  const [tab, setTab] = useState<ImportTab>("link");
  const [urlInput, setUrlInput] = useState("");
  const [screenshots, setScreenshots] = useState<CompressedImage[]>([]);
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [draft, setDraft] = useState<RecipeDraft | null>(null);
  const [importMeta, setImportMeta] = useState<{
    translated?: boolean;
    convertedUnits?: boolean;
    warning?: string;
    detectedLanguage?: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const handledShareRef = useRef(false);

  const runImportLink = useCallback(async (targetUrl: string) => {
    const cleanUrl = targetUrl.trim();
    if (!cleanUrl) return;

    setError(null);
    setBusy(true);
    setBusyLabel("Henter opskriftsside, oversætter til dansk og omregner mål...");

    try {
      const clientKey = getStoredClientGeminiKey();
      const res = await fetch("/api/import-url", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(clientKey ? { "x-gemini-api-key": clientKey } : {}),
        },
        body: JSON.stringify({ url: cleanUrl }),
      });
      const data = (await res.json()) as ImportApiResponse & { error?: string };
      if (!res.ok || !data.draft) {
        throw new Error(data.error || "Kunne ikke importere linket.");
      }

      setDraft(data.draft);
      setImportMeta({
        translated: data.translated,
        convertedUnits: data.convertedUnits,
        warning: data.warning,
        detectedLanguage: data.detectedLanguage,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Kunne ikke importere opskriften."
      );
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  }, []);

  const runImportScreenshots = useCallback(
    async (imagesToImport: CompressedImage[]) => {
      if (imagesToImport.length === 0) return;

      setError(null);
      setBusy(true);
      setBusyLabel(
        "Aflæser screenshot med Gemini AI og sætter op på vores måde..."
      );

      try {
        const clientKey = getStoredClientGeminiKey();
        const res = await fetch("/api/import-image", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(clientKey ? { "x-gemini-api-key": clientKey } : {}),
          },
          body: JSON.stringify({
            images: imagesToImport.map((s) => ({
              base64: s.base64,
              mimeType: s.mimeType,
            })),
          }),
        });
        const data = (await res.json()) as ImportApiResponse & {
          error?: string;
        };
        if (!res.ok || !data.draft) {
          throw new Error(
            data.error || "Kunne ikke aflæse opskriften fra screenshotet."
          );
        }

        setDraft(data.draft);
        setImportMeta({
          translated: data.translated,
          convertedUnits: data.convertedUnits,
          warning: data.warning,
          detectedLanguage: data.detectedLanguage,
        });
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Fejl ved aflæsning af billede."
        );
      } finally {
        setBusy(false);
        setBusyLabel("");
      }
    },
    []
  );

  // Handle incoming links or screenshots from Web Share Target / iOS Shortcut
  useEffect(() => {
    if (handledShareRef.current) return;
    const sharedUrl =
      searchParams.get("sharedUrl") ||
      searchParams.get("url") ||
      searchParams.get("text") ||
      "";
    const sharedFlag = searchParams.get("shared");
    const tabParam = searchParams.get("tab");

    if (tabParam === "screenshot") {
      handledShareRef.current = true;
      setTab("screenshot");
      return;
    }

    if (sharedUrl.trim()) {
      const urlMatch = sharedUrl.match(/https?:\/\/[^\s"'<>]+/i);
      const extracted = urlMatch ? urlMatch[0] : sharedUrl.trim();
      handledShareRef.current = true;
      setTab("link");
      setUrlInput(extracted);
      if (typeof window !== "undefined") {
        window.history.replaceState({}, "", "/tilfoej");
      }
      void runImportLink(extracted);
      return;
    }

    if (sharedFlag === "1" && typeof window !== "undefined" && "caches" in window) {
      handledShareRef.current = true;
      setTab("screenshot");
      window.history.replaceState({}, "", "/tilfoej");

      (async () => {
        try {
          const shareCache = await caches.open("mine-opskrifter-share-v1");
          const metaRes = await shareCache.match("/_shared_meta");
          if (!metaRes) return;
          const meta = (await metaRes.json()) as { count?: number };
          const count = Math.min(4, Math.max(0, meta.count ?? 0));

          const loaded: CompressedImage[] = [];
          for (let i = 0; i < count; i++) {
            const imgRes = await shareCache.match(`/_shared_image_${i}`);
            if (imgRes) {
              const blob = await imgRes.blob();
              const compressed = await fileToCompressedImage(blob, 1600, 0.84);
              loaded.push(compressed);
            }
          }
          const keys = await shareCache.keys();
          await Promise.all(keys.map((k) => shareCache.delete(k)));

          if (loaded.length > 0) {
            setScreenshots(loaded);
            await runImportScreenshots(loaded);
          }
        } catch (err) {
          console.warn("Could not read shared screenshot:", err);
        }
      })();
    }
  }, [searchParams, runImportLink, runImportScreenshots]);

  // Support pasting screenshots directly with Ctrl+V / Cmd+V
  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      if (draft) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      const imageFiles: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const f = item.getAsFile();
          if (f) imageFiles.push(f);
        }
      }
      if (imageFiles.length > 0) {
        e.preventDefault();
        setTab("screenshot");
        await handleFilesSelected(imageFiles);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  const handleFilesSelected = async (files: FileList | File[]) => {
    const fileArray = Array.from(files).filter((f) =>
      f.type.startsWith("image/")
    );
    if (fileArray.length === 0) return;

    setError(null);
    try {
      const processed: CompressedImage[] = [];
      for (const f of fileArray.slice(0, 4)) {
        const compressed = await fileToCompressedImage(f, 1600, 0.84);
        processed.push(compressed);
      }
      setScreenshots((prev) => [...prev, ...processed].slice(0, 4));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Kunne ikke indlæse billedet."
      );
    }
  };

  const handlePasteUrlFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setUrlInput(text.trim());
    } catch {
      showToast("Indsæt linket i feltet med fingeren eller Ctrl+V.", "info");
    }
  };

  const handleImportLink = async (e: React.FormEvent) => {
    e.preventDefault();
    await runImportLink(urlInput);
  };

  const handleImportScreenshots = async () => {
    await runImportScreenshots(screenshots);
  };

  const handleSave = async (finalDraft: RecipeDraft) => {
    const saved = await saveRecipe(finalDraft);
    showToast(`"${saved.title}" gemt i Mine Opskrifter!`);
    router.push(`/opskrift/${saved.id}`);
  };

  const resetAll = () => {
    setDraft(null);
    setImportMeta(null);
    setError(null);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C25E3E]">
            Ny opskrift
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#26211D] tracking-tight mt-0.5">
            {draft ? "Gennemse på vores måde" : "Tilføj til kogebogen"}
          </h1>
          <p className="text-sm text-[#6E6359] mt-1">
            {draft
              ? "Tjek ingredienser, trin og billede – og ret det du vil, før du gemmer."
              : "Indsæt et link eller upload et screenshot – vi fjerner støj, oversætter til dansk og omregner mål."}
          </p>
        </div>

        {draft && (
          <button
            type="button"
            onClick={resetAll}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-[#F3ECE2] hover:bg-[#EAE0D3] px-4 py-2 text-xs font-semibold text-[#26211D]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Start forfra
          </button>
        )}
      </header>

      {/* Step 1: Choose Import Source */}
      {!draft && (
        <>
          {/* Segmented Mode Tabs */}
          <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-[#EFE7DC] border border-[#E8DFD3]">
            {(
              [
                { id: "link", label: "Fra link", icon: Link2 },
                { id: "screenshot", label: "Screenshot", icon: Camera },
                { id: "manual", label: "Skriv selv", icon: PenLine },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setTab(id);
                    setError(null);
                    if (id === "manual") {
                      setDraft(createEmptyDraft("manual"));
                    }
                  }}
                  className={`flex items-center justify-center gap-2 rounded-xl py-3 px-3 text-xs sm:text-sm font-semibold transition-all ${
                    active
                      ? "bg-white text-[#26211D] shadow-sm"
                      : "text-[#6E6359] hover:text-[#26211D]"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 ${active ? "text-[#C25E3E]" : ""}`}
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* LINK IMPORT PANEL */}
          {tab === "link" && (
            <form
              onSubmit={handleImportLink}
              className="rounded-3xl bg-white border border-[#E8DFD3] p-5 sm:p-8 shadow-sm space-y-5"
            >
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-[#26211D]">
                  Indsæt link til en opskrift
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <Link2 className="w-5 h-5 text-[#8E8176] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="url"
                      required
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="https://valdemarsro.dk/... eller udenlandsk madblog"
                      className="w-full rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3] pl-11 pr-4 py-3.5 text-sm sm:text-base text-[#26211D] focus:outline-none focus:border-[#C25E3E]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handlePasteUrlFromClipboard}
                    className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#F3ECE2] hover:bg-[#EAE0D3] px-4 py-3.5 text-sm font-medium text-[#26211D] shrink-0"
                  >
                    <ClipboardPaste className="w-4 h-4 text-[#C25E3E]" />
                    Indsæt
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 text-xs text-[#6E6359]">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF7F2] border border-[#EFE7DC] px-3 py-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#C25E3E]" />
                  Fjerner reklamer & fyldtekst
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF7F2] border border-[#EFE7DC] px-3 py-1">
                  🇩🇰 Oversætter automatisk til dansk
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF7F2] border border-[#EFE7DC] px-3 py-1">
                  ⚖️ Omregner cups / oz / °F til dl / g / °C
                </span>
              </div>

              <button
                type="submit"
                disabled={busy || !urlInput.trim()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#C25E3E] hover:bg-[#A94D30] text-white py-4 px-6 text-sm sm:text-base font-semibold shadow-md transition-all active:scale-[0.99] disabled:opacity-50"
              >
                {busy ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    {busyLabel}
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    Hent opskrift på vores måde
                  </>
                )}
              </button>
            </form>
          )}

          {/* SCREENSHOT IMPORT PANEL */}
          {tab === "screenshot" && (
            <div className="rounded-3xl bg-white border border-[#E8DFD3] p-5 sm:p-8 shadow-sm space-y-5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => {
                  if (e.target.files) {
                    void handleFilesSelected(e.target.files);
                  }
                  e.target.value = "";
                }}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (e.dataTransfer.files) {
                    void handleFilesSelected(e.dataTransfer.files);
                  }
                }}
                className="w-full rounded-2xl border-2 border-dashed border-[#D8CBB9] hover:border-[#C25E3E] bg-[#FAF7F2] hover:bg-[#F7EFE8] transition-all p-8 sm:p-10 flex flex-col items-center justify-center text-center gap-3 group"
              >
                <div className="h-14 w-14 rounded-2xl bg-white border border-[#E8DFD3] flex items-center justify-center text-[#C25E3E] shadow-sm group-hover:scale-105 transition-transform">
                  <Upload className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <p className="font-editorial text-lg font-semibold text-[#26211D]">
                    Vælg screenshot eller tag foto af opskrift
                  </p>
                  <p className="text-xs sm:text-sm text-[#6E6359]">
                    Du kan uploade op til 4 screenshots ad gangen (f.eks. fra
                    Instagram, TikTok eller en kogebog) – eller trykke Ctrl+V.
                  </p>
                </div>
              </button>

              {screenshots.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#6E6359]">
                      Valgte billeder ({screenshots.length}/4)
                    </span>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#C25E3E] hover:underline"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      Tilføj flere
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {screenshots.map((img, idx) => (
                      <div
                        key={idx}
                        className="relative aspect-[3/4] rounded-xl overflow-hidden border border-[#E8DFD3] bg-[#F3ECE2]"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.dataUrl}
                          alt={`Screenshot ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          aria-label="Fjern billede"
                          onClick={() =>
                            setScreenshots((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="absolute top-1.5 right-1.5 h-7 w-7 rounded-full bg-[#26211D]/80 text-white flex items-center justify-center"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      onClick={handleImportScreenshots}
                      disabled={busy}
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#C25E3E] hover:bg-[#A94D30] text-white py-4 px-6 text-sm sm:text-base font-semibold shadow-md transition-all disabled:opacity-50"
                    >
                      {busy ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin" />
                          {busyLabel}
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-5 h-5" />
                          Aflæs opskrift med Gemini AI
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setDraft(createEmptyDraft("screenshot"))}
                      disabled={busy}
                      className="rounded-2xl bg-[#F3ECE2] hover:bg-[#EAE0D3] text-[#26211D] py-4 px-5 text-sm font-medium"
                    >
                      Udfyld selv
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="rounded-2xl bg-[#FDF1EE] border border-[#F2CFC7] p-4 flex items-start gap-3 text-sm text-[#9E3A2B]">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">Ups, det lykkedes ikke helt</p>
                <p className="text-xs sm:text-sm leading-relaxed">{error}</p>
              </div>
            </div>
          )}
        </>
      )}

      {/* Step 2: Review & Edit Draft */}
      {draft && (
        <div className="space-y-4">
          {importMeta &&
            (importMeta.translated ||
              importMeta.convertedUnits ||
              importMeta.warning) && (
              <div className="space-y-2">
                {(importMeta.translated || importMeta.convertedUnits) && (
                  <div className="rounded-2xl bg-[#ECF2EC] border border-[#D3E0D2] px-4 py-3 flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#3F563E]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span className="font-medium">
                      Opskriften er sat op på vores måde:
                    </span>
                    {importMeta.translated && (
                      <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-semibold">
                        Oversat til dansk
                      </span>
                    )}
                    {importMeta.convertedUnits && (
                      <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-semibold">
                        Mål omregnet til danske enheder
                      </span>
                    )}
                  </div>
                )}

                {importMeta.warning && (
                  <div className="rounded-2xl bg-[#FBF4E5] border border-[#EBD8AF] px-4 py-3 text-xs sm:text-sm text-[#7A571F]">
                    {importMeta.warning}
                  </div>
                )}
              </div>
            )}

          <RecipeEditor
            initialDraft={draft}
            sourceScreenshots={screenshots.map((s) => s.dataUrl)}
            submitLabel="Gem i Mine Opskrifter"
            onSave={handleSave}
            onCancel={resetAll}
          />
        </div>
      )}
    </div>
  );
}

export default function AddRecipePage() {
  return (
    <Suspense>
      <AddRecipeContent />
    </Suspense>
  );
}
