import { useEffect } from 'react';

interface RecipeStructuredDataProps {
  recipe: {
    id: string;
    name: string;
    description?: string;
    image: string;
    ingredients: Array<{ name: string; amount: string }>;
    steps: Array<{ step: number; text: string }>;
  };
}

// Only data visible in the recipe is emitted. Dates, durations, ratings and
// nutrition are omitted until they have verified sources.
export default function RecipeStructuredData({ recipe }: RecipeStructuredDataProps) {
  useEffect(() => {
    const scriptId = `recipe-structured-data-${recipe.id}`;
    const image = new URL(recipe.image, 'https://cocktailomaker.ru').toString();
    const structuredData = {
      '@context': 'https://schema.org',
      '@type': 'Recipe',
      name: recipe.name,
      description: recipe.description || undefined,
      image: [image],
      recipeIngredient: recipe.ingredients.map(item => `${item.amount} ${item.name}`),
      recipeInstructions: recipe.steps.map(item => ({ '@type': 'HowToStep', text: item.text })),
    };
    let tag = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!tag) {
      tag = document.createElement('script');
      tag.id = scriptId;
      tag.type = 'application/ld+json';
      document.head.appendChild(tag);
    }
    tag.textContent = JSON.stringify(structuredData);
    return () => { document.getElementById(scriptId)?.remove(); };
  }, [recipe]);
  return null;
}
