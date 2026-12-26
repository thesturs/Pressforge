export type TypographyCategory = 'editorial' | 'modern' | 'bold' | 'luxury' | 'tech';

export interface FontFamilySpec {
  family: string;
  generic: 'serif' | 'sans-serif';
  /** Exact Google Fonts CSS2 axis parameter (empty string for 400-only families). */
  googleWeights: string;
  role: 'display' | 'body' | 'both';
  styleNote: string;
}

export interface TypographyPairing {
  id: string;
  label: string;
  displayFont: string;
  bodyFont: string;
  category: TypographyCategory;
  mood: string;
  bestFor: string;
  sampleHeadline: string;
  sampleBody: string;
}

export const TYPOGRAPHY_CATEGORIES: ReadonlyArray<{
  id: TypographyCategory | 'all';
  label: string;
}> = [
  { id: 'all', label: 'All' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'modern', label: 'Modern' },
  { id: 'bold', label: 'Bold' },
  { id: 'luxury', label: 'Luxury' },
  { id: 'tech', label: 'Tech' },
];

export const FONT_FAMILY_CATALOG: ReadonlyArray<FontFamilySpec> = [
  // Display & Dual-Role Serif Families
  {
    family: 'Fraunces',
    generic: 'serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'display',
    styleNote: 'Warm soft-serif',
  },
  {
    family: 'Playfair Display',
    generic: 'serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'display',
    styleNote: 'High-contrast magazine serif',
  },
  {
    family: 'Cormorant Garamond',
    generic: 'serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'display',
    styleNote: 'Fine-art display serif',
  },
  {
    family: 'Bodoni Moda',
    generic: 'serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'display',
    styleNote: 'Fashion Didone serif',
  },
  {
    family: 'Libre Baskerville',
    generic: 'serif',
    googleWeights: 'wght@400;700',
    role: 'both',
    styleNote: 'Classic print editorial serif',
  },
  {
    family: 'Cinzel',
    generic: 'serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'display',
    styleNote: 'Engraved architectural serif',
  },
  {
    family: 'Prata',
    generic: 'serif',
    googleWeights: '',
    role: 'display',
    styleNote: 'Sculpted luxury display serif',
  },
  {
    family: 'DM Serif Display',
    generic: 'serif',
    googleWeights: '',
    role: 'display',
    styleNote: 'Crisp high-contrast headline serif',
  },
  {
    family: 'Lora',
    generic: 'serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'both',
    styleNote: 'Balanced contemporary book serif',
  },
  {
    family: 'Spectral',
    generic: 'serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'both',
    styleNote: 'Screen-first editorial serif',
  },
  {
    family: 'Source Serif 4',
    generic: 'serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'both',
    styleNote: 'Longform reading serif',
  },
  {
    family: 'Libre Caslon Display',
    generic: 'serif',
    googleWeights: '',
    role: 'display',
    styleNote: 'Heritage literary serif',
  },
  {
    family: 'Bitter',
    generic: 'serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'display',
    styleNote: 'Sturdy contemporary slab serif',
  },
  {
    family: 'Fauna One',
    generic: 'serif',
    googleWeights: '',
    role: 'body',
    styleNote: 'Refined low-contrast body serif',
  },

  // Display & Dual-Role Sans Families
  {
    family: 'Bricolage Grotesque',
    generic: 'sans-serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'display',
    styleNote: 'Expressive neo-grotesque',
  },
  {
    family: 'Outfit',
    generic: 'sans-serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'display',
    styleNote: 'Clean geometric display sans',
  },
  {
    family: 'Sora',
    generic: 'sans-serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'display',
    styleNote: 'Precision technical sans',
  },
  {
    family: 'Urbanist',
    generic: 'sans-serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'display',
    styleNote: 'Airy minimalist geometric sans',
  },
  {
    family: 'Syne',
    generic: 'sans-serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'display',
    styleNote: 'Avant-garde creative studio display',
  },
  {
    family: 'Archivo',
    generic: 'sans-serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'display',
    styleNote: 'Industrial grotesque display',
  },
  {
    family: 'Oswald',
    generic: 'sans-serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'display',
    styleNote: 'Bold condensed headline sans',
  },
  {
    family: 'Barlow Condensed',
    generic: 'sans-serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'display',
    styleNote: 'Athletic condensed grotesk',
  },
  {
    family: 'Anton',
    generic: 'sans-serif',
    googleWeights: '',
    role: 'display',
    styleNote: 'Poster-weight impact display',
  },
  {
    family: 'Unbounded',
    generic: 'sans-serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'display',
    styleNote: 'Wide architectural display sans',
  },
  {
    family: 'Epilogue',
    generic: 'sans-serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'display',
    styleNote: 'Sharp contemporary sans',
  },

  // Primary Body Sans Families
  {
    family: 'Plus Jakarta Sans',
    generic: 'sans-serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'both',
    styleNote: 'Crisp geometric UI & prose sans',
  },
  {
    family: 'DM Sans',
    generic: 'sans-serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'body',
    styleNote: 'Friendly low-contrast geometric sans',
  },
  {
    family: 'Public Sans',
    generic: 'sans-serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'body',
    styleNote: 'Neutral civic & editorial sans',
  },
  {
    family: 'Manrope',
    generic: 'sans-serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'both',
    styleNote: 'Modern semi-geometric sans',
  },
  {
    family: 'Source Sans 3',
    generic: 'sans-serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'body',
    styleNote: 'Humanist reading & UI workhorse',
  },
  {
    family: 'Nunito Sans',
    generic: 'sans-serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'body',
    styleNote: 'Soft approachable humanist sans',
  },
  {
    family: 'Work Sans',
    generic: 'sans-serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'body',
    styleNote: 'Versatile screen-optimized grotesk',
  },
  {
    family: 'Lato',
    generic: 'sans-serif',
    googleWeights: 'wght@400;700',
    role: 'body',
    styleNote: 'Warm balanced corporate sans',
  },
  {
    family: 'Merriweather Sans',
    generic: 'sans-serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'body',
    styleNote: 'Sturdy open-counter screen sans',
  },
  {
    family: 'Karla',
    generic: 'sans-serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'body',
    styleNote: 'Characterful indie grotesque sans',
  },
  {
    family: 'IBM Plex Sans',
    generic: 'sans-serif',
    googleWeights: 'wght@400;500;600;700',
    role: 'body',
    styleNote: 'Engineered precision technical sans',
  },
  {
    family: 'Atkinson Hyperlegible',
    generic: 'sans-serif',
    googleWeights: 'wght@400;700',
    role: 'body',
    styleNote: 'Maximum-legibility accessibility sans',
  },
];

