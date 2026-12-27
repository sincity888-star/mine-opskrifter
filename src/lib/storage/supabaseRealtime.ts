import { createClient } from "@supabase/supabase-js";
import { getClientHouseholdId } from "@/lib/auth";
import { isSupabaseConfigured } from "./supabaseRepository";

/**
 * Subscribes to Supabase Postgres changes on `recipes`, `shopping_items`,
 * and `meal_plans` scoped to the active household so edits on phone, tablet,
 * or desktop propagate in real time without leaking across families.
 */
export function subscribeToSupabaseChanges(onChange: () => void): () => void {
  if (!isSupabaseConfigured()) {
    return () => {};
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const householdId = getClientHouseholdId();
  const filter = householdId ? `household_id=eq.${householdId}` : undefined;
  const channelName = householdId
    ? `mine-opskrifter-realtime-${householdId}`
    : "mine-opskrifter-realtime";

  let debounceTimer: number | null = null;
  const trigger = () => {
    if (debounceTimer) window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
      onChange();
    }, 350);
  };

  const channel = supabase
    .channel(channelName)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "recipes", ...(filter ? { filter } : {}) },
      trigger
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "shopping_items",
        ...(filter ? { filter } : {}),
      },
      trigger
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "meal_plans",
        ...(filter ? { filter } : {}),
      },
      trigger
    )
    .subscribe();

  return () => {
    if (debounceTimer) window.clearTimeout(debounceTimer);
    void supabase.removeChannel(channel);
  };
}
