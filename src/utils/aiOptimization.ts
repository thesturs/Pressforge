import type {
  EcosystemCompatConfig,
  GenerationMode,
  PluginCompatConfig,
  WordPressThemeBlueprint,
} from '../types/theme';
import { deriveDarkPaletteFromLight } from './contrast';
import { normalizeBlueprint, sanitizeColors } from './sanitizers';
import { BODY_FONT_OPTIONS, DISPLAY_FONT_OPTIONS } from './typographyPairings';

export const FAST_MODEL_NAME = 'gemini-3.5-flash-lite';
export const QUALITY_MODEL_NAME = 'gemini-helium';

export function sanitizeGenerationMode(
  value: unknown,
  fallback: GenerationMode = 'fast',
): GenerationMode {
  return value === 'quality' || value === 'fast' ? value : fallback;
}

export function getModelConfigForMode(mode: GenerationMode): {
  model: string;
  thinkingLevel: 'minimal' | 'medium';
} {
  if (mode === 'quality') {
    return { model: QUALITY_MODEL_NAME, thinkingLevel: 'medium' };
  }
  return { model: FAST_MODEL_NAME, thinkingLevel: 'minimal' };
}

const DISPLAY_FONTS = DISPLAY_FONT_OPTIONS.map((f) => f.family);

const BODY_FONTS = BODY_FONT_OPTIONS.map((f) => f.family);

const LAYOUT_STYLES = [
  'full-width-hero-slider',
  'editorial-grid',
  'asymmetric-split',
  'minimal-studio',
  'magazine-hub',
];

/**
 * Dynamically builds the JSON response schema containing only sections enabled
 * for the current theme so disabled plugins/WooCommerce/LearnDash consume zero output tokens.
 */
export function buildDynamicThemeSchema(
  plugins: PluginCompatConfig,
  ecosystem: EcosystemCompatConfig,
): Record<string, unknown> {
  const properties: Record<string, unknown> = {
    themeName: { type: 'string' },
    description: { type: 'string' },
    layoutStyle: { type: 'string', enum: LAYOUT_STYLES },
    tags: { type: 'array', items: { type: 'string' } },
    navItems: { type: 'array', items: { type: 'string' } },
    colors: {
      type: 'object',
      properties: {
        background: { type: 'string' },
        surface: { type: 'string' },
        ink: { type: 'string' },
        muted: { type: 'string' },
        primary: { type: 'string' },
        accent: { type: 'string' },
        border: { type: 'string' },
      },
      required: ['background', 'surface', 'ink', 'muted', 'primary', 'accent', 'border'],
    },
    typography: {
      type: 'object',
      properties: {
        displayFont: { type: 'string', enum: DISPLAY_FONTS },
        bodyFont: { type: 'string', enum: BODY_FONTS },
        baseSizePx: { type: 'integer' },
        headingWeight: { type: 'integer' },
        radiusPx: { type: 'integer' },
        containerMaxPx: { type: 'integer' },
      },
      required: [
        'displayFont',
        'bodyFont',
        'baseSizePx',
        'headingWeight',
        'radiusPx',
        'containerMaxPx',
      ],
    },
    hero: {
      type: 'object',
      properties: {
        eyebrow: { type: 'string' },
        headline: { type: 'string' },
        subheadline: { type: 'string' },
        primaryCta: { type: 'string' },
        secondaryCta: { type: 'string' },
      },
      required: ['eyebrow', 'headline', 'subheadline', 'primaryCta', 'secondaryCta'],
    },
    features: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          metric: { type: 'string' },
        },
        required: ['title', 'description', 'metric'],
      },
    },
    footerTagline: { type: 'string' },
    customCss: { type: 'string' },
  };

  const required: string[] = [
    'themeName',
    'description',
    'layoutStyle',
    'navItems',
    'colors',
    'typography',
    'hero',
    'features',
    'footerTagline',
    'customCss',
  ];

  properties.recentPostsHeading = { type: 'string' };
  properties.recentPostsSubheading = { type: 'string' };
  properties.recentPostsItems = {
    type: 'array',
    items: {
      type: 'object',
      properties: {
        category: { type: 'string' },
        title: { type: 'string' },
        excerpt: { type: 'string' },
        meta: { type: 'string' },
      },
      required: ['category', 'title', 'excerpt', 'meta'],
    },
  };
  required.push('recentPostsHeading', 'recentPostsSubheading', 'recentPostsItems');

  if (plugins.formaForge.enabled) {
    properties.formaForgeSection = {
      type: 'object',
      properties: {
        heading: { type: 'string' },
        subheading: { type: 'string' },
        submitLabel: { type: 'string' },
        consentNote: { type: 'string' },
        fields: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string' },
              name: { type: 'string' },
              type: { type: 'string', enum: ['text', 'email', 'select', 'textarea'] },
              placeholder: { type: 'string' },
              required: { type: 'boolean' },
              options: { type: 'array', items: { type: 'string' } },
            },
            required: ['label', 'name', 'type', 'placeholder', 'required'],
          },
        },
      },
      required: ['heading', 'subheading', 'submitLabel', 'consentNote', 'fields'],
    };
    required.push('formaForgeSection');
  }

  if (ecosystem.woocommerce.enabled) {
    properties.shopHeading = { type: 'string' };
    properties.shopSubheading = { type: 'string' };
    properties.shopProducts = {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          category: { type: 'string' },
          price: { type: 'string' },
          salePrice: { type: 'string' },
          summary: { type: 'string' },
        },
        required: ['name', 'category', 'price', 'summary'],
      },
    };
    required.push('shopHeading', 'shopSubheading', 'shopProducts');
  }

  if (ecosystem.learnDash.enabled) {
    properties.courseHeading = { type: 'string' };
    properties.courseSubheading = { type: 'string' };
    properties.courseItems = {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          level: { type: 'string' },
          lessons: { type: 'integer' },
          duration: { type: 'string' },
          progressPercent: { type: 'integer' },
          summary: { type: 'string' },
        },
        required: ['title', 'level', 'lessons', 'duration', 'progressPercent', 'summary'],
      },
    };
    required.push('courseHeading', 'courseSubheading', 'courseItems');
  }

  return {
    type: 'object',
    properties,
    required,
  };
}

