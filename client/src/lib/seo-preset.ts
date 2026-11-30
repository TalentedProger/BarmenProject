import type { GenerationFilters } from '@/components/generator/GeneratorFilters';

export const GENERATOR_MODES = ['classic', 'crazy', 'summer', 'nonalcoholic', 'shot'] as const;

export interface GeneratorPreset {
  mode?: typeof GENERATOR_MODES[number];
  ingredientIds?: number[];
  source?: 'new-year' | 'article';
  tastePreferences?: Partial<GenerationFilters['tastePreferences']>;
}

// URLs contain only bounded, public configuration values. Invalid values are ignored.
export function parseGeneratorPreset(search: string): GeneratorPreset {
  const params = new URLSearchParams(search);
  const result: GeneratorPreset = {};
  const mode = params.get('mode');
  if (mode && (GENERATOR_MODES as readonly string[]).includes(mode)) result.mode = mode as GeneratorPreset['mode'];
  const source = params.get('source');
  if (source === 'new-year' || source === 'article') result.source = source;
  const ids = params.get('ingredients');
  if (ids && ids.length <= 100) {
    const parsed = ids.split(',').map(x => Number(x));
    if (parsed.length <= 10 && parsed.every(x => Number.isSafeInteger(x) && x > 0)) result.ingredientIds = Array.from(new Set(parsed));
  }
  const tasteKeys = ['sweet','sour','bitter','alcohol'] as const;
  for (const key of tasteKeys) {
    const raw = params.get(`taste_${key}`);
    if (raw !== null && /^\d{1,2}$/.test(raw)) {
      const n = Number(raw);
      if (n >= 0 && n <= 10) (result.tastePreferences ??= {})[key] = n;
    }
  }
  return result;
}