const FONT_SPEC_MAP = new Map<string, FontFamilySpec>(
  FONT_FAMILY_CATALOG.map((spec) => [spec.family, spec]),
);

export const ALLOWED_FONT_FAMILIES_LIST: readonly string[] = FONT_FAMILY_CATALOG.map(
  (spec) => spec.family,
);

export const DISPLAY_FONT_OPTIONS: readonly FontFamilySpec[] = FONT_FAMILY_CATALOG.filter(
  (spec) => spec.role === 'display' || spec.role === 'both',
);

export const BODY_FONT_OPTIONS: readonly FontFamilySpec[] = FONT_FAMILY_CATALOG.filter(
  (spec) => spec.role === 'body' || spec.role === 'both',
);

export const TYPOGRAPHY_PAIRINGS: readonly TypographyPairing[] = [
  // Editorial & Serif (6)
  {
    id: 'fraunces-jakarta',
    label: 'Fraunces + Plus Jakarta Sans',
    displayFont: 'Fraunces',
    bodyFont: 'Plus Jakarta Sans',
    category: 'editorial',
    mood: 'Warm soft-serif · Crisp UI',
    bestFor: 'Architecture, craft studios & publishing',
    sampleHeadline: 'Quiet craft shaped by daylight',
    sampleBody: 'Balanced optical serifs paired with clean geometric body copy for calm legibility.',
  },
  {
    id: 'fraunces-dm',
    label: 'Fraunces + DM Sans',
    displayFont: 'Fraunces',
    bodyFont: 'DM Sans',
    category: 'editorial',
    mood: 'Tactile serif · Friendly sans',
    bestFor: 'Boutique shops, hospitality & roasteries',
    sampleHeadline: 'Seasonal notes from the kiln',
    sampleBody: 'Expressive headline warmth anchored by smooth, rounded geometric paragraphs.',
  },
  {
    id: 'playfair-public',
    label: 'Playfair Display + Public Sans',
    displayFont: 'Playfair Display',
    bodyFont: 'Public Sans',
    category: 'editorial',
    mood: 'Magazine contrast · Civic clarity',
    bestFor: 'Magazines, consulting & editorial blogs',
    sampleHeadline: 'The Autumn Design Dispatch',
    sampleBody: 'High-contrast transitional serifs structured alongside neutral, dependable reading text.',
  },
  {
    id: 'cormorant-lora',
    label: 'Cormorant Garamond + Lora',
    displayFont: 'Cormorant Garamond',
    bodyFont: 'Lora',
    category: 'editorial',
    mood: 'Fine-art serif · Literary prose',
    bestFor: 'Galleries, books, museums & monographs',
    sampleHeadline: 'Studies in Stone & Shadow',
    sampleBody: 'Delicate display strokes paired with sturdy serif body typography built for longform.',
  },
  {
    id: 'baskerville-sourcesans',
    label: 'Libre Baskerville + Source Sans 3',
    displayFont: 'Libre Baskerville',
    bodyFont: 'Source Sans 3',
    category: 'editorial',
    mood: 'Print authority · Crisp screen body',
    bestFor: 'Journalism, universities & legal practices',
    sampleHeadline: 'Annual Field Report 2026',
    sampleBody: 'Classic newspaper gravitas paired with crystal-clear humanist sans-serif UI text.',
  },
  {
    id: 'spectral-karla',
    label: 'Spectral + Karla',
    displayFont: 'Spectral',
    bodyFont: 'Karla',
    category: 'editorial',
    mood: 'Screen-first serif · Indie grotesk',
    bestFor: 'Independent publications, essays & podcasts',
    sampleHeadline: 'Essays on Slow Software',
    sampleBody: 'Chiseled screen serifs harmonized with an approachable, characterful grotesque body.',
  },

  // Modern Sans (5)
  {
    id: 'bricolage-jakarta',
    label: 'Bricolage Grotesque + Plus Jakarta Sans',
    displayFont: 'Bricolage Grotesque',
    bodyFont: 'Plus Jakarta Sans',
    category: 'modern',
    mood: 'Expressive grotesk · Clean product',
    bestFor: 'Design agencies, SaaS & product launches',
    sampleHeadline: 'Built for modern WordPress teams',
    sampleBody: 'Distinctive display personality matched with high-clarity interface and paragraph copy.',
  },
  {
    id: 'outfit-manrope',
    label: 'Outfit + Manrope',
    displayFont: 'Outfit',
    bodyFont: 'Manrope',
    category: 'modern',
    mood: 'Geometric clarity · SaaS precision',
    bestFor: 'B2B SaaS, fintech & software tools',
    sampleHeadline: 'Unified metrics without the noise',
    sampleBody: 'Clean geometric headlines and tight semi-geometric body text built for dense layouts.',
  },
  {
    id: 'sora-dmsans',
    label: 'Sora + DM Sans',
    displayFont: 'Sora',
    bodyFont: 'DM Sans',
    category: 'modern',
    mood: 'Contemporary tech · Smooth reading',
    bestFor: 'Startups, apps & digital academies',
    sampleHeadline: 'Design systems that scale cleanly',
    sampleBody: 'Generous x-height display lettering paired with effortless, low-fatigue reading copy.',
  },
  {
    id: 'urbanist-nunito',
    label: 'Urbanist + Nunito Sans',
    displayFont: 'Urbanist',
    bodyFont: 'Nunito Sans',
    category: 'modern',
    mood: 'Airy minimalist · Warm humanist',
    bestFor: 'Wellness brands, coaching & online courses',
    sampleHeadline: 'Calm routines for focused work',
    sampleBody: 'Refined minimalist letterforms softened by welcoming, open-aperture body paragraphs.',
  },
  {
    id: 'syne-jakarta',
    label: 'Syne + Plus Jakarta Sans',
    displayFont: 'Syne',
    bodyFont: 'Plus Jakarta Sans',
    category: 'modern',
    mood: 'Avant-garde studio · Structured UI',
    bestFor: 'Creative portfolios, festivals & studios',
    sampleHeadline: 'Visual direction in motion',
    sampleBody: 'Sculptural studio display type grounded by crisp, predictable navigation and forms.',
  },

  // Bold & Condensed (4)
  {
    id: 'archivo-jakarta',
    label: 'Archivo + Plus Jakarta Sans',
    displayFont: 'Archivo',
    bodyFont: 'Plus Jakarta Sans',
    category: 'bold',
    mood: 'Industrial grotesk · Balanced UI',
    bestFor: 'Hardware brands, engineering & logistics',
    sampleHeadline: 'Precision hardware built to last',
    sampleBody: 'Strong neo-grotesque headlines engineered for tight hierarchy and high scannability.',
  },
  {
    id: 'oswald-sourcesans',
    label: 'Oswald + Source Sans 3',
    displayFont: 'Oswald',
    bodyFont: 'Source Sans 3',
    category: 'bold',
    mood: 'Condensed impact · Clean prose',
    bestFor: 'Sports, fitness, events & campaign hubs',
    sampleHeadline: 'Performance Driven Training',
    sampleBody: 'Tall condensed headlines maximize punch while Source Sans keeps dense details legible.',
  },
  {
    id: 'barlow-worksans',
    label: 'Barlow Condensed + Work Sans',
    displayFont: 'Barlow Condensed',
    bodyFont: 'Work Sans',
    category: 'bold',
    mood: 'Athletic condensed · Crisp workhorse',
    bestFor: 'Outdoor gear, WooCommerce & retail drops',
    sampleHeadline: 'Alpine Series Field Collection',
    sampleBody: 'Compact, energetic headline proportions paired with sturdy e-commerce body text.',
  },
  {
    id: 'anton-dmsans',
    label: 'Anton + DM Sans',
    displayFont: 'Anton',
    bodyFont: 'DM Sans',
    category: 'bold',
    mood: 'Poster weight · Calm body',
    bestFor: 'Streetwear, music labels & bold launches',
    sampleHeadline: 'LOUDER THAN EXPECTED',
    sampleBody: 'Heavy billboard display voice balanced by light, airy geometric body copy underneath.',
  },

  // Luxury & Classic (5)
  {
    id: 'bodoni-manrope',
    label: 'Bodoni Moda + Manrope',
    displayFont: 'Bodoni Moda',
    bodyFont: 'Manrope',
    category: 'luxury',
    mood: 'Fashion Didone · Sleek sans',
    bestFor: 'Fashion retail, jewelry & luxury hospitality',
    sampleHeadline: 'Atelier Collection No. 08',
    sampleBody: 'Razor-sharp hairline serifs contrasted against crisp, understated modern sans copy.',
  },
  {
    id: 'cinzel-fauna',
    label: 'Cinzel + Fauna One',
    displayFont: 'Cinzel',
    bodyFont: 'Fauna One',
    category: 'luxury',
    mood: 'Classical engraved · Gentle serif',
    bestFor: 'Fine dining, estates, wine & heritage brands',
    sampleHeadline: 'Maison Verre & Cellar',
    sampleBody: 'Timeless inscribed proportions paired with a graceful, understated serif body.',
  },
  {
    id: 'prata-lato',
    label: 'Prata + Lato',
    displayFont: 'Prata',
    bodyFont: 'Lato',
    category: 'luxury',
    mood: 'Sculpted serif · Warm humanist',
    bestFor: 'Interior design, beauty & bespoke retail',
    sampleHeadline: 'Objects of Quiet Permanence',
    sampleBody: 'Refined teardrop terminals matched with Lato’s warm, reliable storefront readability.',
  },
  {
    id: 'dmserif-dmsans',
    label: 'DM Serif Display + DM Sans',
    displayFont: 'DM Serif Display',
    bodyFont: 'DM Sans',
    category: 'luxury',
    mood: 'Matched foundry · Effortless harmony',
    bestFor: 'Modern boutiques, consultants & portfolios',
    sampleHeadline: 'Thoughtful spaces, lasting value',
    sampleBody: 'Purpose-built companion families sharing proportions for seamless visual cohesion.',
  },
  {
    id: 'lora-merriweather',
    label: 'Lora + Merriweather Sans',
    displayFont: 'Lora',
    bodyFont: 'Merriweather Sans',
    category: 'luxury',
    mood: 'Brushed literary · Sturdy screen sans',
    bestFor: 'Bookstores, culinary blogs & academies',
    sampleHeadline: 'Notes from the Botanical Archive',
    sampleBody: 'Calligraphic serif poise supported by open, high-legibility UI and course copy.',
  },

  // Creative & Tech (4)
  {
    id: 'unbounded-manrope',
    label: 'Unbounded + Manrope',
    displayFont: 'Unbounded',
    bodyFont: 'Manrope',
    category: 'tech',
    mood: 'Wide architectural · Crisp product',
    bestFor: 'AI studios, spatial design & developer tools',
    sampleHeadline: 'Next-gen spatial interfaces',
    sampleBody: 'Wide geometric display stature balanced by clean, compact product documentation copy.',
  },
  {
    id: 'epilogue-public',
    label: 'Epilogue + Public Sans',
    displayFont: 'Epilogue',
    bodyFont: 'Public Sans',
    category: 'tech',
    mood: 'Sharp contemporary · Neutral docs',
    bestFor: 'SaaS documentation, agencies & platforms',
    sampleHeadline: 'Reliable infrastructure, clear UI',
    sampleBody: 'Confident variable-sans headings paired with rock-solid public-grade body legibility.',
  },
  {
    id: 'caslon-ibmplex',
    label: 'Libre Caslon Display + IBM Plex Sans',
    displayFont: 'Libre Caslon Display',
    bodyFont: 'IBM Plex Sans',
    category: 'tech',
    mood: 'Heritage serif · Engineered sans',
    bestFor: 'Research labs, think tanks & financial advisories',
    sampleHeadline: 'Empirical Research & Strategy',
    sampleBody: 'Editorial gravitas paired with IBM Plex’s engineered clarity for data-rich pages.',
  },
  {
    id: 'bitter-atkinson',
    label: 'Bitter + Atkinson Hyperlegible',
    displayFont: 'Bitter',
    bodyFont: 'Atkinson Hyperlegible',
    category: 'tech',
    mood: 'Sturdy slab · Accessibility-first',
    bestFor: 'LearnDash academies, education & healthcare',
    sampleHeadline: 'Accessible learning for every reader',
    sampleBody: 'Characterful slab-serif headings paired with Braille Institute’s hyper-legible body face.',
  },
];