/**
 * Sparse patch schema for /api/themes/refine so Gemini only emits properties
 * that actually change in response to the user's refinement request.
 */
export function buildRefinePatchSchema(): Record<string, unknown> {
  return {
    type: 'object',
    properties: {
      themeName: { type: 'string' },
      description: { type: 'string' },
      layoutStyle: { type: 'string', enum: LAYOUT_STYLES },
      navItems: { type: 'array', items: { type: 'string' } },
      colors: {
        type: 'object',
        properties: {
          background: { type: 'string' },
          surface: { type: 'string' },
          ink: { type: 'string' },
          muted: { type: 'string' },
          primary: { type: 'string' },
          accent: { type: 'string' },
          border: { type: 'string' },
        },
      },
      typography: {
        type: 'object',
        properties: {
          displayFont: { type: 'string', enum: DISPLAY_FONTS },
          bodyFont: { type: 'string', enum: BODY_FONTS },
          baseSizePx: { type: 'integer' },
          headingWeight: { type: 'integer' },
          radiusPx: { type: 'integer' },
          containerMaxPx: { type: 'integer' },
        },
      },
      hero: {
        type: 'object',
        properties: {
          eyebrow: { type: 'string' },
          headline: { type: 'string' },
          subheadline: { type: 'string' },
          primaryCta: { type: 'string' },
          secondaryCta: { type: 'string' },
        },
      },
      recentPostsHeading: { type: 'string' },
      recentPostsSubheading: { type: 'string' },
      shopHeading: { type: 'string' },
      shopSubheading: { type: 'string' },
      courseHeading: { type: 'string' },
      courseSubheading: { type: 'string' },
      footerTagline: { type: 'string' },
      customCss: { type: 'string' },
    },
  };
}

/**
 * Compact minified state summary sent to /api/themes/refine to avoid re-sending
 * verbose untouched cards, products, form fields, and course arrays.
 */
export function buildCompactRefineContext(bp: WordPressThemeBlueprint): string {
  return JSON.stringify({
    themeName: bp.themeName,
    layoutStyle: bp.layoutStyle,
    colors: bp.colors,
    typography: bp.typography,
    hero: {
      eyebrow: bp.hero.eyebrow,
      headline: bp.hero.headline,
      primaryCta: bp.hero.primaryCta,
    },
    headings: {
      recentPosts: bp.recentPostsHeading,
      shop: bp.shopHeading,
      course: bp.courseHeading,
    },
    footerTagline: bp.footerTagline,
    customCss: bp.customCss,
  });
}

export interface BlueprintPatch {
  themeName?: string;
  description?: string;
  layoutStyle?: WordPressThemeBlueprint['layoutStyle'];
  navItems?: string[];
  colors?: Partial<WordPressThemeBlueprint['colors']>;
  typography?: Partial<WordPressThemeBlueprint['typography']>;
  hero?: Partial<WordPressThemeBlueprint['hero']>;
  recentPostsHeading?: string;
  recentPostsSubheading?: string;
  shopHeading?: string;
  shopSubheading?: string;
  courseHeading?: string;
  courseSubheading?: string;
  footerTagline?: string;
  customCss?: string;
}

