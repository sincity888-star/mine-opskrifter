import type { Metadata } from "next";
import { isSupabaseConfigured, supabaseRepository } from "@/lib/storage/supabaseRepository";
import { SharedRecipeView } from "@/components/SharedRecipeView";
import { Recipe } from "@/types/recipe";

export const dynamic = "force-dynamic";

async function loadPublicRecipe(id: string): Promise<Recipe | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    return await supabaseRepository.getRecipe(id);
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const recipe = await loadPublicRecipe(id);
  if (!recipe) {
    return {
      title: "Opskrift · Mine Opskrifter · by Sincity",
    };
  }
  return {
    title: `${recipe.title} · Mine Opskrifter`,
    description:
      recipe.description ||
      `${recipe.servings} pers. – delt fra Mine Opskrifter · På vores måde · by Sincity`,
    openGraph: {
      title: `${recipe.title} · Mine Opskrifter`,
      description:
        recipe.description ||
        `Reklamefri opskrift på vores måde · by Sincity`,
      ...(recipe.imageUrl && !recipe.imageUrl.startsWith("data:")
        ? { images: [{ url: recipe.imageUrl }] }
        : {}),
    },
  };
}

export default async function SharedRecipePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const recipe = await loadPublicRecipe(id);

  return <SharedRecipeView recipeId={id} initialRecipe={recipe} />;
}
