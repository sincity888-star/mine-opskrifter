import { createClient } from "@supabase/supabase-js";
import { generateId } from "@/lib/formatters";
import { isSupabaseConfigured } from "./supabaseRepository";

const BUCKET = "recipe-images";

function dataUrlToBlob(dataUrl: string): { blob: Blob; ext: string; mime: string } {
  const [header, base64] = dataUrl.split(",");
  const mimeMatch = header?.match(/data:([^;]+);base64/);
  const mime = mimeMatch?.[1] || "image/jpeg";
  const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";

  const binary = atob(base64 || "");
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { blob: new Blob([bytes], { type: mime }), ext, mime };
}

/**
 * If Supabase is configured and imageUrl is a base64 data URL, uploads it to the
 * `recipe-images` Storage bucket and returns the lightweight public URL.
 * Falls back gracefully to the original data URL if upload fails or running locally.
 */
export async function uploadRecipeImageIfCloud(
  imageUrl: string,
  recipeId?: string
): Promise<string> {
  if (!imageUrl || !imageUrl.startsWith("data:")) {
    return imageUrl;
  }
  if (!isSupabaseConfigured()) {
    return imageUrl;
  }

  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    const { blob, ext, mime } = dataUrlToBlob(imageUrl);
    const filePath = `recipes/${recipeId || generateId()}-${Date.now()}.${ext}`;

    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(filePath, blob, {
        contentType: mime,
        cacheControl: "31536000",
        upsert: true,
      });

    if (error) {
      console.warn("Supabase storage upload failed, keeping data URL:", error.message);
      return imageUrl;
    }

    const { data } = supabase.storage.from(BUCKET).getPublicUrl(filePath);
    return data.publicUrl || imageUrl;
  } catch (err) {
    console.warn("Image upload error, falling back to inline image:", err);
    return imageUrl;
  }
}
