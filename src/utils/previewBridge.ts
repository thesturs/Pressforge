import type {
  BundledLogoAsset,
  PreviewColorMode,
  PreviewPage,
  ThemeColors,
  WordPressThemeBlueprint,
} from '../types/theme';
import {
  deriveBrandMonogram,
  resolveBrandLogoConfig,
  resolveHeaderHeightConfig,
  resolveRecentPostsConfig,
  sanitizeCustomCss,
  sanitizeHeaderCommentText,
} from './sanitizers';
import { buildGoogleFontsCssUrl, getFontFallbackStack } from './typographyPairings';
import { resolveEffectiveMegaMenu } from './megaMenu';

export interface PreviewStylePatchPayload {
  colors: ThemeColors;
  colorMode: PreviewColorMode;
  displayFont: string;
  bodyFont: string;
  displayFontStack: string;
  bodyFontStack: string;
  googleFontsHref: string;
  baseSizePx: number;
  headingWeight: number;
  radiusPx: number;
  containerMaxPx: number;
  headerHeightDesktopPx: number;
  headerHeightMobilePx: number;
  headerShrinkHeightPx: number;
  headerMobileShrinkHeightPx: number;
  customCss: string;
}

export type HostToPreviewMessage =
  | {
      channel: 'pressforge-preview';
      token: string;
      type: 'PATCH_STYLE_TOKENS';
      payload: PreviewStylePatchPayload;
    }
  | {
      channel: 'pressforge-preview';
      token: string;
      type: 'PATCH_TEXT_NODES';
      payload: Record<string, string>;
    }
  | {
      channel: 'pressforge-preview';
      token: string;
      type: 'SET_MODE';
      payload: {
        directEdit: boolean;
        showPluginRegions: boolean;
        forceScrolledPreview?: boolean;
        pinnedMegaMenuId?: string | null;
      };
    }
  | {
      channel: 'pressforge-preview';
      token: string;
      type: 'RESTORE_SCROLL';
      payload: { scrollY: number };
    };

export type PreviewToHostMessage =
  | {
      channel: 'pressforge-preview';
      token: string;
      type: 'PREVIEW_READY';
    }
  | {
      channel: 'pressforge-preview';
      token: string;
      type: 'SCROLL_CHANGED';
      payload: { scrollY: number };
    }
  | {
      channel: 'pressforge-preview';
      token: string;
      type: 'FIELD_EDITED';
      payload: { field: string; value: string };
    }
  | {
      channel: 'pressforge-preview';
      token: string;
      type: 'TOGGLE_COLOR_MODE';
    }
  | {
      channel: 'pressforge-preview';
      token: string;
      type: 'NAVIGATE_PAGE';
      payload: { page: PreviewPage };
    };