export function getFontSpec(family: string): FontFamilySpec | undefined {
  return FONT_SPEC_MAP.get(family);
}

export function getFontGenericCategory(family: string): 'serif' | 'sans-serif' {
  return FONT_SPEC_MAP.get(family)?.generic ?? 'sans-serif';
}

export function getFontFallbackStack(family: string): string {
  const generic = getFontGenericCategory(family);
  if (generic === 'serif') {
    return `'${family}', Georgia, 'Times New Roman', serif`;
  }
  return `'${family}', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`;
}

/**
 * Builds a valid Google Fonts CSS2 URL using each family's exact supported weight axes
 * so 400-only or 400/700 families never trigger HTTP 400 errors.
 */
export function buildGoogleFontsCssUrl(families: readonly string[]): string {
  const unique = Array.from(new Set(families.map((f) => f.trim()).filter(Boolean)));
  const params = unique.map((family) => {
    const encoded = encodeURIComponent(family).replace(/%20/g, '+');
    const spec = FONT_SPEC_MAP.get(family);
    const weights = spec ? spec.googleWeights : 'wght@400;500;600;700';
    return weights ? `family=${encoded}:${weights}` : `family=${encoded}`;
  });
  return `https://fonts.googleapis.com/css2?${params.join('&')}&display=swap`;
}

