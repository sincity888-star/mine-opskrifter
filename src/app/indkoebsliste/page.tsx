"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  ExternalLink,
  Layers,
  List,
  Loader2,
  Plus,
  ShoppingBasket,
  Sparkles,
  Store,
  Trash2,
  X,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import {
  AISLE_META,
  AISLE_ORDER,
  categorizeShoppingItem,
  SupermarketAisle,
} from "@/lib/shoppingUtils";
import {
  bulkMergeAiPrices,
  formatDkk,
  getSelectedSupermarket,
  getSupermarketInfo,
  loadPriceBook,
  makePriceKey,
  setSelectedSupermarket,
  setStoredItemPrice,
  StoredPriceEntry,
  SUPERMARKETS,
  SupermarketId,
} from "@/lib/supermarketUtils";
import { getStoredClientGeminiKey } from "@/lib/storage";
import { ShoppingItem } from "@/types/recipe";

export default function ShoppingListPage() {
  const {
    shoppingItems,
    addShoppingItems,
    consolidateShoppingList,
    toggleShoppingItem,
    deleteShoppingItem,
    clearCheckedShoppingItems,
    showToast,
  } = useApp();

  const [newItemText, setNewItemText] = useState("");
  const [groupByAisle, setGroupByAisle] = useState(true);
  const [selectedStore, setSelectedStore] = useState<SupermarketId>("rema1000");
  const [priceBook, setPriceBook] = useState<Record<string, StoredPriceEntry>>(
    {}
  );
  const [packNotes, setPackNotes] = useState<Record<string, string>>({});
  const [estimating, setEstimating] = useState(false);
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [priceInputVal, setPriceInputVal] = useState("");

  useEffect(() => {
    setSelectedStore(getSelectedSupermarket());
    setPriceBook(loadPriceBook());
  }, []);

  const storeInfo = useMemo(
    () => getSupermarketInfo(selectedStore),
    [selectedStore]
  );

  const handleSelectStore = (id: SupermarketId) => {
    setSelectedStore(id);
    setSelectedSupermarket(id);
    setEditingPriceId(null);
  };

  const getItemPriceEntry = (item: ShoppingItem): StoredPriceEntry | null => {
    const key = makePriceKey(selectedStore, item.name);
    return priceBook[key] ?? null;
  };

  const { activeItems, checkedItems, aisleGroups, priceTotals } = useMemo(() => {
    const active = shoppingItems.filter((i) => !i.checked);
    const checked = shoppingItems.filter((i) => i.checked);

    const grouped = new Map<SupermarketAisle, ShoppingItem[]>();
    for (const aisle of AISLE_ORDER) {
      grouped.set(aisle, []);
    }
    for (const item of active) {
      const aisle = categorizeShoppingItem(item.name);
      grouped.get(aisle)!.push(item);
    }

    const nonEmptyGroups = AISLE_ORDER.map((aisle) => ({
      aisle,
      meta: AISLE_META[aisle],
      items: grouped.get(aisle)!,
    })).filter((g) => g.items.length > 0);

    let activeTotal = 0;
    let basketTotal = 0;
    let pricedCount = 0;

    for (const item of active) {
      const entry = priceBook[makePriceKey(selectedStore, item.name)];
      if (entry && entry.price > 0) {
        activeTotal += entry.price;
        pricedCount++;
      }
    }
    for (const item of checked) {
      const entry = priceBook[makePriceKey(selectedStore, item.name)];
      if (entry && entry.price > 0) {
        basketTotal += entry.price;
        pricedCount++;
      }
    }

    return {
      activeItems: active,
      checkedItems: checked,
      aisleGroups: nonEmptyGroups,
      priceTotals: {
        activeTotal,
        basketTotal,
        grandTotal: activeTotal + basketTotal,
        pricedCount,
      },
    };
  }, [shoppingItems, priceBook, selectedStore]);

  const handleAddManualItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newItemText.trim();
    if (!cleaned) return;

    const match = cleaned.match(
      /^([\d.,/½¼¾–-]+)\s*(kg|g|l|dl|ml|spsk|tsk|stk|pk|pakke|dåse|dåser|bundt|fed)?\s+(.+)$/i
    );
    const res = match
      ? await addShoppingItems([
          {
            amount: match[1].trim(),
            unit: (match[2] ?? "").trim(),
            name: match[3].trim(),
          },
        ])
      : await addShoppingItems([{ amount: "", unit: "", name: cleaned }]);

    if (res.merged > 0) {
      showToast("Lagt sammen med eksisterende vare på listen!");
    }
    setNewItemText("");
  };

  const handleConsolidate = async () => {
    const mergedCount = await consolidateShoppingList();
    if (mergedCount > 0) {
      showToast(`Lagde ${mergedCount} ens varer sammen!`);
    } else {
      showToast("Alle varer er allerede lagt sammen", "info");
    }
  };

  const handleEstimatePrices = async () => {
    if (shoppingItems.length === 0) return;
    try {
      setEstimating(true);
      const clientKey = getStoredClientGeminiKey();
      const res = await fetch("/api/estimate-prices", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(clientKey ? { "x-gemini-api-key": clientKey } : {}),
        },
        body: JSON.stringify({
          store: selectedStore,
          items: shoppingItems.map((i) => ({
            id: i.id,
            name: i.name,
            amount: i.amount,
            unit: i.unit,
          })),
        }),
      });
      const data = (await res.json()) as {
        estimates?: Array<{
          id: string;
          estimatedDkk: number;
          packNote?: string;
        }>;
        error?: string;
      };
      if (!res.ok || !data.estimates) {
        throw new Error(data.error || "Kunne ikke estimere priser.");
      }

      const toStore: Array<{ name: string; price: number }> = [];
      const nextNotes: Record<string, string> = { ...packNotes };
      for (const est of data.estimates) {
        const item = shoppingItems.find((it) => it.id === est.id);
        if (item) {
          toStore.push({ name: item.name, price: est.estimatedDkk });
          if (est.packNote) {
            nextNotes[item.id] = est.packNote;
          }
        }
      }
      setPackNotes(nextNotes);
      const updated = bulkMergeAiPrices(selectedStore, toStore);
      setPriceBook(updated);
      showToast(`Prisestimater hentet for ${storeInfo.name}!`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Fejl ved prisestimering.",
        "error"
      );
    } finally {
      setEstimating(false);
    }
  };

  const startEditPrice = (item: ShoppingItem) => {
    const existing = getItemPriceEntry(item);
    setEditingPriceId(item.id);
    setPriceInputVal(
      existing ? String(existing.price).replace(".", ",") : ""
    );
  };

  const saveEditPrice = (item: ShoppingItem) => {
    const num = parseFloat(priceInputVal.replace(",", ".").trim());
    const updated = setStoredItemPrice(
      selectedStore,
      item.name,
      Number.isFinite(num) && num > 0 ? num : 0,
      "manual"
    );
    setPriceBook(updated);
    setEditingPriceId(null);
    if (Number.isFinite(num) && num > 0) {
      showToast(`Gemte ${formatDkk(num)} kr. for ${item.name} i ${storeInfo.name}`);
    }
  };

  const renderItemRow = (item: ShoppingItem) => {
    const priceEntry = getItemPriceEntry(item);
    const isEditingPrice = editingPriceId === item.id;

    return (
      <div
        key={item.id}
        className="flex items-center justify-between gap-2 px-4 py-3.5 hover:bg-[#FAF7F2]/60 transition-colors"
      >
        <button
          type="button"
          onClick={() => toggleShoppingItem(item.id)}
          className="flex-1 flex items-start gap-3.5 text-left min-w-0"
        >
          <span className="mt-0.5 h-6 w-6 rounded-lg border-2 border-[#D4C7B7] bg-white shrink-0" />
          <div className="space-y-0.5 min-w-0">
            <p className="text-[15px] text-[#26211D] leading-snug">
              {(item.amount || item.unit) && (
                <strong className="font-semibold mr-1.5">
                  {[item.amount, item.unit].filter(Boolean).join(" ")}
                </strong>
              )}
              {item.name}
            </p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              {item.recipeTitle && (
                <span className="text-[11px] text-[#8E8176] truncate max-w-[200px]">
                  Fra {item.recipeTitle}
                </span>
              )}
              {packNotes[item.id] && (
                <span className="text-[11px] text-[#5A7358]">
                  · {packNotes[item.id]}
                </span>
              )}
            </div>
          </div>
        </button>

        {/* Price Pill / Inline Price Editor */}
        <div className="flex items-center gap-1.5 shrink-0">
          {isEditingPrice ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveEditPrice(item);
              }}
              className="flex items-center gap-1"
            >
              <input
                type="text"
                inputMode="decimal"
                autoFocus
                value={priceInputVal}
                onChange={(e) => setPriceInputVal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setEditingPriceId(null);
                }}
                placeholder="kr"
                className="w-16 rounded-lg bg-[#FAF7F2] border border-[#C25E3E] px-2 py-1 text-xs text-right font-semibold focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Gem pris"
                className="h-7 w-7 rounded-lg bg-[#5A7358] text-white flex items-center justify-center"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => startEditPrice(item)}
              title={
                priceEntry
                  ? priceEntry.source === "manual"
                    ? `Din gemte pris i ${storeInfo.name} – klik for at rette`
                    : `AI ca.-pris i ${storeInfo.name} – klik for at rette til nøjagtig pris`
                  : `Indtast pris for ${storeInfo.name}`
              }
              className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                priceEntry
                  ? priceEntry.source === "manual"
                    ? "bg-[#ECF2EC] text-[#3F563E] border border-[#D3E0D2]"
                    : "bg-[#F3ECE2] text-[#5D534A] border border-[#E8DFD3]"
                  : "bg-white text-[#9A8E83] border border-dashed border-[#D8CBB9] hover:border-[#C25E3E] hover:text-[#C25E3E]"
              }`}
            >
              {priceEntry
                ? `${priceEntry.source === "ai" ? "~" : ""}${formatDkk(priceEntry.price)} kr`
                : "+ kr"}
            </button>
          )}

          <a
            href={storeInfo.searchUrl(item.name)}
            target="_blank"
            rel="noopener noreferrer"
            title={`Slå ${item.name} op i ${storeInfo.name} / tilbud`}
            className="hidden sm:flex h-8 w-8 rounded-full items-center justify-center text-[#A09488] hover:text-[#26211D] hover:bg-[#F3ECE2]"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <button
            type="button"
            onClick={() => deleteShoppingItem(item.id)}
            aria-label="Fjern vare"
            className="h-8 w-8 rounded-full flex items-center justify-center text-[#A09488] hover:text-[#9E3A2B] hover:bg-[#FDF1EE]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C25E3E]">
            Supermarkedet
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#26211D] tracking-tight mt-0.5">
            Indkøbsliste
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeItems.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setGroupByAisle((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E8DFD3] hover:border-[#D4C7B7] px-3.5 py-2 text-xs font-semibold text-[#26211D]"
              >
                {groupByAisle ? (
                  <>
                    <List className="w-3.5 h-3.5 text-[#C25E3E]" />
                    Samlet visning
                  </>
                ) : (
                  <>
                    <Layers className="w-3.5 h-3.5 text-[#5A7358]" />
                    Efter afdeling
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleConsolidate}
                title="Læg ens varer sammen"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F3ECE2] hover:bg-[#EAE0D3] px-3.5 py-2 text-xs font-semibold text-[#26211D]"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#C25E3E]" />
                Saml ens varer
              </button>
            </>
          )}

          {checkedItems.length > 0 && (
            <button
              type="button"
              onClick={async () => {
                await clearCheckedShoppingItems();
                showToast("Afkrydsede varer ryddet", "info");
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F3ECE2] hover:bg-[#EAE0D3] px-4 py-2 text-xs font-semibold text-[#26211D]"
            >
              <Trash2 className="w-3.5 h-3.5 text-[#C25E3E]" />
              Ryd afkrydsede ({checkedItems.length})
            </button>
          )}
        </div>
      </header>

      {/* Supermarket Selector & Price Budget Card */}
      <section className="rounded-3xl bg-white border border-[#E8DFD3] p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Store className="w-4 h-4 text-[#C25E3E]" />
            <span className="text-xs font-semibold uppercase tracking-wider text-[#6E6359]">
              Valgt supermarked
            </span>
          </div>

          {shoppingItems.length > 0 && (
            <button
              type="button"
              onClick={handleEstimatePrices}
              disabled={estimating}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#26211D] hover:bg-[#3A322C] text-[#FAF7F2] px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60"
            >
              {estimating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-[#E6B36A]" />
              )}
              {estimating
                ? `Estimerer for ${storeInfo.shortName}...`
                : `Estimér priser (${storeInfo.shortName})`}
            </button>
          )}
        </div>

        {/* Store Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {SUPERMARKETS.map((store) => {
            const active = store.id === selectedStore;
            return (
              <button
                key={store.id}
                type="button"
                onClick={() => handleSelectStore(store.id)}
                style={
                  active
                    ? {
                        backgroundColor: store.accent,
                        color: "#FFFFFF",
                        borderColor: store.accent,
                      }
                    : undefined
                }
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-all ${
                  active
                    ? "shadow-xs"
                    : "bg-[#FAF7F2] text-[#6E6359] border-[#E8DFD3] hover:text-[#26211D]"
                }`}
              >
                {store.shortName}
              </button>
            );
          })}
        </div>

        {/* Totals & Honest Disclaimer */}
        {shoppingItems.length > 0 && (
          <div className="pt-2 border-t border-[#F3ECE2] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-3 text-[#26211D]">
              <span>
                Estimeret total:{" "}
                <strong className="text-sm font-bold">
                  {priceTotals.pricedCount > 0
                    ? `~${formatDkk(priceTotals.grandTotal)} kr.`
                    : "Ikke estimeret endnu"}
                </strong>
              </span>
              {priceTotals.basketTotal > 0 && (
                <span className="text-[#5A7358] font-medium">
                  (I kurven: ~{formatDkk(priceTotals.basketTotal)} kr.)
                </span>
              )}
            </div>
            <span className="text-[11px] text-[#8E8176]">
              Vejledende ca.-priser + dine rettede priser · tryk på{" "}
              <strong>kr</strong> for at gemme egen pris
            </span>
          </div>
        )}
      </section>

      {/* Quick Add Bar */}
      <form onSubmit={handleAddManualItem} className="flex gap-2">
        <input
          type="text"
          value={newItemText}
          onChange={(e) => setNewItemText(e.target.value)}
          placeholder="Tilføj vare (f.eks. 1 l sødmælk eller Smør)..."
          className="flex-1 rounded-2xl bg-white border border-[#E8DFD3] px-4 py-3.5 text-sm sm:text-base text-[#26211D] placeholder:text-[#9A8E83] shadow-xs focus:outline-none focus:border-[#C25E3E]"
        />
        <button
          type="submit"
          disabled={!newItemText.trim()}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-[#C25E3E] hover:bg-[#A94D30] text-white px-5 py-3.5 text-sm font-semibold shadow-sm disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          Tilføj
        </button>
      </form>

      {shoppingItems.length === 0 ? (
        <section className="rounded-3xl bg-white border border-[#E8DFD3] p-10 text-center space-y-4">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-[#ECF2EC] text-[#5A7358] flex items-center justify-center">
            <ShoppingBasket className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl font-semibold text-[#26211D]">
              Indkøbslisten er tom
            </h2>
            <p className="text-sm text-[#6E6359]">
              Tilføj varer herover, eller åbn en opskrift og tryk{" "}
              <strong>“Tilføj til indkøbsliste”</strong>.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex items-center rounded-full bg-[#F3ECE2] hover:bg-[#EAE0D3] text-[#26211D] px-5 py-2.5 text-sm font-semibold"
          >
            Gå til opskrifter
          </Link>
        </section>
      ) : (
        <div className="space-y-6">
          {/* Active Items */}
          {activeItems.length > 0 &&
            (groupByAisle ? (
              <div className="space-y-4">
                {aisleGroups.map(({ aisle, meta, items }) => (
                  <section
                    key={aisle}
                    className="rounded-3xl bg-white border border-[#E8DFD3] overflow-hidden shadow-sm"
                  >
                    <div
                      className="px-4 py-2.5 border-b border-[#F3ECE2] flex items-center justify-between"
                      style={{ backgroundColor: meta.bgSoft }}
                    >
                      <span
                        className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5"
                        style={{ color: meta.accent }}
                      >
                        <span>{meta.emoji}</span>
                        {aisle}
                      </span>
                      <span
                        className="text-[11px] font-semibold"
                        style={{ color: meta.accent }}
                      >
                        {items.length}
                      </span>
                    </div>
                    <div className="divide-y divide-[#F3ECE2]">
                      {items.map(renderItemRow)}
                    </div>
                  </section>
                ))}
              </div>
            ) : (
              <section className="rounded-3xl bg-white border border-[#E8DFD3] overflow-hidden shadow-sm divide-y divide-[#F3ECE2]">
                {activeItems.map(renderItemRow)}
              </section>
            ))}

          {/* Checked Items */}
          {checkedItems.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#8E8176] px-2">
                I kurven ({checkedItems.length})
              </h2>
              <div className="rounded-3xl bg-[#FAF7F2] border border-[#E8DFD3] overflow-hidden divide-y divide-[#EFE7DC]">
                {checkedItems.map((item) => {
                  const priceEntry = getItemPriceEntry(item);
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 opacity-75"
                    >
                      <button
                        type="button"
                        onClick={() => toggleShoppingItem(item.id)}
                        className="flex-1 flex items-center gap-3.5 text-left"
                      >
                        <span className="h-6 w-6 rounded-lg bg-[#5A7358] text-white flex items-center justify-center shrink-0">
                          <Check className="w-4 h-4" strokeWidth={3} />
                        </span>
                        <span className="text-sm text-[#7B7066] line-through">
                          {[item.amount, item.unit, item.name]
                            .filter(Boolean)
                            .join(" ")}
                        </span>
                      </button>
                      {priceEntry && (
                        <span className="text-xs font-medium text-[#7B7066] shrink-0">
                          {priceEntry.source === "ai" ? "~" : ""}
                          {formatDkk(priceEntry.price)} kr
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteShoppingItem(item.id)}
                        aria-label="Fjern vare"
                        className="h-8 w-8 rounded-full flex items-center justify-center text-[#A09488] hover:text-[#9E3A2B]"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
