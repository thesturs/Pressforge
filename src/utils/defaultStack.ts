import type { StudioDefaultStack, WordPressThemeBlueprint } from '../types/theme';
import {
  DEFAULT_KADENCE_CONFIG,
  resolveHeaderHeightConfig,
  resolveKadenceConfig,
  resolvePluginInstallerConfig,
  resolveRecentPostsConfig,
  resolveThemeUpdaterConfig,
  sanitizeStudioDefaultStack,
} from './sanitizers';
import { resolveEffectiveMegaMenu } from './megaMenu';
import { DEFAULT_THEME_BLUEPRINT } from './themePresets';

export const DEFAULT_STACK_STORAGE_KEY = 'pressforge_studio_default_stack_v1';

export function extractDefaultStackFromBlueprint(
  bp: WordPressThemeBlueprint,
  label = 'My Default Stack',
): StudioDefaultStack {
  const headerCfg = resolveHeaderHeightConfig(bp.chrome);
  const installer = resolvePluginInstallerConfig(bp.plugins);
  const recentPostsConfig = resolveRecentPostsConfig(bp.recentPostsConfig);
  const kadence = resolveKadenceConfig(bp.ecosystem);

  return sanitizeStudioDefaultStack(
    {
      id: 'defaultStack',
      label,
      updatedAt: new Date().toISOString(),
      pluginsInstaller: {
        enabled: installer.enabled,
        plugins: installer.plugins.map((entry) => ({
          ...entry,
          // Local ZIP binary uploads cannot be serialized into localStorage/Firestore; preserve metadata as URL/manual
          sourceType: entry.sourceType === 'bundled' ? 'url' : entry.sourceType,
          bundledFileName: undefined,
        })),
        themeUpdater: resolveThemeUpdaterConfig(bp.themeUpdater),
      },
      slideStudioPro: { ...bp.plugins.slideStudioPro },
      formaForge: { ...bp.plugins.formaForge },
      recentPostsConfig: { ...recentPostsConfig },
      chromeDefaults: {
        headerLayout: bp.chrome.headerLayout,
        headerBehavior: bp.chrome.headerBehavior,
        logoDisplayMode: bp.chrome.logoDisplayMode ?? 'logo-or-placeholder',
        showSiteTagline: Boolean(bp.chrome.showSiteTagline),
        headerHeightDesktopPx: headerCfg.desktopHeightPx,
        headerHeightMobilePx: headerCfg.mobileHeightPx,
        headerScrollBehavior: headerCfg.scrollBehavior,
        headerShrinkHeightPx: headerCfg.shrinkHeightPx,
        headerHideOnScroll: { ...headerCfg.hideOnScroll },
        footerColumns: bp.chrome.footerColumns,
        showAnnouncementBar: bp.chrome.showAnnouncementBar,
        showHeaderSearch: bp.chrome.showHeaderSearch,
        showHeaderCart: bp.chrome.showHeaderCart,
        showFooterNewsletter: bp.chrome.showFooterNewsletter,
        megaMenuEnabled: resolveEffectiveMegaMenu(bp).enabled,
        megaMenuTriggerMode: resolveEffectiveMegaMenu(bp).triggerMode,
      },
      kadence: {
        ...DEFAULT_KADENCE_CONFIG,
        ...kadence,
        headerRows: { ...kadence.headerRows },
        footerRows: { ...kadence.footerRows },
      },
      woocommerce: { ...bp.ecosystem.woocommerce },
      learnDash: { ...bp.ecosystem.learnDash },
      themeSystems: { ...bp.ecosystem.themeSystems },
    },
    DEFAULT_THEME_BLUEPRINT,
  );
}

/**
 * Applies a saved StudioDefaultStack to a theme blueprint while preserving
 * the theme's brand name, slug, colors, typography, hero/section copy, and navigation items.
 */
export function applyDefaultStackToBlueprint(
  bp: WordPressThemeBlueprint,
  stack: StudioDefaultStack,
): WordPressThemeBlueprint {
  const clean = sanitizeStudioDefaultStack(stack, bp);

  return {
    ...bp,
    chrome: {
      ...bp.chrome,
      headerLayout: clean.chromeDefaults.headerLayout,
      headerBehavior: clean.chromeDefaults.headerBehavior,
      logoDisplayMode: clean.chromeDefaults.logoDisplayMode,
      showSiteTagline: clean.chromeDefaults.showSiteTagline,
      headerHeightDesktopPx: clean.chromeDefaults.headerHeightDesktopPx,
      headerHeightMobilePx: clean.chromeDefaults.headerHeightMobilePx,
      headerScrollBehavior: clean.chromeDefaults.headerScrollBehavior,
      headerShrinkHeightPx: clean.chromeDefaults.headerShrinkHeightPx,
      headerHideOnScroll: { ...clean.chromeDefaults.headerHideOnScroll },
      footerColumns: clean.chromeDefaults.footerColumns,
      showAnnouncementBar: clean.chromeDefaults.showAnnouncementBar,
      showHeaderSearch: clean.chromeDefaults.showHeaderSearch,
      showHeaderCart: clean.chromeDefaults.showHeaderCart,
      showFooterNewsletter: clean.chromeDefaults.showFooterNewsletter,
    },
    megaMenu: {
      ...resolveEffectiveMegaMenu(bp),
      enabled: clean.chromeDefaults.megaMenuEnabled ?? true,
      triggerMode: clean.chromeDefaults.megaMenuTriggerMode ?? 'hover-click',
    },
    recentPostsConfig: { ...clean.recentPostsConfig },
    plugins: {
      ...bp.plugins,
      slideStudioPro: { ...clean.slideStudioPro },
      formaForge: { ...clean.formaForge },
      installer: {
        enabled: clean.pluginsInstaller.enabled,
        plugins: clean.pluginsInstaller.plugins.map((entry) => ({ ...entry })),
      },
    },
    themeUpdater: clean.pluginsInstaller.themeUpdater
      ? { ...clean.pluginsInstaller.themeUpdater }
      : resolveThemeUpdaterConfig(bp.themeUpdater),
    ecosystem: {
      ...bp.ecosystem,
      kadence: {
        ...clean.kadence,
        headerRows: { ...clean.kadence.headerRows },
        footerRows: { ...clean.kadence.footerRows },
      },
      woocommerce: { ...clean.woocommerce },
      learnDash: { ...clean.learnDash },
      themeSystems: { ...clean.themeSystems },
    },
    updatedAt: new Date().toISOString(),
  };
}

export function loadLocalDefaultStack(): StudioDefaultStack | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(DEFAULT_STACK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StudioDefaultStack>;
    if (!parsed || typeof parsed !== 'object') return null;
    return sanitizeStudioDefaultStack(parsed, DEFAULT_THEME_BLUEPRINT);
  } catch {
    return null;
  }
}

export function saveLocalDefaultStack(stack: StudioDefaultStack): StudioDefaultStack {
  const clean = sanitizeStudioDefaultStack(stack, DEFAULT_THEME_BLUEPRINT);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(DEFAULT_STACK_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // Ignore storage quota / private mode failures
  }
  return clean;
}

export function clearLocalDefaultStack(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(DEFAULT_STACK_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}
