import { createClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "./supabaseRepository";

/**
 * Subscribes to Supabase Postgres changes on `recipes` and `shopping_items`
 * so edits on phone, tablet, or desktop propagate in real time.
 */
export function subscribeToSupabaseChanges(onChange: () => void): () => void {
  if (!isSupabaseConfigured()) {
    return () => {};
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  let debounceTimer: number | null = null;
  const trigger = () => {
    if (debounceTimer) window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
      onChange();
    }, 350);
  };

  const channel = supabase
    .channel("mine-opskrifter-realtime")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "recipes" },
      trigger
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "shopping_items" },
      trigger
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "meal_plans" },
      trigger
    )
    .subscribe();

  return () => {
    if (debounceTimer) window.clearTimeout(debounceTimer);
    void supabase.removeChannel(channel);
  };
}