export function createBridgeChannelToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `pf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

const STATIC_EDITABLE_FIELDS = new Set<string>([
  'themeName',
  'chrome.announcementText',
  'hero.eyebrow',
  'hero.headline',
  'hero.subheadline',
  'hero.primaryCta',
  'hero.secondaryCta',
  'recentPostsHeading',
  'recentPostsSubheading',
  'formaForgeSection.heading',
  'formaForgeSection.subheading',
  'formaForgeSection.submitLabel',
  'formaForgeSection.consentNote',
  'shopHeading',
  'shopSubheading',
  'courseHeading',
  'courseSubheading',
  'footerTagline',
]);

const INDEXED_FIELD_PATTERN =
  /^(features\.[0-2]\.(metric|title|description)|recentPostsItems\.[0-5]\.(category|title|excerpt)|shopProducts\.[0-5]\.(category|name|summary|price)|courseItems\.[0-5]\.(level|title|summary))$/;

export function isAllowedEditableField(fieldKey: string): boolean {
  return STATIC_EDITABLE_FIELDS.has(fieldKey) || INDEXED_FIELD_PATTERN.test(fieldKey);
}

function sanitizeInlinePlainText(raw: string, maxLen: number): string {
  return raw
    .replace(/<[^>]*>/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function applyInlineFieldEdit(
  bp: WordPressThemeBlueprint,
  fieldKey: string,
  rawValue: string,
): WordPressThemeBlueprint {
  if (!isAllowedEditableField(fieldKey)) return bp;

  switch (fieldKey) {
    case 'themeName': {
      const next = sanitizeHeaderCommentText(sanitizeInlinePlainText(rawValue, 64), bp.themeName);
      return next ? { ...bp, themeName: next } : bp;
    }
    case 'chrome.announcementText': {
      const next = sanitizeHeaderCommentText(
        sanitizeInlinePlainText(rawValue, 140),
        bp.chrome.announcementText,
      );
      return next ? { ...bp, chrome: { ...bp.chrome, announcementText: next } } : bp;
    }
    case 'hero.eyebrow': {
      const next = sanitizeInlinePlainText(rawValue, 48);
      return next ? { ...bp, hero: { ...bp.hero, eyebrow: next } } : bp;
    }
    case 'hero.headline': {
      const next = sanitizeInlinePlainText(rawValue, 110);
      return next ? { ...bp, hero: { ...bp.hero, headline: next } } : bp;
    }
    case 'hero.subheadline': {
      const next = sanitizeInlinePlainText(rawValue, 240);
      return next ? { ...bp, hero: { ...bp.hero, subheadline: next } } : bp;
    }
    case 'hero.primaryCta': {
      const next = sanitizeInlinePlainText(rawValue, 32);
      return next ? { ...bp, hero: { ...bp.hero, primaryCta: next } } : bp;
    }
    case 'hero.secondaryCta': {
      const next = sanitizeInlinePlainText(rawValue, 32);
      return next ? { ...bp, hero: { ...bp.hero, secondaryCta: next } } : bp;
    }
    case 'recentPostsHeading': {
      const next = sanitizeInlinePlainText(rawValue, 80);
      return next ? { ...bp, recentPostsHeading: next } : bp;
    }
    case 'recentPostsSubheading': {
      const next = sanitizeInlinePlainText(rawValue, 200);
      return next ? { ...bp, recentPostsSubheading: next } : bp;
    }
    case 'formaForgeSection.heading': {
      const next = sanitizeInlinePlainText(rawValue, 80);
      return next ? { ...bp, formaForgeSection: { ...bp.formaForgeSection, heading: next } } : bp;
    }
    case 'formaForgeSection.subheading': {
      const next = sanitizeInlinePlainText(rawValue, 220);
      return next
        ? { ...bp, formaForgeSection: { ...bp.formaForgeSection, subheading: next } }
        : bp;
    }
    case 'formaForgeSection.submitLabel': {
      const next = sanitizeInlinePlainText(rawValue, 36);
      return next
        ? { ...bp, formaForgeSection: { ...bp.formaForgeSection, submitLabel: next } }
        : bp;
    }
    case 'formaForgeSection.consentNote': {
      const next = sanitizeInlinePlainText(rawValue, 140);
      return next
        ? { ...bp, formaForgeSection: { ...bp.formaForgeSection, consentNote: next } }
        : bp;
    }
    case 'shopHeading': {
      const next = sanitizeInlinePlainText(rawValue, 80);
      return next ? { ...bp, shopHeading: next } : bp;
    }
    case 'shopSubheading': {
      const next = sanitizeInlinePlainText(rawValue, 200);
      return next ? { ...bp, shopSubheading: next } : bp;
    }
    case 'courseHeading': {
      const next = sanitizeInlinePlainText(rawValue, 80);
      return next ? { ...bp, courseHeading: next } : bp;
    }
    case 'courseSubheading': {
      const next = sanitizeInlinePlainText(rawValue, 200);
      return next ? { ...bp, courseSubheading: next } : bp;
    }
    case 'footerTagline': {
      const next = sanitizeInlinePlainText(rawValue, 140);
      return next ? { ...bp, footerTagline: next } : bp;
    }
    default:
      break;
  }

  const parts = fieldKey.split('.');
  if (parts.length !== 3) return bp;
  const [collection, idxStr, prop] = parts;
  const idx = Number(idxStr);
  if (!Number.isInteger(idx) || idx < 0) return bp;

  if (collection === 'features' && idx < bp.features.length) {
    const maxLen = prop === 'metric' ? 32 : prop === 'title' ? 60 : 180;
    const next = sanitizeInlinePlainText(rawValue, maxLen);
    if (!next) return bp;
    const features = bp.features.map((item, i) =>
      i === idx ? { ...item, [prop]: next } : item,
    );
    return { ...bp, features };
  }

  if (collection === 'recentPostsItems' && idx < bp.recentPostsItems.length) {
    const maxLen = prop === 'category' ? 30 : prop === 'title' ? 90 : 180;
    const next = sanitizeInlinePlainText(rawValue, maxLen);
    if (!next) return bp;
    const recentPostsItems = bp.recentPostsItems.map((item, i) =>
      i === idx ? { ...item, [prop]: next } : item,
    );
    return { ...bp, recentPostsItems };
  }

  if (collection === 'shopProducts' && idx < bp.shopProducts.length) {
    const maxLen = prop === 'price' ? 20 : prop === 'category' ? 36 : prop === 'name' ? 80 : 160;
    const next = sanitizeInlinePlainText(rawValue, maxLen);
    if (!next) return bp;
    const shopProducts = bp.shopProducts.map((item, i) =>
      i === idx ? { ...item, [prop]: next } : item,
    );
    return { ...bp, shopProducts };
  }

  if (collection === 'courseItems' && idx < bp.courseItems.length) {
    const maxLen = prop === 'level' ? 28 : prop === 'title' ? 90 : 180;
    const next = sanitizeInlinePlainText(rawValue, maxLen);
    if (!next) return bp;
    const courseItems = bp.courseItems.map((item, i) =>
      i === idx ? { ...item, [prop]: next } : item,
    );
    return { ...bp, courseItems };
  }

  return bp;
}

export function buildPreviewTextMap(bp: WordPressThemeBlueprint): Record<string, string> {
  const map: Record<string, string> = {
    themeName: bp.themeName,
    __brandMonogram: deriveBrandMonogram(bp.themeName),
    'chrome.announcementText': bp.chrome.announcementText,
    'hero.eyebrow': bp.hero.eyebrow,
    'hero.headline': bp.hero.headline,
    'hero.subheadline': bp.hero.subheadline,
    'hero.primaryCta': bp.hero.primaryCta,
    'hero.secondaryCta': bp.hero.secondaryCta,
    recentPostsHeading: bp.recentPostsHeading,
    recentPostsSubheading: bp.recentPostsSubheading,
    'formaForgeSection.heading': bp.formaForgeSection.heading,
    'formaForgeSection.subheading': bp.formaForgeSection.subheading,
    'formaForgeSection.submitLabel': bp.formaForgeSection.submitLabel,
    'formaForgeSection.consentNote': bp.formaForgeSection.consentNote,
    shopHeading: bp.shopHeading,
    shopSubheading: bp.shopSubheading,
    courseHeading: bp.courseHeading,
    courseSubheading: bp.courseSubheading,
    footerTagline: bp.footerTagline,
  };

  bp.features.forEach((f, idx) => {
    map[`features.${idx}.metric`] = f.metric;
    map[`features.${idx}.title`] = f.title;
    map[`features.${idx}.description`] = f.description;
  });

  bp.recentPostsItems.forEach((item, idx) => {
    map[`recentPostsItems.${idx}.category`] = item.category;
    map[`recentPostsItems.${idx}.title`] = item.title;
    map[`recentPostsItems.${idx}.excerpt`] = item.excerpt;
  });

  bp.shopProducts.forEach((prod, idx) => {
    map[`shopProducts.${idx}.category`] = prod.category;
    map[`shopProducts.${idx}.name`] = prod.name;
    map[`shopProducts.${idx}.summary`] = prod.summary;
    map[`shopProducts.${idx}.price`] = prod.price;
  });

  bp.courseItems.forEach((course, idx) => {
    map[`courseItems.${idx}.level`] = course.level;
    map[`courseItems.${idx}.title`] = course.title;
    map[`courseItems.${idx}.summary`] = course.summary;
  });

  return map;
}

export function buildPreviewStylePatch(
  bp: WordPressThemeBlueprint,
  colorMode: PreviewColorMode,
): PreviewStylePatchPayload {
  const effectiveMode: PreviewColorMode =
    bp.darkMode.strategy === 'off' ? 'light' : colorMode;
  const activeColors = effectiveMode === 'dark' ? bp.darkMode.colors : bp.colors;
  const headerCfg = resolveHeaderHeightConfig(bp.chrome);

  return {
    colors: activeColors,
    colorMode: effectiveMode,
    displayFont: bp.typography.displayFont,
    bodyFont: bp.typography.bodyFont,
    displayFontStack: getFontFallbackStack(bp.typography.displayFont),
    bodyFontStack: getFontFallbackStack(bp.typography.bodyFont),
    googleFontsHref: buildGoogleFontsCssUrl([bp.typography.displayFont, bp.typography.bodyFont]),
    baseSizePx: bp.typography.baseSizePx,
    headingWeight: bp.typography.headingWeight,
    radiusPx: bp.typography.radiusPx,
    containerMaxPx: bp.typography.containerMaxPx,
    headerHeightDesktopPx: headerCfg.desktopHeightPx,
    headerHeightMobilePx: headerCfg.mobileHeightPx,
    headerShrinkHeightPx: headerCfg.shrinkHeightPx,
    headerMobileShrinkHeightPx: headerCfg.mobileShrinkHeightPx,
    customCss: sanitizeCustomCss(bp.customCss),
  };
}

/**
 * Computes a structural fingerprint for the preview iframe DOM skeleton.
 * Changes to colors, typography, custom CSS, text fields, dark/light mode,
 * plugin region outlines, or direct edit mode intentionally do NOT alter this key,
 * allowing them to hot-patch live via postMessage with zero iframe reload or flicker.
 */
export function buildPreviewStructuralKey(
  bp: WordPressThemeBlueprint,
  options: {
    page: PreviewPage;
    heroImageDataUrl?: string | null;
    logoAsset?: BundledLogoAsset | null;
  },
): string {
  const logoCfg = resolveBrandLogoConfig(bp.chrome);
  return JSON.stringify({
    page: options.page,
    layoutStyle: bp.layoutStyle,
    navItems: bp.navItems,
    chrome: {
      headerLayout: bp.chrome.headerLayout,
      headerBehavior: bp.chrome.headerBehavior,
      headerScrollBehavior: bp.chrome.headerScrollBehavior ?? 'none',
      headerHideOnScroll: bp.chrome.headerHideOnScroll ?? null,
      showAnnouncementBar: bp.chrome.showAnnouncementBar,
      showHeaderSearch: bp.chrome.showHeaderSearch,
      showHeaderCart: bp.chrome.showHeaderCart,
      logoDisplayMode: logoCfg.logoDisplayMode,
      showSiteTagline: logoCfg.showSiteTagline,
      footerColumns: bp.chrome.footerColumns,
      showFooterNewsletter: bp.chrome.showFooterNewsletter,
      headerWidgets: bp.chrome.headerWidgets ?? null,
      footerWidgets: bp.chrome.footerWidgets ?? null,
    },
    darkStrategyOff: bp.darkMode.strategy === 'off',
    megaMenu: resolveEffectiveMegaMenu(bp),
    plugins: bp.plugins,
    recentPostsConfig: resolveRecentPostsConfig(bp.recentPostsConfig),
    ecosystem: bp.ecosystem,
    counts: {
      features: bp.features.length,
      recentPosts: bp.recentPostsItems.length,
      formaFields: bp.formaForgeSection.fields.map((f) => `${f.name}:${f.type}:${f.required}`),
      shop: bp.shopProducts.map((p) => Boolean(p.salePrice)),
      courses: bp.courseItems.map((c) => `${c.lessons}:${c.progressPercent}`),
    },
    heroImage: options.heroImageDataUrl ?? null,
    logo: options.logoAsset
      ? `${options.logoAsset.relativePath}:${options.logoAsset.sizeBytes}:${options.logoAsset.maxHeightPx}`
      : null,
  });
}