/**
 * Safely deep-merges a sparse refinement patch onto the active blueprint while
 * keeping untouched arrays (features, Recent Posts items, FormaForge fields, shopProducts, courseItems) intact.
 */
export function mergeBlueprintPatch(
  base: WordPressThemeBlueprint,
  patch: BlueprintPatch | null | undefined,
): WordPressThemeBlueprint {
  if (!patch || typeof patch !== 'object') {
    return base;
  }

  const mergedCandidate: Partial<WordPressThemeBlueprint> = {
    ...(typeof patch.themeName === 'string' && patch.themeName.trim()
      ? { themeName: patch.themeName }
      : {}),
    ...(typeof patch.description === 'string' && patch.description.trim()
      ? { description: patch.description }
      : {}),
    ...(patch.layoutStyle ? { layoutStyle: patch.layoutStyle } : {}),
    ...(Array.isArray(patch.navItems) && patch.navItems.length > 0
      ? { navItems: patch.navItems }
      : {}),
    ...(patch.colors && typeof patch.colors === 'object'
      ? { colors: { ...base.colors, ...patch.colors } }
      : {}),
    ...(patch.typography && typeof patch.typography === 'object'
      ? { typography: { ...base.typography, ...patch.typography } }
      : {}),
    ...(patch.hero && typeof patch.hero === 'object'
      ? { hero: { ...base.hero, ...patch.hero } }
      : {}),
    ...(typeof patch.recentPostsHeading === 'string' && patch.recentPostsHeading.trim()
      ? { recentPostsHeading: patch.recentPostsHeading }
      : {}),
    ...(typeof patch.recentPostsSubheading === 'string' && patch.recentPostsSubheading.trim()
      ? { recentPostsSubheading: patch.recentPostsSubheading }
      : {}),
    ...(typeof patch.shopHeading === 'string' && patch.shopHeading.trim()
      ? { shopHeading: patch.shopHeading }
      : {}),
    ...(typeof patch.shopSubheading === 'string' && patch.shopSubheading.trim()
      ? { shopSubheading: patch.shopSubheading }
      : {}),
    ...(typeof patch.courseHeading === 'string' && patch.courseHeading.trim()
      ? { courseHeading: patch.courseHeading }
      : {}),
    ...(typeof patch.courseSubheading === 'string' && patch.courseSubheading.trim()
      ? { courseSubheading: patch.courseSubheading }
      : {}),
    ...(typeof patch.footerTagline === 'string' && patch.footerTagline.trim()
      ? { footerTagline: patch.footerTagline }
      : {}),
    ...(typeof patch.customCss === 'string' ? { customCss: patch.customCss } : {}),
  };

  const nextColors =
    patch.colors && typeof patch.colors === 'object'
      ? sanitizeColors({ ...base.colors, ...patch.colors }, base.colors)
      : base.colors;

  const nextDarkMode =
    patch.colors && typeof patch.colors === 'object'
      ? {
          strategy: base.darkMode.strategy,
          colors: deriveDarkPaletteFromLight(nextColors),
        }
      : base.darkMode;

  return normalizeBlueprint(
    {
      ...mergedCandidate,
      id: base.id,
      version: base.version,
      author: base.author,
      chrome: base.chrome,
      darkMode: nextDarkMode,
      plugins: base.plugins,
      ecosystem: base.ecosystem,
    },
    base,
  );
}

/**
 * Bounded in-memory LRU cache with TTL expiry for deduplicating identical AI requests.
 */
export function createBoundedLruCache<T>(maxEntries = 20, ttlMs = 15 * 60 * 1000) {
  const store = new Map<string, { value: T; expiresAt: number }>();

  return {
    get(key: string, now = Date.now()): T | undefined {
      const entry = store.get(key);
      if (!entry) return undefined;
      if (now > entry.expiresAt) {
        store.delete(key);
        return undefined;
      }
      // Refresh recency order
      store.delete(key);
      store.set(key, entry);
      return entry.value;
    },
    set(key: string, value: T, now = Date.now()): void {
      if (store.has(key)) {
        store.delete(key);
      } else if (store.size >= maxEntries) {
        const oldestKey = store.keys().next().value;
        if (oldestKey !== undefined) {
          store.delete(oldestKey);
        }
      }
      store.set(key, { value, expiresAt: now + ttlMs });
    },
    size(): number {
      return store.size;
    },
    clear(): void {
      store.clear();
    },
  };
}
