"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  Layers,
  List,
  Plus,
  ShoppingBasket,
  Sparkles,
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

  const { activeItems, checkedItems, aisleGroups } = useMemo(() => {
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

    return {
      activeItems: active,
      checkedItems: checked,
      aisleGroups: nonEmptyGroups,
    };
  }, [shoppingItems]);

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

  const renderItemRow = (item: ShoppingItem) => (
    <div
      key={item.id}
      className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[#FAF7F2]/60 transition-colors"
    >
      <button
        type="button"
        onClick={() => toggleShoppingItem(item.id)}
        className="flex-1 flex items-start gap-3.5 text-left"
      >
        <span className="mt-0.5 h-6 w-6 rounded-lg border-2 border-[#D4C7B7] bg-white shrink-0" />
        <div className="space-y-0.5">
          <p className="text-[15px] text-[#26211D] leading-snug">
            {(item.amount || item.unit) && (
              <strong className="font-semibold mr-1.5">
                {[item.amount, item.unit].filter(Boolean).join(" ")}
              </strong>
            )}
            {item.name}
          </p>
          {item.recipeTitle && (
            <span className="inline-block text-[11px] text-[#8E8176]">
              Fra {item.recipeTitle}
            </span>
          )}
        </div>
      </button>

      {item.recipeId && (
        <Link
          href={`/opskrift/${item.recipeId}`}
          className="hidden sm:inline-block rounded-full bg-[#F3ECE2] px-2.5 py-1 text-[11px] font-medium text-[#6E6359] hover:text-[#C25E3E] shrink-0"
        >
          Se opskrift
        </Link>
      )}

      <button
        type="button"
        onClick={() => deleteShoppingItem(item.id)}
        aria-label="Fjern vare"
        className="h-8 w-8 rounded-full flex items-center justify-center text-[#A09488] hover:text-[#9E3A2B] hover:bg-[#FDF1EE]"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );

  return (
    <div className="max-w-2xl mx-auto space-y-6">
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
                {checkedItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 opacity-70"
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
                    <button
                      type="button"
                      onClick={() => deleteShoppingItem(item.id)}
                      aria-label="Fjern vare"
                      className="h-8 w-8 rounded-full flex items-center justify-center text-[#A09488] hover:text-[#9E3A2B]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
