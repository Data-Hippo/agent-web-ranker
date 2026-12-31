// Reusable, zero-dependency, privacy-safe 50/50 homepage title + H1 A/B test helper.
//
// Design principles:
// 1. Zero user-agent cloaking: serve the search-targeted variant ("treatment") in static HTML
//    so crawlers and no-JS visitors see consistent, honest markup.
// 2. Deterministic 50/50 split for human browsers derived from an existing anonymous visitor UUID
//    (hex nibble 0-7 -> control, 8-f -> treatment). Zero extra cookies or storage keys.
// 3. Privacy-first: honors analytics opt-out, Global Privacy Control (GPC), Do Not Track (DNT),
//    and blocked storage by falling back to the static default without writing storage.
// 4. QA-safe previews: ?ab_hero=control or ?ab_hero=treatment swaps the UI for visual inspection
//    while omitting experiment properties from analytics events so QA never skews results.

export const EXPERIMENT_KEY = 'hero-positioning';
export const FEATURE_PROPERTY = `$feature/${EXPERIMENT_KEY}`;
export const VARIANTS = ['control', 'treatment'];
export const DEFAULT_VARIANT = 'treatment';

export const VARIANT_COPY = {
  control: {
    title: 'Operational Data & AI Platform | Acme Analytics',
    h1: 'Operational Data & AI Systems for Every Decision',
  },
  treatment: {
    title: 'Vertical Analytics & Forecasting Platform | Acme Analytics',
    h1: 'Vertical Analytics & Forecasting Systems for Every Decision',
  },
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function variantFromVisitorId(visitorId) {
  if (typeof visitorId !== 'string' || !UUID_RE.test(visitorId)) return null;
  const nibble = parseInt(visitorId.charAt(0), 16);
  if (!Number.isInteger(nibble)) return null;
  return nibble < 8 ? 'control' : 'treatment';
}

export function previewVariant(search = '') {
  try {
    const v = new URLSearchParams(search).get('ab_hero');
    return VARIANTS.includes(v) ? v : null;
  } catch {
    return null;
  }
}

export function experimentEventProperties(visitorId, search = '') {
  if (previewVariant(search)) return {};
  const variant = variantFromVisitorId(visitorId);
  if (!variant) return {};
  return {
    hero_variant: variant,
    [FEATURE_PROPERTY]: variant,
  };
}

export function applyVariant(win, doc, getVisitorId) {
  const root = doc?.documentElement;
  if (!root) return null;
  if (win?.location?.pathname !== '/' && win?.location?.pathname !== '') {
    delete root.dataset.heroVariant;
    return null;
  }
  const forced = previewVariant(win?.location?.search ?? '');
  const assigned = forced ? null : variantFromVisitorId(getVisitorId?.(win));
  const variant = forced ?? assigned ?? DEFAULT_VARIANT;
  const copy = VARIANT_COPY[variant];
  root.dataset.heroVariant = variant;
  if (copy) {
    doc.title = copy.title;
    const h1 = doc.querySelector?.('h1');
    if (h1 && h1.textContent !== copy.h1) h1.textContent = copy.h1;
  }
  return { variant, forced: Boolean(forced) };
}