export function findMatchingPairing(
  displayFont: string,
  bodyFont: string,
): TypographyPairing | null {
  return (
    TYPOGRAPHY_PAIRINGS.find(
      (p) => p.displayFont === displayFont && p.bodyFont === bodyFont,
    ) ?? null
  );
}

export function filterTypographyPairings(
  category: TypographyCategory | 'all',
  query: string,
): TypographyPairing[] {
  const normalized = query.trim().toLowerCase();
  return TYPOGRAPHY_PAIRINGS.filter((pair) => {
    if (category !== 'all' && pair.category !== category) {
      return false;
    }
    if (!normalized) return true;
    const haystack = `${pair.label} ${pair.displayFont} ${pair.bodyFont} ${pair.category} ${pair.mood} ${pair.bestFor}`.toLowerCase();
    return haystack.includes(normalized);
  });
}

const loadedFontFamilies = new Set<string>([
  'Bricolage Grotesque',
  'Plus Jakarta Sans',
  'JetBrains Mono',
]);

/**
 * Lazily injects Google Fonts <link> stylesheets into document.head for any families
 * not yet loaded so live specimen cards render in their authentic typefaces.
 */
export function ensureGoogleFontsLoaded(families: readonly string[]): void {
  if (typeof document === 'undefined') return;
  const missing = Array.from(
    new Set(families.map((f) => f.trim()).filter((f) => f && !loadedFontFamilies.has(f))),
  );
  if (missing.length === 0) return;

  // Chunk into batches of 8 families to keep URL lengths compact and fast
  const batchSize = 8;
  for (let i = 0; i < missing.length; i += batchSize) {
    const batch = missing.slice(i, i + batchSize);
    for (const family of batch) {
      loadedFontFamilies.add(family);
    }
    const href = buildGoogleFontsCssUrl(batch);
    const existing = document.head.querySelector(`link[data-pf-font-batch="${href}"]`);
    if (existing) continue;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.dataset.pfFontBatch = href;
    document.head.appendChild(link);
  }
}
