import { localRepository } from "./localRepository";
import { isSupabaseConfigured, supabaseRepository } from "./supabaseRepository";

export type StorageMode = "local" | "supabase";

export function getStorageMode(): StorageMode {
  return isSupabaseConfigured() ? "supabase" : "local";
}

export function getRepository() {
  return isSupabaseConfigured() ? supabaseRepository : localRepository;
}

export const GEMINI_LOCAL_KEY_STORAGE = "mine-opskrifter-gemini-api-key";

export function getStoredClientGeminiKey(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(GEMINI_LOCAL_KEY_STORAGE) ?? "";
}

export function setStoredClientGeminiKey(key: string): void {
  if (typeof window === "undefined") return;
  const trimmed = key.trim();
  if (trimmed) {
    localStorage.setItem(GEMINI_LOCAL_KEY_STORAGE, trimmed);
  } else {
    localStorage.removeItem(GEMINI_LOCAL_KEY_STORAGE);
  }
}
