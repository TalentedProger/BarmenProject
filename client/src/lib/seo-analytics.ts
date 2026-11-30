type EventName = 'article_view' | 'article_cta_click' | 'recipe_open' | 'generator_open' | 'generation_started' | 'generation_completed' | 'generation_failed' | 'builder_open' | 'recipe_saved' | 'registration_completed';

const allowedKeys = new Set(['article_id','article_slug','cluster','page_type','cta_type','cta_position','destination','recipe_id','source']);
const counterId = 106880970;

function attribution(): Record<string, string> {
  try {
    const raw = sessionStorage.getItem('cocktailo_seo_attribution');
    if (!raw) return {};
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return {};
    return Object.fromEntries(['article_id','article_slug','cluster'].filter(k => typeof data[k] === 'string' && data[k].length < 100).map(k => [k,data[k]]));
  } catch { return {}; }
}

export function trackSeoEvent(event: EventName, properties: Record<string, string | number | undefined> = {}): void {
  if (typeof window === 'undefined' || typeof (window as any).ym !== 'function') return;
  try { if (localStorage.getItem('cocktailo_analytics_consent') === 'denied') return; } catch { return; }
  const combined = { ...attribution(), ...properties };
  const safe = Object.fromEntries(Object.entries(combined).filter(([key,value]) => allowedKeys.has(key) && (typeof value === 'number' || (typeof value === 'string' && value.length <= 120))));
  (window as any).ym(counterId, 'reachGoal', event, safe);
}
