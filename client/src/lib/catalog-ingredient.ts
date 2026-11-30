import type { Ingredient } from "@shared/schema";

// Source catalog values are entered as numbers. Database decimal columns and
// API records use strings, so conversion belongs at the storage boundary.
export type CatalogIngredient = Omit<Ingredient, "abv" | "pricePerLiter"> & {
  abv: number | Ingredient["abv"];
  pricePerLiter: number | Ingredient["pricePerLiter"];
};
