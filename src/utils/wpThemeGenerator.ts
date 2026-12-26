import {
  APP_VERSION,
  type BundledHeroImageAsset,
  type BundledLogoAsset,
  type BundledPluginZipAsset,
  type FooterWidgetItem,
  type GeneratedThemeFile,
  type HeaderWidgetItem,
  type HeaderWidgetZone,
  type WordPressThemeBlueprint,
} from '../types/theme';
import {
  resolveEffectiveFooterWidgets,
  resolveEffectiveHeaderWidgets,
  sanitizeWidgetUrl,
} from './chromeWidgets';
import {
  escapeHtml,
  escapePhpSingleQuoted,
  resolveBrandLogoConfig,
  resolveCustomFieldsConfig,
  resolveHeaderHeightConfig,
  resolveKadenceConfig,
  resolveRecentPostsConfig,
  resolveSeoConfig,
  sanitizeCssClassPrefix,
  sanitizeCustomCss,
  sanitizeHeaderCommentText,
  sanitizePhpPrefix,
  sanitizeShortcodeTag,
  sanitizeSlug,
  sanitizeVersion,
} from './sanitizers';
import { generateEcosystemFiles } from './wpEcosystemGenerator';
import { generateKadenceArchitectureFiles } from './wpKadenceGenerator';
import { buildPluginInstallerPhp, getActiveInstallerPlugins } from './pluginInstaller';
import { buildThemeSetupPhp } from './wpThemeSetupGenerator';
import {
  buildSampleThemeUpdateManifestJson,
  buildThemeUpdaterPhp,
  getThemeUpdaterResolvedDetails,
  isThemeUpdaterConfigured,
} from './wpThemeUpdaterGenerator';
import {
  generateWpMegaMenuCss,
  generateWpMegaMenuJs,
  generateWpMegaMenuPhp,
} from './wpMegaMenuGenerator';
import { resolveEffectiveMegaMenu, resolveMegaMenuMobileSettings } from './megaMenu';
import { buildKadencePaletteCssVars, deriveKadencePalette } from './kadencePalette';
import { getFontFallbackStack } from './typographyPairings';

function utf8ByteLength(str: string): number {
  return new TextEncoder().encode(str).length;
}

function buildStyleCss(bp: WordPressThemeBlueprint): string {
  const name = sanitizeHeaderCommentText(bp.themeName, 'PressForge Theme');
  const author = sanitizeHeaderCommentText(bp.author, 'PressForge Studio');
  const desc = sanitizeHeaderCommentText(bp.description, 'Custom AI-generated WordPress theme.');
  const version = sanitizeVersion(bp.version, '1.0.0');
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const effectiveTags = bp.ecosystem.themeSystems.gutenbergFse
    ? bp.tags
    : bp.tags
        .map((t) => (t.trim().toLowerCase() === 'full-site-editing' ? 'block-styles' : t))
        .filter((t, i, arr) => arr.indexOf(t) === i);
  const tags =
    effectiveTags.length > 0 ? effectiveTags.join(', ') : 'custom-layout, responsive, accessible-ready';
  const customCss = sanitizeCustomCss(bp.customCss);

  const heroGrid =
    bp.layoutStyle === 'asymmetric-split'
      ? 'grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); align-items: stretch;'
      : bp.layoutStyle === 'minimal-studio'
        ? 'grid-template-columns: 1fr; max-width: 860px;'
        : 'grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); align-items: center;';

  const darkModeCss =
    bp.darkMode.strategy === 'off'
      ? ''
      : (() => {
          const dc = bp.darkMode.colors;
          const vars = `  --wp-bg: ${dc.background};
  --wp-surface: ${dc.surface};
  --wp-ink: ${dc.ink};
  --wp-muted: ${dc.muted};
  --wp-primary: ${dc.primary};
  --wp-accent: ${dc.accent};
  --wp-border: ${dc.border};
${buildKadencePaletteCssVars(dc, '  ')}`;
          if (bp.darkMode.strategy === 'default-dark') {
            return `
:root:not([data-theme="light"]),
:root[data-theme="dark"] {
${vars}
}
`;
          }
          return `
:root[data-theme="dark"] {
${vars}
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
${vars}
  }
}
`;
        })();

  const headerCfg = resolveHeaderHeightConfig(bp.chrome);
  const headerPositionCss =
    bp.chrome.headerBehavior === 'sticky'
      ? `  position: sticky;
  top: 0;
  z-index: 50;
  background-color: color-mix(in srgb, var(--wp-bg) 92%, transparent);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid var(--wp-border);`
      : bp.chrome.headerBehavior === 'transparent'
        ? headerCfg.scrollBehavior !== 'none'
          ? `  position: sticky;
  top: 0;
  z-index: 50;
  background-color: transparent;
  border-bottom: 1px solid color-mix(in srgb, var(--wp-border) 55%, transparent);`
          : `  position: relative;
  z-index: 50;
  background-color: transparent;
  border-bottom: 1px solid color-mix(in srgb, var(--wp-border) 55%, transparent);`
        : `  position: relative;
  z-index: 50;
  background-color: var(--wp-bg);
  border-bottom: 1px solid var(--wp-border);`;

  const updaterDetails = getThemeUpdaterResolvedDetails(bp);
  const updateUriHeaderLine =
    updaterDetails.isActive && updaterDetails.updateUri
      ? `\nUpdate URI: ${sanitizeHeaderCommentText(updaterDetails.updateUri, updaterDetails.updateUri)}`
      : '';

  return `/*
Theme Name: ${name}
Theme URI: https://wordpress.org/themes/${slug}/${updateUriHeaderLine}
Author: ${author}
Author URI: https://pressforge.studio/
Description: ${desc}
Version: ${version}
Requires at least: 6.5
Tested up to: 6.7
Requires PHP: 8.0
License: GNU General Public License v2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html
Text Domain: ${slug}
Tags: ${tags}
Generated By: PressForge Studio v${APP_VERSION}
*/

:root {
  --wp-bg: ${bp.colors.background};
  --wp-surface: ${bp.colors.surface};
  --wp-ink: ${bp.colors.ink};
  --wp-muted: ${bp.colors.muted};
  --wp-primary: ${bp.colors.primary};
  --wp-accent: ${bp.colors.accent};
  --wp-border: ${bp.colors.border};
${buildKadencePaletteCssVars(bp.colors, '  ')}
  --global-content-width: ${bp.typography.containerMaxPx}px;
  --global-content-narrow-width: ${Math.min(842, Math.round(bp.typography.containerMaxPx * 0.72))}px;
  --wp-header-height: ${headerCfg.desktopHeightPx}px;
  --wp-header-height-mobile: ${headerCfg.mobileHeightPx}px;
  --wp-header-shrink-height: ${headerCfg.shrinkHeightPx}px;
  --wp-header-shrink-height-mobile: ${headerCfg.mobileShrinkHeightPx}px;
  --wp-font-display: ${getFontFallbackStack(bp.typography.displayFont)};
  --wp-font-body: ${getFontFallbackStack(bp.typography.bodyFont)};
  --wp-base-size: ${bp.typography.baseSizePx}px;
  --wp-heading-weight: ${bp.typography.headingWeight};
  --wp-radius: ${bp.typography.radiusPx}px;
  --wp-radius-sm: ${Math.max(2, bp.typography.radiusPx - 2)}px;
  --wp-container: ${bp.typography.containerMaxPx}px;
}
${darkModeCss}
*,
*::before,
*::after {
  box-sizing: border-box;
}

html {
  font-size: var(--wp-base-size);
  scroll-behavior: smooth;
}

body {
  margin: 0;
  background-color: var(--wp-bg);
  color: var(--wp-ink);
  font-family: var(--wp-font-body);
  line-height: 1.6;
  overflow-x: clip;
  padding-inline: env(safe-area-inset-left) env(safe-area-inset-right);
  -webkit-font-smoothing: antialiased;
}

/* Universal Page Builder Canvas & Block Alignment Rules */
.pf-builder-canvas,
.elementor-page .site-main,
.fl-builder .site-main,
.et_pb_pagebuilder_layout .site-main {
  width: 100%;
  max-width: none;
  padding: 0;
}

.alignwide {
  max-width: var(--wp-container);
  margin-inline: auto;
}

.alignfull {
  width: 100%;
  max-width: none;
}

table {
  width: 100%;
  border-collapse: collapse;
}

img {
  max-width: 100%;
  height: auto;
  display: block;
}

h1, h2, h3, h4 {
  font-family: var(--wp-font-display);
  font-weight: var(--wp-heading-weight);
  line-height: 1.15;
  color: var(--wp-ink);
  margin: 0 0 0.75rem;
  text-wrap: balance;
}

a {
  color: var(--wp-primary);
  text-decoration-thickness: 1px;
  text-underline-offset: 3px;
}

a:focus-visible,
button:focus-visible,
input:focus-visible,
select:focus-visible,
textarea:focus-visible {
  outline: 2px solid var(--wp-primary);
  outline-offset: 2px;
}

.screen-reader-text {
  border: 0;
  clip: rect(1px, 1px, 1px, 1px);
  clip-path: inset(50%);
  height: 1px;
  margin: -1px;
  overflow: hidden;
  padding: 0;
  position: absolute;
  width: 1px;
  word-wrap: normal;
}

.screen-reader-text:focus {
  background-color: var(--wp-surface);
  color: var(--wp-ink);
  clip: auto;
  clip-path: none;
  display: block;
  height: auto;
  left: 1rem;
  top: 1rem;
  padding: 0.75rem 1.25rem;
  width: auto;
  z-index: 10000;
  border: 1px solid var(--wp-border);
  border-radius: var(--wp-radius-sm);
}

.pf-container {
  width: 100%;
  max-width: var(--wp-container);
  margin-inline: auto;
  padding-inline: clamp(1.25rem, 4vw, 2.5rem);
}

/* Announcement Bar */
.pf-announcement-bar {
  background-color: var(--wp-primary);
  color: #ffffff;
  font-size: 0.8125rem;
  font-weight: 500;
  text-align: center;
  padding: 0.55rem 1rem;
  max-height: 4rem;
  overflow: hidden;
  transition: max-height 180ms cubic-bezier(0.16, 1, 0.3, 1), padding 180ms cubic-bezier(0.16, 1, 0.3, 1), opacity 180ms ease;
}

/* Header & Navigation */
.site-header {
${headerPositionCss}
  will-change: transform;
  transition: transform 200ms cubic-bezier(0.16, 1, 0.3, 1), background-color 180ms ease, box-shadow 180ms ease;
}

.site-header.is-scrolled {
  background-color: color-mix(in srgb, var(--wp-bg) 96%, transparent);
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06);
}

.site-header.is-header-hidden:not(:focus-within):not(.is-menu-open) {
  transform: translateY(-100%);
}

.site-header__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
  height: auto;
  min-height: var(--wp-header-height);
  padding-block: 0.35rem;
  transition: height 180ms cubic-bezier(0.16, 1, 0.3, 1), min-height 180ms cubic-bezier(0.16, 1, 0.3, 1), padding 180ms cubic-bezier(0.16, 1, 0.3, 1);
}

.site-header__inner--center {
  flex-direction: column;
  justify-content: center;
  height: auto;
  min-height: var(--wp-header-height);
  padding-block: 0.75rem;
  gap: 0.65rem;
}

.site-header.is-scrolled[data-scroll-behavior="shrink"] .site-header__inner {
  height: auto;
  min-height: var(--wp-header-shrink-height);
}

.site-header.is-scrolled[data-scroll-behavior="shrink"] .site-header__inner--center {
  height: auto;
  min-height: var(--wp-header-shrink-height);
  padding-block: 0.4rem;
  gap: 0.35rem;
}

.site-header.is-scrolled[data-scroll-behavior="shrink"] .site-branding__logo,
.site-header.is-scrolled[data-scroll-behavior="shrink"] .site-branding__monogram,
.site-header.is-scrolled[data-scroll-behavior="shrink"] .custom-logo {
  transform: scale(0.86);
  transform-origin: left center;
}

.site-branding__logo,
.site-branding__monogram,
.custom-logo {
  transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1);
}

.site-top-header-wrap,
.site-bottom-header-wrap {
  max-height: 5rem;
  overflow: hidden;
  transition: max-height 180ms cubic-bezier(0.16, 1, 0.3, 1), padding 180ms cubic-bezier(0.16, 1, 0.3, 1), opacity 180ms ease;
}

.site-header.is-scrolled[data-hide-announcement="true"] .pf-announcement-bar {
  max-height: 0;
  padding-block: 0;
  opacity: 0;
  pointer-events: none;
}

.site-header.is-scrolled[data-hide-rows="true"] .site-top-header-wrap,
.site-header.is-scrolled[data-hide-rows="true"] .site-bottom-header-wrap {
  max-height: 0;
  min-height: 0;
  padding-block: 0;
  opacity: 0;
  border-bottom-width: 0;
  pointer-events: none;
}

.site-header [data-pf-header-utility="true"],
.site-header [data-pf-header-logo="true"] {
  transition: opacity 160ms ease, max-width 180ms cubic-bezier(0.16, 1, 0.3, 1);
}

.site-header.is-scrolled[data-hide-utilities="true"] [data-pf-header-utility="true"] {
  opacity: 0;
  max-width: 0;
  padding-inline: 0;
  border-width: 0;
  overflow: hidden;
  visibility: hidden;
  pointer-events: none;
}

.site-header.is-scrolled[data-hide-logo="true"] [data-pf-header-logo="true"] {
  opacity: 0;
  max-width: 0;
  overflow: hidden;
  visibility: hidden;
  pointer-events: none;
}

.site-header__inner--split {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 1.5rem;
}

.site-header__inner--split .site-branding {
  grid-column: 2;
  justify-self: center;
}

.site-header__inner--split .primary-navigation {
  grid-column: 1;
  justify-self: start;
}

.site-header__inner--split .site-header__utilities {
  grid-column: 3;
  justify-self: end;
}

.site-branding {
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  min-width: 0;
}

.site-branding__link {
  display: inline-flex;
  align-items: center;
  gap: 0.625rem;
  text-decoration: none;
  color: inherit;
  min-width: 0;
}

.site-branding__monogram {
  width: 36px;
  height: 36px;
  border-radius: var(--wp-radius-sm);
  background-color: var(--wp-primary);
  color: #ffffff;
  font-family: var(--wp-font-display);
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  line-height: 1;
}

.site-branding__text-stack {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.15;
}

.site-branding__logo {
  width: auto;
  height: auto;
  max-height: 40px;
  display: block;
}

.site-branding__title {
  font-family: var(--wp-font-display);
  font-size: 1.2rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--wp-ink);
  text-decoration: none;
  white-space: nowrap;
}

.site-branding__tagline {
  font-size: 0.75rem;
  font-weight: 400;
  color: var(--wp-muted);
  margin-top: 0.125rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 240px;
}

@media (max-width: 640px) {
  .site-branding__tagline {
    display: none;
  }
}

.site-header__nav-group {
  display: flex;
  align-items: center;
  gap: 1.5rem;
}

.site-header__utilities {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}

.site-header__inner--zones3 {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 1.25rem;
}

.site-header__zone {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: nowrap;
  min-width: 0;
}

.site-header__zone--left {
  justify-content: flex-start;
  flex-shrink: 0;
}

.site-header__zone--center {
  justify-content: center;
}

.site-header__zone--right {
  justify-content: flex-end;
  flex-shrink: 0;
}

.site-header__inner--center .site-header__zone {
  justify-content: center;
  flex-wrap: wrap;
}

.site-header__cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  padding: 0.45rem 1rem;
  border-radius: var(--wp-radius-sm);
  font-size: 0.875rem;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  background-color: var(--wp-primary);
  color: #ffffff;
  border: 1px solid var(--wp-primary);
}

.site-header__cta--outline {
  background-color: transparent;
  color: var(--wp-ink);
  border-color: var(--wp-border);
}

.site-header__search-inline input[type="search"] {
  min-height: 38px;
  padding: 0.35rem 0.7rem;
  border: 1px solid var(--wp-border);
  border-radius: var(--wp-radius-sm);
  background-color: var(--wp-surface);
  color: var(--wp-ink);
  font-family: var(--wp-font-body);
  font-size: 0.875rem;
}

.site-header__social {
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.site-header__social a,
.site-header__contact {
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--wp-muted);
  text-decoration: none;
}

.site-header__social a:hover,
.site-header__contact:hover {
  color: var(--wp-ink);
}

.site-header__custom-slot {
  font-size: 0.8125rem;
  color: var(--wp-muted);
}

.primary-navigation--underline a {
  padding-bottom: 0.2rem;
  border-bottom: 2px solid transparent;
}

.primary-navigation--underline a:hover {
  border-bottom-color: var(--wp-primary);
}

.site-header__icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 40px;
  min-height: 40px;
  padding: 0 0.6rem;
  border-radius: var(--wp-radius-sm);
  border: 1px solid var(--wp-border);
  background-color: transparent;
  color: var(--wp-ink);
  font-family: var(--wp-font-body);
  font-size: 0.75rem;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  transition: border-color 150ms ease, background-color 150ms ease;
}

.site-header__icon-btn:hover {
  border-color: var(--wp-primary);
}

.primary-navigation ul {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  column-gap: 1.5rem;
  row-gap: 0.35rem;
  list-style: none;
  margin: 0;
  padding: 0;
}

.primary-navigation a {
  color: var(--wp-muted);
  text-decoration: none;
  font-size: 0.9375rem;
  font-weight: 500;
  transition: color 150ms ease;
}

.primary-navigation a:hover,
.primary-navigation .current-menu-item > a {
  color: var(--wp-ink);
}

.menu-toggle {
  display: none;
  min-width: 44px;
  min-height: 44px;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: 1px solid var(--wp-border);
  border-radius: var(--wp-radius-sm);
  color: var(--wp-ink);
  cursor: pointer;
}

/* Buttons */
.pf-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  min-height: 44px;
  padding: 0.65rem 1.4rem;
  border-radius: var(--wp-radius-sm);
  font-family: var(--wp-font-body);
  font-size: 0.9375rem;
  font-weight: 600;
  text-decoration: none;
  border: 1px solid transparent;
  cursor: pointer;
  transition: transform 150ms ease, background-color 150ms ease, border-color 150ms ease;
}

.pf-btn--primary {
  background-color: var(--wp-primary);
  color: #ffffff;
}

.pf-btn--primary:hover {
  filter: brightness(1.08);
}

.pf-btn--secondary {
  background-color: transparent;
  color: var(--wp-ink);
  border-color: var(--wp-border);
}

.pf-btn--secondary:hover {
  border-color: var(--wp-ink);
}

/* Sections */
.pf-section {
  padding-block: clamp(3.25rem, 6vw, 5.5rem);
}

.pf-section--bordered {
  border-top: 1px solid var(--wp-border);
}

.pf-hero-grid {
  display: grid;
  gap: clamp(2rem, 4vw, 3.5rem);
  ${heroGrid}
}

.pf-eyebrow {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--wp-accent);
  margin: 0 0 0.75rem;
}

.pf-hero-title {
  font-size: clamp(2.15rem, 4.2vw, 3.5rem);
  letter-spacing: -0.025em;
  margin-bottom: 1.25rem;
}

.pf-hero-lead {
  font-size: 1.0625rem;
  color: var(--wp-muted);
  max-width: 58ch;
  margin: 0 0 2rem;
}

.pf-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.875rem;
}

.pf-features-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 2rem;
}

.pf-feature-card {
  padding-top: 1.25rem;
  border-top: 1px solid var(--wp-border);
}

.pf-feature-metric {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--wp-accent);
  margin-bottom: 0.5rem;
}

.pf-feature-title {
  font-size: 1.1875rem;
  margin-bottom: 0.5rem;
}

.pf-feature-desc {
  margin: 0;
  font-size: 0.9375rem;
  color: var(--wp-muted);
}

/* Footer */
.site-footer {
  border-top: 1px solid var(--wp-border);
  background-color: var(--wp-surface);
  padding-block: 3.25rem 2.25rem;
  color: var(--wp-muted);
  font-size: 0.875rem;
}

.site-footer__grid {
  display: grid;
  grid-template-columns: repeat(${bp.chrome.footerColumns}, minmax(0, 1fr));
  gap: 2rem;
  padding-bottom: 2.25rem;
}

.site-footer__col {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  min-width: 0;
}

.site-footer__widget {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.site-footer__heading {
  font-family: var(--wp-font-display);
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--wp-ink);
  margin: 0 0 0.35rem;
}

.site-footer__links,
.site-footer__contact,
.site-footer__recent-posts {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.site-footer__links a,
.site-footer__contact a,
.site-footer__recent-posts a {
  color: var(--wp-muted);
  text-decoration: none;
}

.site-footer__links a:hover,
.site-footer__contact a:hover,
.site-footer__recent-posts a:hover {
  color: var(--wp-ink);
}

.site-footer__social {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.site-footer__social a {
  padding: 0.3rem 0.65rem;
  border: 1px solid var(--wp-border);
  border-radius: var(--wp-radius-sm);
  color: var(--wp-ink);
  font-size: 0.8125rem;
  font-weight: 600;
  text-decoration: none;
}

.site-footer__cta-card {
  padding: 1.15rem;
  background-color: var(--wp-bg);
  border: 1px solid var(--wp-border);
  border-radius: var(--wp-radius);
}

.site-footer__newsletter {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  align-items: center;
  padding: 1.5rem 0;
  border-top: 1px solid var(--wp-border);
}

.site-footer__widget .site-footer__newsletter {
  padding: 0.35rem 0 0;
  border-top: 0;
}

.site-footer__newsletter input[type="email"] {
  min-height: 42px;
  padding: 0.5rem 0.85rem;
  border: 1px solid var(--wp-border);
  border-radius: var(--wp-radius-sm);
  background-color: var(--wp-bg);
  color: var(--wp-ink);
  font-family: var(--wp-font-body);
  font-size: 0.875rem;
  flex: 1 1 170px;
  min-width: 0;
}

.site-footer__bottom {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 1.25rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--wp-border);
}

@media (max-width: 1024px) {
  .pf-hero-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 960px) {
  .pf-features-grid,
  .pf-contact-grid {
    grid-template-columns: 1fr;
  }

  .site-footer__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.pf-blog-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 2rem;
}

.pf-blog-filter {
  display: inline-flex;
  align-items: center;
  min-height: 38px;
  padding: 0.4rem 0.9rem;
  border-radius: var(--wp-radius-sm);
  border: 1px solid var(--wp-border);
  background: var(--wp-surface);
  color: var(--wp-muted);
  font-size: 0.875rem;
  font-weight: 500;
  text-decoration: none;
  transition: border-color 140ms ease, color 140ms ease, background-color 140ms ease;
}

.pf-blog-filter:hover,
.pf-blog-filter.is-active {
  border-color: var(--wp-primary);
  background: var(--wp-primary);
  color: #ffffff;
}

.pf-contact-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.15fr);
  gap: clamp(1.5rem, 3.5vw, 3rem);
  align-items: start;
}

.pf-contact-details,
.pf-contact-form-panel {
  background: var(--wp-surface);
  border: 1px solid var(--wp-border);
  border-radius: var(--wp-radius);
  padding: clamp(1.5rem, 3vw, 2.25rem);
}

.pf-contact-meta-list {
  list-style: none;
  margin: 1.5rem 0 0;
  padding: 0;
  display: grid;
  gap: 1rem;
}

.pf-contact-meta-item {
  padding-top: 1rem;
  border-top: 1px solid var(--wp-border);
}

.pf-contact-meta-label {
  display: block;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--wp-muted);
  margin-bottom: 0.25rem;
}

.pf-contact-meta-value {
  font-size: 0.95rem;
  font-weight: 500;
  color: var(--wp-ink);
  text-decoration: none;
}

.pf-native-form {
  display: grid;
  gap: 1rem;
}

.pf-native-form label {
  display: block;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--wp-ink);
  margin-bottom: 0.35rem;
}

.pf-native-form input,
.pf-native-form textarea {
  width: 100%;
  min-height: 44px;
  padding: 0.65rem 0.85rem;
  border: 1px solid var(--wp-border);
  border-radius: var(--wp-radius-sm);
  background: var(--wp-bg);
  color: var(--wp-ink);
  font: inherit;
}

.pf-native-form textarea {
  min-height: 120px;
  resize: vertical;
}

/* Unified Site-Wide Page Title Band (Standard Pages Only — Zero Hero Slider) */
.pf-page-title-band {
  background: var(--global-palette8, var(--wp-surface));
  border-bottom: 1px solid var(--global-palette7, var(--wp-border));
  padding: clamp(2rem, 4.5vw, 3.25rem) 0;
}

.pf-page-title-band__inner {
  max-width: 46rem;
}

.pf-page-title-band__breadcrumbs {
  margin-bottom: 0.75rem;
  font-size: 0.8125rem;
  color: var(--wp-muted);
}

.pf-page-title-band__title {
  font-size: clamp(1.95rem, 3.6vw, 2.85rem);
  line-height: 1.12;
  margin: 0 0 0.65rem;
  color: var(--global-palette3, var(--wp-ink));
}

.pf-page-title-band__sub {
  margin: 0;
  color: var(--global-palette5, var(--wp-muted));
  font-size: 1.02rem;
  max-width: 60ch;
}

/* Full-Width Homepage Hero Slider Region (front-page.php Exclusively) */
.pf-front-hero-fullwidth {
  width: 100%;
  max-width: 100%;
  margin: 0;
  padding: 0;
  position: relative;
  border-bottom: 1px solid var(--global-palette7, var(--wp-border));
  background: var(--wp-bg);
  overflow-x: clip;
}

.pf-front-hero-widget-wrap {
  width: 100%;
  max-width: 100%;
}

.pf-front-hero-widget-wrap .pf-front-hero-widget,
.pf-front-hero-widget-wrap .pf-front-hero-widget > * {
  width: 100%;
  max-width: 100%;
}

.pf-front-hero-hint {
  margin-top: 1.5rem;
  padding: 0.85rem 1.1rem;
  border: 1px solid var(--global-palette7, var(--wp-border));
  border-radius: var(--wp-radius-sm);
  background: var(--global-palette8, var(--wp-surface));
  font-size: 0.85rem;
  color: var(--global-palette5, var(--wp-muted));
}

@media (max-width: 768px) {
  .site-header__inner {
    height: auto;
    min-height: var(--wp-header-height-mobile);
  }

  .site-header.is-scrolled[data-scroll-behavior="shrink"] .site-header__inner {
    height: auto;
    min-height: var(--wp-header-shrink-height-mobile);
  }

  .site-footer__grid {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
${generateWpMegaMenuCss()}
${customCss ? `\n/* Custom Theme CSS */\n${customCss}\n` : ''}`;
}

function buildThemeJson(bp: WordPressThemeBlueprint): string {
  const k = resolveKadenceConfig(bp.ecosystem);
  const seo = resolveSeoConfig(bp.ecosystem);
  const cf = resolveCustomFieldsConfig(bp.ecosystem);
  const kp = deriveKadencePalette(bp.colors);
  const installerPlugins = getActiveInstallerPlugins(bp);

  const themeJson = {
    $schema: 'https://schemas.wp.org/trunk/theme.json',
    version: 3,
    settings: {
      appearanceTools: true,
      useRootPaddingAwareAlignments: true,
      layout: {
        contentSize: `${Math.min(842, Math.round(bp.typography.containerMaxPx * 0.72))}px`,
        wideSize: `${bp.typography.containerMaxPx}px`,
      },
      spacing: {
        units: ['px', 'em', 'rem', 'vh', 'vw', '%'],
        spacingSizes: [
          { slug: '20', size: '0.5rem', name: '2XS' },
          { slug: '30', size: 'clamp(0.75rem, 1.5vw, 1rem)', name: 'XS' },
          { slug: '40', size: 'clamp(1rem, 2vw, 1.5rem)', name: 'SM' },
          { slug: '50', size: 'clamp(1.5rem, 3vw, 2.5rem)', name: 'MD' },
          { slug: '60', size: 'clamp(2.5rem, 5vw, 4.25rem)', name: 'LG' },
          { slug: '70', size: 'clamp(3.5rem, 7vw, 6rem)', name: 'XL' },
        ],
      },
      color: {
        defaultPalette: false,
        palette: [
          { slug: 'theme-palette1', color: kp.palette1, name: 'Accent' },
          { slug: 'theme-palette2', color: kp.palette2, name: 'Accent - Alt' },
          { slug: 'theme-palette3', color: kp.palette3, name: 'Strongest Text' },
          { slug: 'theme-palette4', color: kp.palette4, name: 'Strong Text' },
          { slug: 'theme-palette5', color: kp.palette5, name: 'Medium Text' },
          { slug: 'theme-palette6', color: kp.palette6, name: 'Subtle Text' },
          { slug: 'theme-palette7', color: kp.palette7, name: 'Subtle Background' },
          { slug: 'theme-palette8', color: kp.palette8, name: 'Lighter Background' },
          { slug: 'theme-palette9', color: kp.palette9, name: 'Base Canvas' },
          { slug: 'accent', color: bp.colors.accent, name: 'Secondary Accent' },
          { slug: 'background', color: bp.colors.background, name: 'Background' },
          { slug: 'surface', color: bp.colors.surface, name: 'Surface' },
          { slug: 'ink', color: bp.colors.ink, name: 'Ink' },
          { slug: 'muted', color: bp.colors.muted, name: 'Muted' },
          { slug: 'primary', color: bp.colors.primary, name: 'Primary' },
          { slug: 'border', color: bp.colors.border, name: 'Border' },
        ],
      },
      typography: {
        fluid: true,
        fontSizes: [
          { slug: 'small', size: '0.875rem', name: 'Small' },
          { slug: 'medium', size: `${bp.typography.baseSizePx}px`, name: 'Base' },
          {
            slug: 'large',
            size: '1.375rem',
            fluid: { min: '1.125rem', max: '1.5rem' },
            name: 'Large',
          },
          {
            slug: 'x-large',
            size: '2.25rem',
            fluid: { min: '1.75rem', max: '2.5rem' },
            name: 'XL',
          },
          {
            slug: 'xx-large',
            size: '3.25rem',
            fluid: { min: '2.15rem', max: '3.5rem' },
            name: 'Display',
          },
        ],
        fontFamilies: [
          {
            fontFamily: getFontFallbackStack(bp.typography.displayFont),
            name: bp.typography.displayFont,
            slug: 'display',
          },
          {
            fontFamily: getFontFallbackStack(bp.typography.bodyFont),
            name: bp.typography.bodyFont,
            slug: 'body',
          },
        ],
      },
      custom: {
        borderRadius: `${bp.typography.radiusPx}px`,
        kadence: {
          architecture: 'standalone-kadence',
          globalPaletteTokens: 9,
          dynamicStyles: k.dynamicStyles,
          modularComponents: k.modularComponents,
          postSettingsMetabox: k.postSettingsMetabox,
          hookedElements: k.hookedElements,
          fontDelivery: k.fontDelivery,
          defaultSidebarLayout: k.defaultSidebarLayout,
          contentContainerMode: k.contentContainerMode,
          zeroJqueryAssets: k.zeroJqueryAssets,
          headerRows: k.headerRows,
          footerRows: k.footerRows,
        },
        pluginSupport: {
          slideStudioPro: bp.plugins.slideStudioPro.enabled,
          formaForge: bp.plugins.formaForge.enabled,
          recentPostsGrid: resolveRecentPostsConfig(bp.recentPostsConfig).enabled,
          themeSetup: true,
          pluginInstaller: installerPlugins.length > 0,
          themeUpdater: isThemeUpdaterConfigured(bp),
          woocommerce: bp.ecosystem.woocommerce.enabled,
          learnDash: bp.ecosystem.learnDash.enabled,
          yoastAndRankMathSeo: seo.enabled,
          acfAndMetaBox: cf.enabled,
          universalBuilders: bp.ecosystem.themeSystems.elementorThemeBuilder,
        },
      },
    },
    templateParts: bp.ecosystem.themeSystems.gutenbergFse
      ? [
          { name: 'header', title: 'Header', area: 'header' },
          { name: 'footer', title: 'Footer', area: 'footer' },
        ]
      : [],
    styles: {
      color: {
        background: 'var(--wp--preset--color--background)',
        text: 'var(--wp--preset--color--ink)',
      },
      typography: {
        fontFamily: 'var(--wp--preset--font-family--body)',
        fontSize: `${bp.typography.baseSizePx}px`,
        lineHeight: '1.6',
      },
      elements: {
        heading: {
          typography: {
            fontFamily: 'var(--wp--preset--font-family--display)',
            fontWeight: String(bp.typography.headingWeight),
            lineHeight: '1.15',
          },
        },
        button: {
          color: {
            background: 'var(--wp--preset--color--primary)',
            text: '#FFFFFF',
          },
          border: {
            radius: `${Math.max(2, bp.typography.radiusPx - 2)}px`,
          },
        },
      },
    },
  };

  return `${JSON.stringify(themeJson, null, 2)}\n`;
}

function buildFunctionsPhp(bp: WordPressThemeBlueprint): string {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const fn = sanitizePhpPrefix(slug);
  const version = sanitizeVersion(bp.version, '1.0.0');
  const primaryHex = bp.colors.primary;
  const accentHex = bp.colors.accent;
  const k = resolveKadenceConfig(bp.ecosystem);
  const seo = resolveSeoConfig(bp.ecosystem);
  const cf = resolveCustomFieldsConfig(bp.ecosystem);
  const hasPluginInstaller = getActiveInstallerPlugins(bp).length > 0;
  const hasThemeUpdater = isThemeUpdaterConfigured(bp);
  const mega = resolveEffectiveMegaMenu(bp);

  const headerCfg = resolveHeaderHeightConfig(bp.chrome);

  const fallbackInlineCssBlock = k.dynamicStyles
    ? `// Global Palette (--global-palette1..9), fixed header heights, and dynamic inline CSS are handled by inc/components/styles.php.`
    : `/**
 * Output Customizer CSS variable overrides cleanly.
 */
function ${fn}_customizer_css() {
	$primary        = sanitize_hex_color( get_theme_mod( '${fn}_primary_color', '${primaryHex}' ) );
	$accent         = sanitize_hex_color( get_theme_mod( '${fn}_accent_color', '${accentHex}' ) );
	$header_desktop = max( 56, min( 140, absint( get_theme_mod( '${fn}_header_height_desktop', ${headerCfg.desktopHeightPx} ) ) ) );
	$header_mobile  = max( 48, min( 96, absint( get_theme_mod( '${fn}_header_height_mobile', ${headerCfg.mobileHeightPx} ) ) ) );
	$header_shrink  = max( 44, min( $header_desktop, absint( get_theme_mod( '${fn}_header_shrink_height', ${headerCfg.shrinkHeightPx} ) ) ) );
	$header_mshrink = max( 44, min( $header_mobile, absint( round( $header_mobile - max( 0, $header_desktop - $header_shrink ) * 0.5 ) ) ) );

	$css = ':root {'
		. ( $primary ? '--global-palette1:' . $primary . ';--wp-primary:' . $primary . ';' : '' )
		. ( $accent ? '--wp-accent:' . $accent . ';' : '' )
		. '--wp-header-height:' . $header_desktop . 'px;'
		. '--wp-header-height-mobile:' . $header_mobile . 'px;'
		. '--wp-header-shrink-height:' . $header_shrink . 'px;'
		. '--wp-header-shrink-height-mobile:' . $header_mshrink . 'px;'
		. '}';
	wp_add_inline_style( '${slug}-style', $css );
}
add_action( 'wp_enqueue_scripts', '${fn}_customizer_css', 20 );`;

  const moduleRequires: string[] = [
    `require_once get_template_directory() . '/inc/components/fonts.php';`,
    `require_once get_template_directory() . '/inc/components/header-footer-builder.php';`,
    `require_once get_template_directory() . '/inc/mega-menu.php';`,
    `require_once get_template_directory() . '/inc/components/starter-setup.php';`,
  ];
  if (k.modularComponents) {
    moduleRequires.push(
      `require_once get_template_directory() . '/inc/components/layout.php';`,
      `require_once get_template_directory() . '/inc/components/hooks.php';`,
    );
  }
  if (k.dynamicStyles) {
    moduleRequires.push(`require_once get_template_directory() . '/inc/components/styles.php';`);
  }
  if (k.postSettingsMetabox) {
    moduleRequires.push(`require_once get_template_directory() . '/inc/components/meta.php';`);
  }
  if (k.hookedElements) {
    moduleRequires.push(`require_once get_template_directory() . '/inc/components/elements.php';`);
  }

  const compatRequires: string[] = [
    `require_once get_template_directory() . '/inc/plugin-compat.php';`,
    `require_once get_template_directory() . '/inc/theme-systems-compat.php';`,
  ];
  if (hasPluginInstaller) {
    compatRequires.push(`require_once get_template_directory() . '/inc/plugin-installer.php';`);
  }
  if (hasThemeUpdater) {
    compatRequires.push(`require_once get_template_directory() . '/inc/theme-updater.php';`);
  }
  compatRequires.push(`require_once get_template_directory() . '/inc/theme-setup.php';`);
  if (seo.enabled) {
    compatRequires.push(`require_once get_template_directory() . '/inc/seo-compat.php';`);
  }
  if (cf.enabled) {
    compatRequires.push(`require_once get_template_directory() . '/inc/custom-fields-compat.php';`);
  }
  if (bp.ecosystem.woocommerce.enabled) {
    compatRequires.push(`require_once get_template_directory() . '/inc/woocommerce-compat.php';`);
  }
  if (bp.ecosystem.learnDash.enabled) {
    compatRequires.push(`require_once get_template_directory() . '/inc/learndash-compat.php';`);
  }

  return `<?php
/**
 * ${sanitizeHeaderCommentText(bp.themeName)} functions and definitions.
 * Engineered to standalone Kadence WP standards (9-token Global Color Palette,
 * 3-row Header & Footer Builder, Kadence Elements hooks, Post Settings metabox,
 * Local Font Library, zero-jQuery scripts, and guarded plugin bridges).
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( '${fn.toUpperCase()}_VERSION', '${escapePhpSingleQuoted(version)}' );

/**
 * Sets up theme defaults and registers support for WordPress 6.7+ features.
 */
function ${fn}_setup() {
	load_theme_textdomain( '${slug}', get_template_directory() . '/languages' );

	add_theme_support( 'automatic-feed-links' );
	add_theme_support( 'title-tag' );
	add_theme_support( 'post-thumbnails' );
	add_theme_support( 'align-wide' );
	add_theme_support( 'responsive-embeds' );
	add_theme_support( 'editor-styles' );
	add_theme_support( 'wp-block-styles' );
	add_theme_support( 'customize-selective-refresh-widgets' );
	add_theme_support(
		'html5',
		array(
			'search-form',
			'comment-form',
			'comment-list',
			'gallery',
			'caption',
			'style',
			'script',
		)
	);
	add_theme_support(
		'custom-logo',
		array(
			'height'      => 64,
			'width'       => 220,
			'flex-width'  => true,
			'flex-height' => true,
		)
	);

	register_nav_menus(
		array(
			'primary' => esc_html__( 'Primary Navigation', '${slug}' ),
			'footer'  => esc_html__( 'Footer Navigation', '${slug}' ),
		)
	);
}
add_action( 'after_setup_theme', '${fn}_setup' );

/**
 * Enqueue lightweight core stylesheet, plugin tokens, and zero-jQuery deferred script.
 * Font delivery is handled separately by inc/components/fonts.php (${escapePhpSingleQuoted(k.fontDelivery)}).
 */
function ${fn}_enqueue_assets() {
	wp_enqueue_style(
		'${slug}-style',
		get_stylesheet_uri(),
		array(),
		${fn.toUpperCase()}_VERSION
	);

	wp_enqueue_style(
		'${slug}-plugins-compat',
		get_template_directory_uri() . '/assets/css/plugins-compat.css',
		array( '${slug}-style' ),
		${fn.toUpperCase()}_VERSION
	);

	wp_enqueue_script(
		'${slug}-theme',
		get_template_directory_uri() . '/assets/js/theme.js',
		array(),
		${fn.toUpperCase()}_VERSION,
		array(
			'strategy'  => 'defer',
			'in_footer' => true,
		)
	);
}
add_action( 'wp_enqueue_scripts', '${fn}_enqueue_assets', 10 );

/**
 * Register widget areas for the Homepage Full-Width Hero Slider (front-page.php only),
 * Navigation header zones (left, center, right), primary sidebar, and all footer columns.
 */
function ${fn}_widgets_init() {
	register_sidebar(
		array(
			'name'          => esc_html__( 'Homepage Full-Width Hero Slider', '${slug}' ),
			'id'            => 'homepage-hero',
			'description'   => esc_html__( 'Full-width hero slider area rendered exclusively on the Homepage via front-page.php. Drop a slider widget, Shortcode block, or Cover block here to replace the default homepage hero.', '${slug}' ),
			'before_widget' => '<div id="%1$s" class="pf-front-hero-widget widget %2$s">',
			'after_widget'  => '</div>',
			'before_title'  => '<span class="screen-reader-text">',
			'after_title'   => '</span>',
		)
	);

	register_sidebar(
		array(
			'name'          => esc_html__( 'Primary Sidebar', '${slug}' ),
			'id'            => 'primary-sidebar',
			'description'   => esc_html__( 'Widgets displayed when a left or right sidebar layout is active.', '${slug}' ),
			'before_widget' => '<section id="%1$s" class="site-sidebar__widget widget %2$s">',
			'after_widget'  => '</section>',
			'before_title'  => '<h3 class="site-sidebar__heading">',
			'after_title'   => '</h3>',
		)
	);

	$header_zones = array(
		'header-left'   => esc_html__( 'Header Left Zone', '${slug}' ),
		'header-center' => esc_html__( 'Header Center Zone', '${slug}' ),
		'header-right'  => esc_html__( 'Header Right Zone', '${slug}' ),
	);

	foreach ( $header_zones as $zone_id => $zone_label ) {
		register_sidebar(
			array(
				'name'          => $zone_label,
				'id'            => $zone_id,
				'description'   => esc_html__( 'Optional widgets displayed in the site navigation header zone.', '${slug}' ),
				'before_widget' => '<div id="%1$s" class="site-header__widget widget %2$s">',
				'after_widget'  => '</div>',
				'before_title'  => '<span class="screen-reader-text">',
				'after_title'   => '</span>',
			)
		);
	}

	for ( $col = 1; $col <= ${bp.chrome.footerColumns}; $col++ ) {
		register_sidebar(
			array(
				'name'          => sprintf( esc_html__( 'Footer Column %d', '${slug}' ), $col ),
				'id'            => 'footer-' . $col,
				'description'   => esc_html__( 'Widgets displayed in the site footer.', '${slug}' ),
				'before_widget' => '<section id="%1$s" class="site-footer__widget widget %2$s">',
				'after_widget'  => '</section>',
				'before_title'  => '<h3 class="site-footer__heading">',
				'after_title'   => '</h3>',
			)
		);
	}
}
add_action( 'widgets_init', '${fn}_widgets_init' );

/**
 * Sanitize sidebar layout Customizer setting.
 */
function ${fn}_sanitize_sidebar_layout( $value ) {
	return in_array( $value, array( 'no-sidebar', 'right-sidebar', 'left-sidebar' ), true )
		? $value
		: 'no-sidebar';
}

/**
 * Derive crisp 1-2 uppercase brand initials for the Monogram Logo Placeholder badge.
 *
 * @param string $name Optional site name override.
 * @return string
 */
function ${fn}_get_brand_monogram( $name = '' ) {
	$source = '' !== trim( (string) $name ) ? (string) $name : (string) get_bloginfo( 'name' );
	$clean  = trim( preg_replace( '/[^a-zA-Z0-9\\s]+/', ' ', $source ) );
	if ( '' === $clean ) {
		return 'S';
	}
	$words = preg_split( '/\\s+/', $clean );
	if ( is_array( $words ) && count( $words ) >= 2 ) {
		return strtoupper( substr( $words[0], 0, 1 ) . substr( $words[1], 0, 1 ) );
	}
	return strtoupper( substr( $clean, 0, 2 ) );
}

/**
 * Sanitize logo display mode Customizer value.
 */
function ${fn}_sanitize_logo_display_mode( $value ) {
	return in_array( $value, array( 'logo-or-placeholder', 'text-only' ), true )
		? $value
		: '${resolveBrandLogoConfig(bp.chrome).logoDisplayMode}';
}

/**
 * Sanitize dark mode strategy Customizer value.
 */
function ${fn}_sanitize_dark_mode_strategy( $value ) {
	return in_array( $value, array( 'off', 'auto', 'default-dark' ), true )
		? $value
		: '${escapePhpSingleQuoted(bp.darkMode.strategy)}';
}

/**
 * Sanitize content container mode Customizer value.
 */
function ${fn}_sanitize_content_container( $value ) {
	return in_array( $value, array( 'normal', 'narrow', 'full-width' ), true )
		? $value
		: '${escapePhpSingleQuoted(k.contentContainerMode)}';
}

/**
 * Sanitize Recent Posts columns Customizer value.
 */
function ${fn}_sanitize_recent_posts_columns( $value ) {
	$cols = absint( $value );
	return in_array( $cols, array( 2, 3, 4 ), true ) ? $cols : ${resolveRecentPostsConfig(bp.recentPostsConfig).columns};
}

/**
 * Register consolidated Theme Options Customizer panel & controls synchronized with dynamic CSS.
 */
function ${fn}_customize_register( $wp_customize ) {
	$wp_customize->add_panel(
		'${fn}_theme_options',
		array(
			'title'       => esc_html__( 'Theme Options', '${slug}' ),
			'description' => esc_html__( 'Configure header height, monogram logo fallback, colors, layout, homepage Recent Posts grid, and footer rows.', '${slug}' ),
			'priority'    => 30,
		)
	);

	// 1. Header & Scroll
	$wp_customize->add_section(
		'${fn}_header_section',
		array(
			'title'    => esc_html__( 'Header & Scroll', '${slug}' ),
			'panel'    => '${fn}_theme_options',
			'priority' => 10,
		)
	);

	$wp_customize->add_setting(
		'${fn}_logo_display_mode',
		array(
			'default'           => '${resolveBrandLogoConfig(bp.chrome).logoDisplayMode}',
			'sanitize_callback' => '${fn}_sanitize_logo_display_mode',
		)
	);

	$wp_customize->add_control(
		'${fn}_logo_display_mode',
		array(
			'label'       => esc_html__( 'Header Brand / Logo Mode', '${slug}' ),
			'description' => esc_html__( 'Shows your uploaded logo, falls back to a monogram badge placeholder when no logo is set, or switches cleanly to styled text only.', '${slug}' ),
			'section'     => '${fn}_header_section',
			'type'        => 'select',
			'choices'     => array(
				'logo-or-placeholder' => esc_html__( 'Logo Image or Monogram Placeholder', '${slug}' ),
				'text-only'           => esc_html__( 'Text Only (Disable Logo & Monogram)', '${slug}' ),
			),
		)
	);

	$wp_customize->add_setting(
		'${fn}_show_site_tagline',
		array(
			'default'           => ${resolveBrandLogoConfig(bp.chrome).showSiteTagline ? 'true' : 'false'},
			'sanitize_callback' => 'rest_sanitize_boolean',
		)
	);

	$wp_customize->add_control(
		'${fn}_show_site_tagline',
		array(
			'label'   => esc_html__( 'Show Site Tagline Under Title', '${slug}' ),
			'section' => '${fn}_header_section',
			'type'    => 'checkbox',
		)
	);

	$wp_customize->add_setting(
		'${fn}_header_height_desktop',
		array(
			'default'           => ${headerCfg.desktopHeightPx},
			'sanitize_callback' => 'absint',
		)
	);

	$wp_customize->add_control(
		'${fn}_header_height_desktop',
		array(
			'label'       => esc_html__( 'Fixed Desktop Header Height (px)', '${slug}' ),
			'section'     => '${fn}_header_section',
			'type'        => 'number',
			'input_attrs' => array(
				'min'  => 56,
				'max'  => 140,
				'step' => 2,
			),
		)
	);

	$wp_customize->add_setting(
		'${fn}_header_height_mobile',
		array(
			'default'           => ${headerCfg.mobileHeightPx},
			'sanitize_callback' => 'absint',
		)
	);

	$wp_customize->add_control(
		'${fn}_header_height_mobile',
		array(
			'label'       => esc_html__( 'Fixed Mobile Header Height (px)', '${slug}' ),
			'section'     => '${fn}_header_section',
			'type'        => 'number',
			'input_attrs' => array(
				'min'  => 48,
				'max'  => 96,
				'step' => 2,
			),
		)
	);

	$wp_customize->add_setting(
		'${fn}_header_scroll_behavior',
		array(
			'default'           => '${headerCfg.scrollBehavior}',
			'sanitize_callback' => '${fn}_sanitize_header_scroll_behavior',
		)
	);

	$wp_customize->add_control(
		'${fn}_header_scroll_behavior',
		array(
			'label'   => esc_html__( 'Header Scroll-Down Behavior', '${slug}' ),
			'section' => '${fn}_header_section',
			'type'    => 'select',
			'choices' => array(
				'none'           => esc_html__( 'Keep Fixed Height', '${slug}' ),
				'shrink'         => esc_html__( 'Shrink Height & Hide Elements', '${slug}' ),
				'hide-on-scroll' => esc_html__( 'Auto-Hide on Scroll Down (Reveal on Scroll Up)', '${slug}' ),
			),
		)
	);

	$wp_customize->add_setting(
		'${fn}_header_shrink_height',
		array(
			'default'           => ${headerCfg.shrinkHeightPx},
			'sanitize_callback' => 'absint',
		)
	);

	$wp_customize->add_control(
		'${fn}_header_shrink_height',
		array(
			'label'       => esc_html__( 'Shrunk Desktop Header Height (px)', '${slug}' ),
			'section'     => '${fn}_header_section',
			'type'        => 'number',
			'input_attrs' => array(
				'min'  => 44,
				'max'  => 110,
				'step' => 2,
			),
		)
	);

	// 2. Colors & Dark Mode
	$wp_customize->add_section(
		'${fn}_colors_section',
		array(
			'title'    => esc_html__( 'Colors & Dark Mode', '${slug}' ),
			'panel'    => '${fn}_theme_options',
			'priority' => 20,
		)
	);

	$wp_customize->add_setting(
		'${fn}_primary_color',
		array(
			'default'           => '${primaryHex}',
			'sanitize_callback' => 'sanitize_hex_color',
		)
	);

	$wp_customize->add_control(
		new WP_Customize_Color_Control(
			$wp_customize,
			'${fn}_primary_color',
			array(
				'label'   => esc_html__( 'Primary Brand Color', '${slug}' ),
				'section' => '${fn}_colors_section',
			)
		)
	);

	$wp_customize->add_setting(
		'${fn}_accent_color',
		array(
			'default'           => '${accentHex}',
			'sanitize_callback' => 'sanitize_hex_color',
		)
	);

	$wp_customize->add_control(
		new WP_Customize_Color_Control(
			$wp_customize,
			'${fn}_accent_color',
			array(
				'label'   => esc_html__( 'Secondary Accent Color', '${slug}' ),
				'section' => '${fn}_colors_section',
			)
		)
	);

	$wp_customize->add_setting(
		'${fn}_dark_mode_strategy',
		array(
			'default'           => '${escapePhpSingleQuoted(bp.darkMode.strategy)}',
			'sanitize_callback' => '${fn}_sanitize_dark_mode_strategy',
		)
	);

	$wp_customize->add_control(
		'${fn}_dark_mode_strategy',
		array(
			'label'   => esc_html__( 'Dark Mode Preference', '${slug}' ),
			'section' => '${fn}_colors_section',
			'type'    => 'select',
			'choices' => array(
				'off'          => esc_html__( 'Light Mode Only', '${slug}' ),
				'auto'         => esc_html__( 'Light Default + Toggle', '${slug}' ),
				'default-dark' => esc_html__( 'Dark Default + Toggle', '${slug}' ),
			),
		)
	);

	// 3. Layout & Sidebar
	$wp_customize->add_section(
		'${fn}_layout_section',
		array(
			'title'    => esc_html__( 'Layout & Sidebar', '${slug}' ),
			'panel'    => '${fn}_theme_options',
			'priority' => 30,
		)
	);

	$wp_customize->add_setting(
		'${fn}_container_width',
		array(
			'default'           => ${bp.typography.containerMaxPx},
			'sanitize_callback' => 'absint',
		)
	);

	$wp_customize->add_control(
		'${fn}_container_width',
		array(
			'label'       => esc_html__( 'Container Max Width (px)', '${slug}' ),
			'section'     => '${fn}_layout_section',
			'type'        => 'number',
			'input_attrs' => array(
				'min'  => 960,
				'max'  => 1600,
				'step' => 20,
			),
		)
	);

	$wp_customize->add_setting(
		'${fn}_sidebar_layout',
		array(
			'default'           => '${escapePhpSingleQuoted(k.defaultSidebarLayout)}',
			'sanitize_callback' => '${fn}_sanitize_sidebar_layout',
		)
	);

	$wp_customize->add_control(
		'${fn}_sidebar_layout',
		array(
			'label'   => esc_html__( 'Default Sidebar Layout', '${slug}' ),
			'section' => '${fn}_layout_section',
			'type'    => 'select',
			'choices' => array(
				'no-sidebar'    => esc_html__( 'Content (No Sidebars)', '${slug}' ),
				'right-sidebar' => esc_html__( 'Content / Right Sidebar', '${slug}' ),
				'left-sidebar'  => esc_html__( 'Left Sidebar / Content', '${slug}' ),
			),
		)
	);

	$wp_customize->add_setting(
		'${fn}_content_container',
		array(
			'default'           => '${escapePhpSingleQuoted(k.contentContainerMode)}',
			'sanitize_callback' => '${fn}_sanitize_content_container',
		)
	);

	$wp_customize->add_control(
		'${fn}_content_container',
		array(
			'label'   => esc_html__( 'Content Container Width', '${slug}' ),
			'section' => '${fn}_layout_section',
			'type'    => 'select',
			'choices' => array(
				'normal'     => esc_html__( 'Normal', '${slug}' ),
				'narrow'     => esc_html__( 'Narrow Editorial', '${slug}' ),
				'full-width' => esc_html__( 'Full Width', '${slug}' ),
			),
		)
	);

	// 4. Homepage Hero & Recent Posts
	$wp_customize->add_section(
		'${fn}_hero_section',
		array(
			'title'    => esc_html__( 'Homepage Hero & Recent Posts', '${slug}' ),
			'panel'    => '${fn}_theme_options',
			'priority' => 40,
		)
	);

	$wp_customize->add_setting(
		'${fn}_recent_posts_enabled',
		array(
			'default'           => ${resolveRecentPostsConfig(bp.recentPostsConfig).enabled ? 'true' : 'false'},
			'sanitize_callback' => 'rest_sanitize_boolean',
		)
	);

	$wp_customize->add_control(
		'${fn}_recent_posts_enabled',
		array(
			'label'   => esc_html__( 'Show Native Recent Posts Grid on Homepage', '${slug}' ),
			'section' => '${fn}_hero_section',
			'type'    => 'checkbox',
		)
	);

	$wp_customize->add_setting(
		'${fn}_recent_posts_columns',
		array(
			'default'           => ${resolveRecentPostsConfig(bp.recentPostsConfig).columns},
			'sanitize_callback' => '${fn}_sanitize_recent_posts_columns',
		)
	);

	$wp_customize->add_control(
		'${fn}_recent_posts_columns',
		array(
			'label'   => esc_html__( 'Recent Posts Grid Columns', '${slug}' ),
			'section' => '${fn}_hero_section',
			'type'    => 'select',
			'choices' => array(
				2 => esc_html__( '2 Columns', '${slug}' ),
				3 => esc_html__( '3 Columns', '${slug}' ),
				4 => esc_html__( '4 Columns', '${slug}' ),
			),
		)
	);

	$wp_customize->add_setting(
		'${fn}_recent_posts_count',
		array(
			'default'           => ${resolveRecentPostsConfig(bp.recentPostsConfig).postCount},
			'sanitize_callback' => 'absint',
		)
	);

	$wp_customize->add_control(
		'${fn}_recent_posts_count',
		array(
			'label'       => esc_html__( 'Number of Recent Posts', '${slug}' ),
			'section'     => '${fn}_hero_section',
			'type'        => 'number',
			'input_attrs' => array(
				'min'  => 2,
				'max'  => 12,
				'step' => 1,
			),
		)
	);

	// 5. Footer
	$wp_customize->add_section(
		'${fn}_footer_section',
		array(
			'title'    => esc_html__( 'Footer', '${slug}' ),
			'panel'    => '${fn}_theme_options',
			'priority' => 50,
		)
	);

	$wp_customize->add_setting(
		'${fn}_footer_top_row',
		array(
			'default'           => ${k.footerRows.topRowEnabled ? 'true' : 'false'},
			'sanitize_callback' => 'rest_sanitize_boolean',
		)
	);

	$wp_customize->add_control(
		'${fn}_footer_top_row',
		array(
			'label'   => esc_html__( 'Show Footer Top Row', '${slug}' ),
			'section' => '${fn}_footer_section',
			'type'    => 'checkbox',
		)
	);

	$wp_customize->add_setting(
		'${fn}_footer_middle_row',
		array(
			'default'           => ${k.footerRows.middleRowEnabled ? 'true' : 'false'},
			'sanitize_callback' => 'rest_sanitize_boolean',
		)
	);

	$wp_customize->add_control(
		'${fn}_footer_middle_row',
		array(
			'label'   => esc_html__( 'Show Footer Widget Columns Row', '${slug}' ),
			'section' => '${fn}_footer_section',
			'type'    => 'checkbox',
		)
	);

	$wp_customize->add_setting(
		'${fn}_footer_bottom_row',
		array(
			'default'           => ${k.footerRows.bottomRowEnabled ? 'true' : 'false'},
			'sanitize_callback' => 'rest_sanitize_boolean',
		)
	);

	$wp_customize->add_control(
		'${fn}_footer_bottom_row',
		array(
			'label'   => esc_html__( 'Show Footer Bottom Bar', '${slug}' ),
			'section' => '${fn}_footer_section',
			'type'    => 'checkbox',
		)
	);

	$wp_customize->add_setting(
		'${fn}_footer_tagline',
		array(
			'default'           => '${escapePhpSingleQuoted(bp.footerTagline)}',
			'sanitize_callback' => 'sanitize_text_field',
		)
	);

	$wp_customize->add_control(
		'${fn}_footer_tagline',
		array(
			'label'   => esc_html__( 'Footer Tagline', '${slug}' ),
			'section' => '${fn}_footer_section',
			'type'    => 'text',
		)
	);

	// 6. Mega Menu
	$wp_customize->add_section(
		'${fn}_mega_menu_section',
		array(
			'title'       => esc_html__( 'Mega Menu', '${slug}' ),
			'description' => esc_html__( 'Configure columns, icons, badges, featured images, promo cards, and embedded widgets directly inside Appearance -> Menus.', '${slug}' ),
			'panel'       => '${fn}_theme_options',
			'priority'    => 60,
		)
	);

	$wp_customize->add_setting(
		'${fn}_mega_menu_enabled',
		array(
			'default'           => ${mega.enabled ? 'true' : 'false'},
			'sanitize_callback' => 'rest_sanitize_boolean',
		)
	);

	$wp_customize->add_control(
		'${fn}_mega_menu_enabled',
		array(
			'label'   => esc_html__( 'Enable Multi-Column Mega Menu', '${slug}' ),
			'section' => '${fn}_mega_menu_section',
			'type'    => 'checkbox',
		)
	);

	$wp_customize->add_setting(
		'${fn}_mega_menu_trigger',
		array(
			'default'           => '${mega.triggerMode}',
			'sanitize_callback' => '${fn}_sanitize_mega_menu_trigger',
		)
	);

	$wp_customize->add_control(
		'${fn}_mega_menu_trigger',
		array(
			'label'   => esc_html__( 'Desktop Reveal Trigger', '${slug}' ),
			'section' => '${fn}_mega_menu_section',
			'type'    => 'select',
			'choices' => array(
				'hover-click' => esc_html__( 'Hover + Click', '${slug}' ),
				'click'       => esc_html__( 'Click Only (Keyboard & Touch First)', '${slug}' ),
			),
		)
	);

	$wp_customize->add_setting(
		'${fn}_mega_mobile_breakpoint',
		array(
			'default'           => ${resolveMegaMenuMobileSettings(mega).mobileBreakpointPx},
			'sanitize_callback' => '${fn}_sanitize_mega_mobile_breakpoint',
		)
	);

	$wp_customize->add_control(
		'${fn}_mega_mobile_breakpoint',
		array(
			'label'       => esc_html__( 'Mobile Menu Overlay Breakpoint (px)', '${slug}' ),
			'description' => esc_html__( 'Below this width, the Mega Menu automatically transforms into a full-screen mobile overlay with accordions (600-1280px).', '${slug}' ),
			'section'     => '${fn}_mega_menu_section',
			'type'        => 'number',
			'input_attrs' => array(
				'min'  => 600,
				'max'  => 1280,
				'step' => 16,
			),
		)
	);

	$wp_customize->add_setting(
		'${fn}_mega_mobile_widgets',
		array(
			'default'           => ${resolveMegaMenuMobileSettings(mega).showWidgetsOnMobile ? 'true' : 'false'},
			'sanitize_callback' => 'rest_sanitize_boolean',
		)
	);

	$wp_customize->add_control(
		'${fn}_mega_mobile_widgets',
		array(
			'label'   => esc_html__( 'Show Mega Menu Widgets in Mobile Accordions', '${slug}' ),
			'section' => '${fn}_mega_menu_section',
			'type'    => 'checkbox',
		)
	);

	$wp_customize->add_setting(
		'${fn}_mega_mobile_promos',
		array(
			'default'           => ${resolveMegaMenuMobileSettings(mega).showPromoCardsOnMobile ? 'true' : 'false'},
			'sanitize_callback' => 'rest_sanitize_boolean',
		)
	);

	$wp_customize->add_control(
		'${fn}_mega_mobile_promos',
		array(
			'label'   => esc_html__( 'Show Mega Menu Promo Cards in Mobile Accordions', '${slug}' ),
			'section' => '${fn}_mega_menu_section',
			'type'    => 'checkbox',
		)
	);
}
add_action( 'customize_register', '${fn}_customize_register' );

/**
 * Sanitize Mega Menu trigger mode Customizer value.
 */
function ${fn}_sanitize_mega_menu_trigger( $value ) {
	return in_array( $value, array( 'hover-click', 'click' ), true ) ? $value : '${mega.triggerMode}';
}

/**
 * Sanitize Mega Menu mobile overlay breakpoint Customizer value (600-1280px).
 */
function ${fn}_sanitize_mega_mobile_breakpoint( $value ) {
	$bp = absint( $value );
	return max( 600, min( 1280, $bp ? $bp : ${resolveMegaMenuMobileSettings(mega).mobileBreakpointPx} ) );
}

/**
 * Sanitize header scroll behavior Customizer value.
 */
function ${fn}_sanitize_header_scroll_behavior( $value ) {
	$allowed = array( 'none', 'shrink', 'hide-on-scroll' );
	return in_array( $value, $allowed, true ) ? $value : '${headerCfg.scrollBehavior}';
}

${fallbackInlineCssBlock}

/**
 * Load standalone Kadence architecture components.
 */
${moduleRequires.join('\n')}

/**
 * Load guarded custom plugin & popular WordPress ecosystem compatibility modules.
 */
${compatRequires.join('\n')}
`;
}

function buildPluginCompatPhp(bp: WordPressThemeBlueprint): string {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const fn = sanitizePhpPrefix(slug);
  const ss = bp.plugins.slideStudioPro;
  const ff = bp.plugins.formaForge;

  const ssShortcode = sanitizeShortcodeTag(ss.shortcodeTag, 'slidestudio_pro');
  const ffShortcode = sanitizeShortcodeTag(ff.shortcodeTag, 'formaforge');
  const ssPrefix = sanitizeCssClassPrefix(ss.cssPrefix, 'slidestudio');
  const ffPrefix = sanitizeCssClassPrefix(ff.cssPrefix, 'formaforge');

  const supportsBlocks: string[] = [];
  const helperBlocks: string[] = [];

  if (ss.enabled) {
    supportsBlocks.push(`\tadd_theme_support(
\t\t'slidestudio-pro',
\t\tarray(
\t\t\t'shortcode'      => '${escapePhpSingleQuoted(ssShortcode)}',
\t\t\t'css_prefix'     => '${escapePhpSingleQuoted(ssPrefix)}',
\t\t\t'aspect_ratio'   => '${escapePhpSingleQuoted(ss.aspectRatio)}',
\t\t\t'hero_mode'      => '${escapePhpSingleQuoted(ss.heroHeightMode)}',
\t\t\t'breakpoints'    => array( 'mobile' => 480, 'tablet' => 960, 'desktop' => 1280 ),
\t\t\t'inherit_tokens' => true,
\t\t)
\t);`);

    helperBlocks.push(`/**
 * Detect whether SlideStudio Pro is active on this WordPress site.
 *
 * @return bool
 */
function ${fn}_is_slidestudio_active() {
	return shortcode_exists( '${escapePhpSingleQuoted(ssShortcode)}' )
		|| class_exists( 'SlideStudio_Pro' )
		|| defined( 'SLIDESTUDIO_PRO_VERSION' );
}

/**
 * Align SlideStudio Pro container classes with theme layout tokens.
 */
function ${fn}_slidestudio_container_classes( $classes ) {
	if ( ! is_array( $classes ) ) {
		$classes = array();
	}
	$classes[] = '${escapePhpSingleQuoted(ssPrefix)}-theme-synced';
	$classes[] = '${escapePhpSingleQuoted(ssPrefix)}-mode-${escapePhpSingleQuoted(ss.heroHeightMode)}';
	return array_unique( $classes );
}
add_filter( 'slidestudio_pro_container_classes', '${fn}_slidestudio_container_classes' );`);
  }

  if (ff.enabled) {
    supportsBlocks.push(`\tadd_theme_support(
\t\t'formaforge',
\t\tarray(
\t\t\t'shortcode'        => '${escapePhpSingleQuoted(ffShortcode)}',
\t\t\t'css_prefix'       => '${escapePhpSingleQuoted(ffPrefix)}',
\t\t\t'field_style'      => '${escapePhpSingleQuoted(ff.formStyle)}',
\t\t\t'multistep_styles' => ${ff.enableMultiStepStyles ? 'true' : 'false'},
\t\t\t'disable_base_css' => false,
\t\t)
\t);`);

    helperBlocks.push(`/**
 * Detect whether FormaForge is active on this WordPress site.
 *
 * @return bool
 */
function ${fn}_is_formaforge_active() {
	return shortcode_exists( '${escapePhpSingleQuoted(ffShortcode)}' )
		|| class_exists( 'FormaForge' )
		|| defined( 'FORMAFORGE_VERSION' );
}

/**
 * Pass theme CSS variables and wrapper classes to FormaForge forms.
 */
function ${fn}_formaforge_form_classes( $classes ) {
	if ( ! is_array( $classes ) ) {
		$classes = array();
	}
	$classes[] = '${escapePhpSingleQuoted(ffPrefix)}-theme-form';
	$classes[] = '${escapePhpSingleQuoted(ffPrefix)}-style-${escapePhpSingleQuoted(ff.formStyle)}';
	return array_unique( $classes );
}
add_filter( 'formaforge_form_classes', '${fn}_formaforge_form_classes' );`);
  }

  const bodyClassAdditions: string[] = [];
  if (ss.enabled) bodyClassAdditions.push(`\t$classes[] = 'has-slidestudio-pro-support';`);
  if (ff.enabled) bodyClassAdditions.push(`\t$classes[] = 'has-formaforge-support';`);

  return `<?php
/**
 * Plugin compatibility layer for SlideStudio Pro and FormaForge.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Declare explicit theme support for enabled studio plugins.
 */
function ${fn}_register_plugin_support() {
${supportsBlocks.length > 0 ? supportsBlocks.join('\n\n') : '\t// No optional plugin integrations enabled in this build.'}
}
add_action( 'after_setup_theme', '${fn}_register_plugin_support', 15 );

/**
 * Add plugin-compatibility marker classes to <body> for clean CSS targeting.
 */
function ${fn}_plugin_body_classes( $classes ) {
${bodyClassAdditions.length > 0 ? bodyClassAdditions.join('\n') : '\treturn $classes;'}
${bodyClassAdditions.length > 0 ? '\treturn $classes;' : ''}
}
add_filter( 'body_class', '${fn}_plugin_body_classes' );

${helperBlocks.join('\n\n')}
`;
}

function buildPluginsCompatCss(bp: WordPressThemeBlueprint): string {
  const ss = bp.plugins.slideStudioPro;
  const rp = resolveRecentPostsConfig(bp.recentPostsConfig);
  const ff = bp.plugins.formaForge;

  const ssP = sanitizeCssClassPrefix(ss.cssPrefix, 'slidestudio');
  const ffP = sanitizeCssClassPrefix(ff.cssPrefix, 'formaforge');

  const sections: string[] = [
    `/*\n * Plugin Compatibility & Native Post Grid Stylesheet\n * Synchronized with ${sanitizeHeaderCommentText(bp.themeName)} CSS custom properties\n */`,
  ];

  if (ss.enabled) {
    sections.push(`/* === SlideStudio Pro === */
.${ssP}-container,
.slidestudio-pro {
  position: relative;
  width: 100%;
  overflow: hidden;
  border-radius: ${ss.heroHeightMode === 'full-bleed' ? '0' : 'var(--wp-radius)'};
  background-color: var(--wp-surface);
  border: ${ss.heroHeightMode === 'full-bleed' ? 'none' : '1px solid var(--wp-border)'};
}

.${ssP}-slide,
.slidestudio-pro .slide-item {
  position: relative;
  aspect-ratio: ${ss.aspectRatio};
  width: 100%;
  overflow: hidden;
}

.${ssP}-slide img,
.slidestudio-pro .slide-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.${ssP}-caption,
.slidestudio-pro .slide-caption {
  position: absolute;
  inset-inline: 0;
  bottom: 0;
  padding: clamp(1.25rem, 3vw, 2.5rem);
  background: linear-gradient(180deg, transparent 0%, rgba(15, 23, 42, 0.78) 100%);
  color: #ffffff;
}

.${ssP}-controls button,
.slidestudio-pro .slider-arrow {
  min-width: 44px;
  min-height: 44px;
  border-radius: var(--wp-radius-sm);
  border: 1px solid rgba(255, 255, 255, 0.25);
  background-color: rgba(15, 23, 42, 0.72);
  color: #ffffff;
  cursor: pointer;
  transition: background-color 150ms ease;
}

.${ssP}-controls button:hover,
.slidestudio-pro .slider-arrow:hover {
  background-color: var(--wp-primary);
}

.${ssP}-dots .is-active,
.slidestudio-pro .slider-dot.active {
  background-color: var(--wp-accent);
}`);
  }

  const pad =
    rp.cardDensity === 'airy'
      ? '1.75rem'
      : rp.cardDensity === 'compact'
        ? '1rem'
        : '1.35rem';
  const gap =
    rp.cardDensity === 'airy'
      ? '2.25rem'
      : rp.cardDensity === 'compact'
        ? '1.25rem'
        : '1.75rem';

  sections.push(`/* === Native WordPress Recent Posts & Archive Grid === */
.pf-recent-posts-grid {
  display: grid;
  grid-template-columns: repeat(var(--pf-post-cols, ${rp.columns}), minmax(0, 1fr));
  gap: ${gap};
}

.pf-recent-posts-grid--cols-2 { --pf-post-cols: 2; }
.pf-recent-posts-grid--cols-3 { --pf-post-cols: 3; }
.pf-recent-posts-grid--cols-4 { --pf-post-cols: 4; }

.pf-post-card {
  display: flex;
  flex-direction: column;
  background-color: var(--wp-surface);
  border: 1px solid var(--wp-border);
  border-radius: var(--wp-radius);
  overflow: hidden;
  transition: border-color 150ms ease, transform 150ms ease;
}

.pf-post-card:hover {
  border-color: var(--wp-primary);
}

.pf-post-card__media {
  aspect-ratio: 4 / 3;
  overflow: hidden;
  background-color: var(--wp-bg);
  display: block;
}

.pf-post-card__media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.pf-post-card__body {
  padding: ${pad};
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  flex: 1;
}

.pf-post-card__meta {
  font-size: 0.8125rem;
  color: var(--wp-muted);
}

.pf-pagination {
  margin-top: 2.5rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  justify-content: center;
}

.pf-pagination a,
.pf-pagination span {
  min-width: 44px;
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding-inline: 0.875rem;
  border-radius: var(--wp-radius-sm);
  border: 1px solid var(--wp-border);
  color: var(--wp-ink);
  text-decoration: none;
}

.pf-pagination .current {
  background-color: var(--wp-primary);
  border-color: var(--wp-primary);
  color: #ffffff;
}

@media (max-width: 1024px) {
  .pf-recent-posts-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .pf-recent-posts-grid {
    grid-template-columns: 1fr;
  }
}`);

  if (ff.enabled) {
    const inputBg =
      ff.formStyle === 'filled'
        ? 'color-mix(in srgb, var(--wp-ink) 5%, var(--wp-surface))'
        : 'var(--wp-surface)';
    const inputBorder =
      ff.formStyle === 'underline'
        ? 'border: 0; border-bottom: 1px solid var(--wp-border); border-radius: 0;'
        : 'border: 1px solid var(--wp-border); border-radius: var(--wp-radius-sm);';

    sections.push(`/* === FormaForge === */
.${ffP}-form,
.formaforge-form {
  display: grid;
  gap: 1.25rem;
  background-color: var(--wp-surface);
  border: 1px solid var(--wp-border);
  border-radius: var(--wp-radius);
  padding: clamp(1.5rem, 3.5vw, 2.5rem);
}

.${ffP}-field,
.formaforge-field {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.${ffP}-label,
.formaforge-field label {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--wp-ink);
}

.${ffP}-input,
.${ffP}-select,
.${ffP}-textarea,
.formaforge-form input[type="text"],
.formaforge-form input[type="email"],
.formaforge-form select,
.formaforge-form textarea {
  width: 100%;
  min-height: 44px;
  padding: 0.7rem 0.9rem;
  font-family: var(--wp-font-body);
  font-size: 0.9375rem;
  color: var(--wp-ink);
  background-color: ${inputBg};
  ${inputBorder}
  transition: border-color 150ms ease, box-shadow 150ms ease;
}

.${ffP}-input:focus,
.${ffP}-select:focus,
.${ffP}-textarea:focus,
.formaforge-form input:focus,
.formaforge-form select:focus,
.formaforge-form textarea:focus {
  border-color: var(--wp-primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--wp-primary) 18%, transparent);
  outline: none;
}

.${ffP}-error,
.formaforge-error-message {
  font-size: 0.8125rem;
  color: #dc2626;
  font-weight: 500;
}

.${ffP}-submit,
.formaforge-form button[type="submit"] {
  min-height: 46px;
  padding: 0.75rem 1.75rem;
  background-color: var(--wp-primary);
  color: #ffffff;
  border: 0;
  border-radius: var(--wp-radius-sm);
  font-family: var(--wp-font-body);
  font-size: 0.9375rem;
  font-weight: 600;
  cursor: pointer;
}

.${ffP}-submit:hover,
.formaforge-form button[type="submit"]:hover {
  filter: brightness(1.08);
}${
      ff.enableMultiStepStyles
        ? `

.${ffP}-steps,
.formaforge-progress {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1.5rem;
  font-size: 0.8125rem;
  color: var(--wp-muted);
}

.${ffP}-step--active,
.formaforge-progress .is-current {
  color: var(--wp-primary);
  font-weight: 600;
}`
        : ''
    }`);
  }

  return `${sections.join('\n\n')}\n`;
}

function buildHeaderPhp(
  bp: WordPressThemeBlueprint,
  logoAsset?: BundledLogoAsset | null,
): string {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const fn = sanitizePhpPrefix(slug);

  const hookBefore = bp.ecosystem.themeSystems.themeHookBridge
    ? `if ( function_exists( '${fn}_do_header_before_hooks' ) ) { ${fn}_do_header_before_hooks(); }`
    : '';
  const hookAfter = bp.ecosystem.themeSystems.themeHookBridge
    ? `if ( function_exists( '${fn}_do_header_after_hooks' ) ) { ${fn}_do_header_after_hooks(); }`
    : '';

  const htmlThemeAttr =
    bp.darkMode.strategy === 'default-dark' ? ' data-theme="dark"' : '';

  const darkModeBootScript =
    bp.darkMode.strategy !== 'off'
      ? `\t<script>
\t(function(){try{var m=localStorage.getItem('pf-theme-mode');if(m==='dark'||m==='light'){document.documentElement.setAttribute('data-theme',m);}}catch(e){}})();
\t</script>\n`
      : '';

  const headerCfg = resolveHeaderHeightConfig(bp.chrome);
  const brandLogoCfg = resolveBrandLogoConfig(bp.chrome);
  const megaMobile = resolveMegaMenuMobileSettings(bp.megaMenu);

  const announcementMarkup = bp.chrome.showAnnouncementBar
    ? `\t<div class="pf-announcement-bar" role="region" aria-label="<?php esc_attr_e( 'Announcement', '${slug}' ); ?>">
\t\t<?php echo esc_html( '${escapePhpSingleQuoted(bp.chrome.announcementText)}' ); ?>
\t</div>\n`
    : '';

  const bundledLogoBranch = logoAsset
    ? `\t\t\t\t\t<a class="site-branding__link" href="<?php echo esc_url( home_url( '/' ) ); ?>" rel="home">
\t\t\t\t\t\t<img class="site-branding__logo" src="<?php echo esc_url( get_template_directory_uri() . '/${escapePhpSingleQuoted(logoAsset.relativePath)}' ); ?>" alt="<?php echo esc_attr( get_bloginfo( 'name' ) ); ?>" style="max-height:${logoAsset.maxHeightPx}px;width:auto;" />
\t\t\t\t\t\t<?php if ( $pf_show_tagline && '' !== $pf_site_tagline ) : ?>
\t\t\t\t\t\t\t<span class="site-branding__tagline"><?php echo esc_html( $pf_site_tagline ); ?></span>
\t\t\t\t\t\t<?php endif; ?>
\t\t\t\t\t</a>`
    : `\t\t\t\t\t<a class="site-branding__link site-branding__link--monogram" href="<?php echo esc_url( home_url( '/' ) ); ?>" rel="home">
\t\t\t\t\t\t<span class="site-branding__monogram" aria-hidden="true"><?php echo esc_html( function_exists( '${fn}_get_brand_monogram' ) ? ${fn}_get_brand_monogram() : strtoupper( substr( get_bloginfo( 'name' ), 0, 2 ) ) ); ?></span>
\t\t\t\t\t\t<span class="site-branding__text-stack">
\t\t\t\t\t\t\t<span class="site-branding__title"><?php bloginfo( 'name' ); ?></span>
\t\t\t\t\t\t\t<?php if ( $pf_show_tagline && '' !== $pf_site_tagline ) : ?>
\t\t\t\t\t\t\t\t<span class="site-branding__tagline"><?php echo esc_html( $pf_site_tagline ); ?></span>
\t\t\t\t\t\t\t<?php endif; ?>
\t\t\t\t\t\t</span>
\t\t\t\t\t</a>`;

  const headerWidgets = resolveEffectiveHeaderWidgets(
    bp.chrome,
    bp.navItems,
    bp.darkMode.strategy !== 'off',
  );

  const renderPhpHeaderWidget = (widget: HeaderWidgetItem): string => {
    switch (widget.type) {
      case 'brand':
        return `\t\t\t<div class="site-branding" data-pf-header-logo="true">
\t\t\t\t<?php
\t\t\t\t$pf_logo_mode    = get_theme_mod( '${fn}_logo_display_mode', '${brandLogoCfg.logoDisplayMode}' );
\t\t\t\t$pf_show_tagline = (bool) get_theme_mod( '${fn}_show_site_tagline', ${brandLogoCfg.showSiteTagline ? 'true' : 'false'} );
\t\t\t\t$pf_site_tagline = trim( (string) get_bloginfo( 'description' ) );
\t\t\t\tif ( 'text-only' === $pf_logo_mode ) :
\t\t\t\t\t?>
\t\t\t\t\t<a class="site-branding__link site-branding__link--text-only" href="<?php echo esc_url( home_url( '/' ) ); ?>" rel="home">
\t\t\t\t\t\t<span class="site-branding__text-stack">
\t\t\t\t\t\t\t<span class="site-branding__title"><?php bloginfo( 'name' ); ?></span>
\t\t\t\t\t\t\t<?php if ( $pf_show_tagline && '' !== $pf_site_tagline ) : ?>
\t\t\t\t\t\t\t\t<span class="site-branding__tagline"><?php echo esc_html( $pf_site_tagline ); ?></span>
\t\t\t\t\t\t\t<?php endif; ?>
\t\t\t\t\t\t</span>
\t\t\t\t\t</a>
\t\t\t\t<?php elseif ( has_custom_logo() ) : ?>
\t\t\t\t\t<?php the_custom_logo(); ?>
\t\t\t\t\t<?php if ( $pf_show_tagline && '' !== $pf_site_tagline ) : ?>
\t\t\t\t\t\t<span class="site-branding__tagline"><?php echo esc_html( $pf_site_tagline ); ?></span>
\t\t\t\t\t<?php endif; ?>
\t\t\t\t<?php else : ?>
${bundledLogoBranch}
\t\t\t\t<?php endif; ?>
\t\t\t</div>`;
      case 'nav-menu': {
        const items = widget.items && widget.items.length > 0 ? widget.items : bp.navItems;
        const resolveNavPhpUrl = (label: string): string => {
          const lower = label.toLowerCase().trim();
          if (lower === 'home') return `function_exists( '${fn}_get_page_url' ) ? ${fn}_get_page_url( 'home' ) : home_url( '/' )`;
          if (lower.includes('blog') || lower.includes('journal') || lower.includes('news') || lower.includes('article')) {
            return `function_exists( '${fn}_get_page_url' ) ? ${fn}_get_page_url( 'blog' ) : home_url( '/blog/' )`;
          }
          if (lower.includes('contact')) {
            return `function_exists( '${fn}_get_page_url' ) ? ${fn}_get_page_url( 'contact' ) : home_url( '/contact-us/' )`;
          }
          if (lower.includes('shop') || lower.includes('store')) {
            return `function_exists( '${fn}_get_page_url' ) ? ${fn}_get_page_url( 'shop' ) : home_url( '/shop/' )`;
          }
          if (lower.includes('course') || lower.includes('academy')) {
            return `function_exists( '${fn}_get_page_url' ) ? ${fn}_get_page_url( 'courses' ) : home_url( '/courses/' )`;
          }
          return `home_url( '/#${sanitizeSlug(label, 'section')}' )`;
        };
        const navFallback = items
          .map(
            (label) =>
              `\t\t\t\t\t\t<li><a href="<?php echo esc_url( ${resolveNavPhpUrl(label)} ); ?>">${escapeHtml(label)}</a></li>`,
          )
          .join('\n');
        const navClass =
          widget.styleVariant === 'underline'
            ? 'primary-navigation primary-navigation--underline'
            : 'primary-navigation';
        const wpOverlayFooterItems: string[] = [];
        if (bp.chrome.showHeaderSearch) {
          wpOverlayFooterItems.push(
            `\t\t\t\t\t<a class="pf-mobile-overlay-action" href="<?php echo esc_url( home_url( '/?s=' ) ); ?>"><?php esc_html_e( 'Search', '${slug}' ); ?></a>`,
          );
        }
        if (bp.ecosystem.woocommerce.enabled && bp.chrome.showHeaderCart) {
          wpOverlayFooterItems.push(
            `\t\t\t\t\t<?php if ( function_exists( 'wc_get_cart_url' ) ) : ?>\n\t\t\t\t\t\t<a class="pf-mobile-overlay-action" href="<?php echo esc_url( wc_get_cart_url() ); ?>"><?php esc_html_e( 'Cart', '${slug}' ); ?></a>\n\t\t\t\t\t<?php endif; ?>`,
          );
        }
        if (bp.darkMode.strategy !== 'off') {
          wpOverlayFooterItems.push(
            `\t\t\t\t\t<button type="button" class="pf-mobile-overlay-action pf-theme-toggle" data-label-light="<?php esc_attr_e( 'Switch to Light Mode', '${slug}' ); ?>" data-label-dark="<?php esc_attr_e( 'Switch to Dark Mode', '${slug}' ); ?>" aria-pressed="${bp.darkMode.strategy === 'default-dark' ? 'true' : 'false'}" aria-label="<?php esc_attr_e( 'Toggle color mode', '${slug}' ); ?>"><?php esc_html_e( 'Theme', '${slug}' ); ?></button>`,
          );
        }
        const wpOverlayFooterMarkup =
          wpOverlayFooterItems.length > 0
            ? `\n\t\t\t\t<div class="pf-mobile-overlay-footer">\n${wpOverlayFooterItems.join('\n')}\n\t\t\t\t</div>`
            : '';

        return `\t\t\t<button
\t\t\t\ttype="button"
\t\t\t\tclass="menu-toggle pf-mobile-menu-toggle"
\t\t\t\taria-controls="primary-navigation"
\t\t\t\taria-expanded="false"
\t\t\t\taria-label="<?php esc_attr_e( 'Open navigation menu', '${slug}' ); ?>"
\t\t\t>
\t\t\t\t<svg class="pf-mobile-menu-toggle__icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
\t\t\t\t<span class="pf-mobile-menu-toggle__label"><?php esc_html_e( 'Menu', '${slug}' ); ?></span>
\t\t\t</button>
\t\t\t<nav id="primary-navigation" class="${navClass}" data-mobile-breakpoint="<?php echo esc_attr( function_exists( '${fn}_get_mega_menu_mobile_breakpoint' ) ? ${fn}_get_mega_menu_mobile_breakpoint() : ${megaMobile.mobileBreakpointPx} ); ?>" aria-label="<?php esc_attr_e( 'Primary Navigation', '${slug}' ); ?>">
\t\t\t\t<div class="pf-mobile-overlay-header">
\t\t\t\t\t<a class="pf-mobile-overlay-brand" href="<?php echo esc_url( home_url( '/' ) ); ?>" rel="home"><?php bloginfo( 'name' ); ?></a>
\t\t\t\t\t<button
\t\t\t\t\t\ttype="button"
\t\t\t\t\t\tclass="pf-mobile-menu-close"
\t\t\t\t\t\taria-controls="primary-navigation"
\t\t\t\t\t\taria-label="<?php esc_attr_e( 'Close navigation menu', '${slug}' ); ?>"
\t\t\t\t\t>
\t\t\t\t\t\t<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
\t\t\t\t\t</button>
\t\t\t\t</div>
\t\t\t\t<div class="pf-mobile-overlay-body">
\t\t\t\t\t<?php
\t\t\t\t\tif ( has_nav_menu( 'primary' ) ) {
\t\t\t\t\t\twp_nav_menu(
\t\t\t\t\t\t\tarray(
\t\t\t\t\t\t\t\t'theme_location' => 'primary',
\t\t\t\t\t\t\t\t'container'      => false,
\t\t\t\t\t\t\t\t'depth'          => 3,
\t\t\t\t\t\t\t)
\t\t\t\t\t\t);
\t\t\t\t\t} else {
\t\t\t\t\t\t?>
\t\t\t\t\t\t<ul>
${navFallback}
\t\t\t\t\t\t</ul>
\t\t\t\t\t\t<?php
\t\t\t\t\t}
\t\t\t\t\t?>
\t\t\t\t</div>${wpOverlayFooterMarkup}
\t\t\t</nav>`;
      }
      case 'cta-button': {
        const safeUrl = escapePhpSingleQuoted(sanitizeWidgetUrl(widget.url, '#contact'));
        const safeLabel = escapePhpSingleQuoted(widget.label || 'Get Started');
        const cls =
          widget.styleVariant === 'outline'
            ? 'site-header__cta site-header__cta--outline'
            : 'site-header__cta';
        return `\t\t\t<a class="${cls}" data-pf-header-utility="true" href="<?php echo esc_url( '${safeUrl}' ); ?>"><?php echo esc_html( '${safeLabel}' ); ?></a>`;
      }
      case 'search': {
        if (widget.styleVariant === 'inline') {
          return `\t\t\t<div class="site-header__search-inline" data-pf-header-utility="true"><?php get_search_form(); ?></div>`;
        }
        const safeLabel = escapePhpSingleQuoted(widget.label || 'Search');
        return `\t\t\t<a class="site-header__icon-btn" data-pf-header-utility="true" href="<?php echo esc_url( home_url( '/?s=' ) ); ?>" aria-label="<?php esc_attr_e( 'Search site', '${slug}' ); ?>"><?php echo esc_html( '${safeLabel}' ); ?></a>`;
      }
      case 'cart': {
        const safeLabel = escapePhpSingleQuoted(widget.label || 'Cart');
        return `\t\t\t<?php if ( function_exists( 'wc_get_cart_url' ) ) : ?>
\t\t\t\t<a class="site-header__icon-btn" data-pf-header-utility="true" href="<?php echo esc_url( wc_get_cart_url() ); ?>" aria-label="<?php esc_attr_e( 'Shopping cart', '${slug}' ); ?>"><?php echo esc_html( '${safeLabel}' ); ?></a>
\t\t\t<?php endif; ?>`;
      }
      case 'dark-toggle':
        return `\t\t\t<button type="button" class="site-header__icon-btn pf-theme-toggle" data-pf-header-utility="true" aria-pressed="${bp.darkMode.strategy === 'default-dark' ? 'true' : 'false'}" aria-label="<?php esc_attr_e( 'Toggle color mode', '${slug}' ); ?>"><?php esc_html_e( 'Theme', '${slug}' ); ?></button>`;
      case 'social-links': {
        const channels =
          widget.items && widget.items.length > 0 ? widget.items : ['Instagram', 'LinkedIn'];
        return `\t\t\t<div class="site-header__social" data-pf-header-utility="true" aria-label="<?php esc_attr_e( 'Social Links', '${slug}' ); ?>">
${channels.map((ch) => `\t\t\t\t<a href="#contact">${escapeHtml(ch)}</a>`).join('\n')}
\t\t\t</div>`;
      }
      case 'contact-info': {
        const safeUrl = escapePhpSingleQuoted(sanitizeWidgetUrl(widget.url, '#contact'));
        const safeLabel = escapePhpSingleQuoted(widget.label || 'hello@studio.example');
        return `\t\t\t<a class="site-header__contact" data-pf-header-utility="true" href="<?php echo esc_url( '${safeUrl}' ); ?>"><?php echo esc_html( '${safeLabel}' ); ?></a>`;
      }
      case 'custom-slot': {
        const shortcode = (widget.shortcode || '').trim();
        if (shortcode.startsWith('[') && shortcode.endsWith(']')) {
          return `\t\t\t<div class="site-header__custom-slot" data-pf-header-utility="true"><?php echo do_shortcode( '${escapePhpSingleQuoted(shortcode)}' ); ?></div>`;
        }
        return `\t\t\t<span class="site-header__custom-slot" data-pf-header-utility="true"><?php echo esc_html( '${escapePhpSingleQuoted(widget.label || 'Header Widget Slot')}' ); ?></span>`;
      }
    }
  };

  const zones: Record<HeaderWidgetZone, HeaderWidgetItem[]> = {
    left: headerWidgets.filter((w) => w.zone === 'left'),
    center: headerWidgets.filter((w) => w.zone === 'center'),
    right: headerWidgets.filter((w) => w.zone === 'right'),
  };

  const activeZoneCount = (['left', 'center', 'right'] as HeaderWidgetZone[]).filter(
    (z) => zones[z].length > 0,
  ).length;
  const useThreeZones =
    bp.chrome.headerLayout === 'split' ||
    (bp.chrome.headerLayout !== 'center' && activeZoneCount === 3);

  const layoutClass =
    bp.chrome.headerLayout === 'center'
      ? ' site-header__inner--center'
      : useThreeZones
        ? ' site-header__inner--zones3'
        : '';

  const zoneBlocks = (['left', 'center', 'right'] as HeaderWidgetZone[])
    .map((zone) => {
      const items = zones[zone];
      const sidebarId = `header-${zone}`;
      if (!useThreeZones && items.length === 0) {
        return `\t\t<?php if ( is_active_sidebar( '${sidebarId}' ) ) : ?>
\t\t\t<div class="site-header__zone site-header__zone--${zone}">
\t\t\t\t<?php dynamic_sidebar( '${sidebarId}' ); ?>
\t\t\t</div>
\t\t<?php endif; ?>`;
      }
      const fallbackWidgetsPhp = items.map(renderPhpHeaderWidget).join('\n');
      return `\t\t<div class="site-header__zone site-header__zone--${zone}">
\t\t\t<?php if ( is_active_sidebar( '${sidebarId}' ) ) : ?>
\t\t\t\t<?php dynamic_sidebar( '${sidebarId}' ); ?>
\t\t\t<?php else : ?>
${fallbackWidgetsPhp || '\t\t\t\t<!-- Empty header zone -->'}
\t\t\t<?php endif; ?>
\t\t</div>`;
    })
    .join('\n');

  return `<?php
/**
 * Site header template with Widgetized Header Zones (header-left, header-center, header-right),
 * Elementor Pro Theme Builder, and universal hook bridge support.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
?><!doctype html>
<html <?php language_attributes(); ?>${htmlThemeAttr}>
<head>
	<meta charset="<?php bloginfo( 'charset' ); ?>">
	<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${darkModeBootScript}	<?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>
<a class="screen-reader-text" href="#primary-content"><?php esc_html_e( 'Skip to content', '${slug}' ); ?></a>
<?php ${hookBefore} ?>

<?php
$pf_hide_header      = function_exists( '${fn}_is_element_disabled' ) && ${fn}_is_element_disabled( 'header' );
$pf_header_rows      = function_exists( '${fn}_get_header_builder_rows' ) ? ${fn}_get_header_builder_rows() : array( 'top' => false, 'main' => true, 'bottom' => false );
$pf_scroll_behavior  = get_theme_mod( '${fn}_header_scroll_behavior', '${headerCfg.scrollBehavior}' );
if ( ! $pf_hide_header && ( ! function_exists( 'elementor_theme_do_location' ) || ! elementor_theme_do_location( 'header' ) ) ) : ?>
<header id="masthead" class="site-header" role="banner" data-scroll-behavior="<?php echo esc_attr( $pf_scroll_behavior ); ?>" data-hide-announcement="${headerCfg.hideOnScroll.announcementBar ? 'true' : 'false'}" data-hide-rows="${headerCfg.hideOnScroll.secondaryRows ? 'true' : 'false'}" data-hide-utilities="${headerCfg.hideOnScroll.utilities ? 'true' : 'false'}" data-hide-logo="${headerCfg.hideOnScroll.logo ? 'true' : 'false'}">
${announcementMarkup}	<?php if ( ! empty( $pf_header_rows['top'] ) && is_active_sidebar( 'header-top-row' ) ) : ?>
		<div class="site-header-row site-top-header-wrap">
			<div class="pf-container"><?php dynamic_sidebar( 'header-top-row' ); ?></div>
		</div>
	<?php endif; ?>
	<?php if ( ! empty( $pf_header_rows['main'] ) ) : ?>
		<div class="site-header-row site-main-header-wrap">
			<div class="pf-container site-header__inner${layoutClass}">
${zoneBlocks}
			</div>
		</div>
	<?php endif; ?>
	<?php if ( ! empty( $pf_header_rows['bottom'] ) && is_active_sidebar( 'header-bottom-row' ) ) : ?>
		<div class="site-header-row site-bottom-header-wrap">
			<div class="pf-container"><?php dynamic_sidebar( 'header-bottom-row' ); ?></div>
		</div>
	<?php endif; ?>
</header>
<?php endif; ?>
<?php ${hookAfter} ?>
`;
}

function buildFooterPhp(bp: WordPressThemeBlueprint): string {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const fn = sanitizePhpPrefix(slug);
  const tagline = escapePhpSingleQuoted(bp.footerTagline);
  const hookBefore = bp.ecosystem.themeSystems.themeHookBridge
    ? `if ( function_exists( '${fn}_do_footer_before_hooks' ) ) { ${fn}_do_footer_before_hooks(); }`
    : '';
  const hookAfter = bp.ecosystem.themeSystems.themeHookBridge
    ? `if ( function_exists( '${fn}_do_footer_after_hooks' ) ) { ${fn}_do_footer_after_hooks(); }`
    : '';

  const footerWidgets = resolveEffectiveFooterWidgets(bp.chrome, bp.navItems);

  const renderPhpFooterWidget = (widget: FooterWidgetItem): string => {
    switch (widget.type) {
      case 'brand-bio': {
        const bioText = escapePhpSingleQuoted(widget.text || bp.footerTagline);
        return `\t\t\t\t\t<section class="site-footer__widget">
\t\t\t\t\t\t<h3 class="site-footer__heading"><?php bloginfo( 'name' ); ?></h3>
\t\t\t\t\t\t<p style="margin:0;"><?php echo esc_html( '${bioText}' ); ?></p>
\t\t\t\t\t</section>`;
      }
      case 'link-list': {
        const heading = escapePhpSingleQuoted(widget.title || 'Explore');
        const links =
          widget.links && widget.links.length > 0
            ? widget.links
            : bp.navItems.slice(0, 4).map((label) => ({
                label,
                url: `#${sanitizeSlug(label, 'section')}`,
              }));
        return `\t\t\t\t\t<section class="site-footer__widget">
\t\t\t\t\t\t<h3 class="site-footer__heading"><?php echo esc_html( '${heading}' ); ?></h3>
\t\t\t\t\t\t<ul class="site-footer__links">
${links
  .map(
    (link) =>
      `\t\t\t\t\t\t\t<li><a href="<?php echo esc_url( '${escapePhpSingleQuoted(sanitizeWidgetUrl(link.url, '#preview-top'))}' ); ?>"><?php echo esc_html( '${escapePhpSingleQuoted(link.label)}' ); ?></a></li>`,
  )
  .join('\n')}
\t\t\t\t\t\t</ul>
\t\t\t\t\t</section>`;
      }
      case 'newsletter': {
        const heading = escapePhpSingleQuoted(widget.title || 'Newsletter');
        const copy = widget.text
          ? `\n\t\t\t\t\t\t<p style="margin:0;"><?php echo esc_html( '${escapePhpSingleQuoted(widget.text)}' ); ?></p>`
          : '';
        const placeholder = escapePhpSingleQuoted(widget.placeholder || 'Subscribe for updates...');
        const btnLabel = escapePhpSingleQuoted(widget.buttonLabel || 'Subscribe');
        const inputId = `${fn}_${sanitizePhpPrefix(widget.id)}_email`;
        return `\t\t\t\t\t<section class="site-footer__widget">
\t\t\t\t\t\t<h3 class="site-footer__heading"><?php echo esc_html( '${heading}' ); ?></h3>${copy}
\t\t\t\t\t\t<form class="site-footer__newsletter" method="post" action="#contact">
\t\t\t\t\t\t\t<label for="${inputId}" class="screen-reader-text"><?php esc_html_e( 'Email address', '${slug}' ); ?></label>
\t\t\t\t\t\t\t<input id="${inputId}" type="email" name="email" placeholder="<?php echo esc_attr( '${placeholder}' ); ?>" required />
\t\t\t\t\t\t\t<button type="submit" class="pf-btn pf-btn--primary"><?php echo esc_html( '${btnLabel}' ); ?></button>
\t\t\t\t\t\t</form>
\t\t\t\t\t</section>`;
      }
      case 'contact-card': {
        const heading = escapePhpSingleQuoted(widget.title || 'Contact');
        const rows: string[] = [];
        if (widget.email) {
          const email = escapePhpSingleQuoted(widget.email);
          rows.push(
            `\t\t\t\t\t\t\t<li><a href="mailto:<?php echo esc_attr( '${email}' ); ?>"><?php echo esc_html( '${email}' ); ?></a></li>`,
          );
        }
        if (widget.phone) {
          const phone = escapePhpSingleQuoted(widget.phone);
          const phoneHref = escapePhpSingleQuoted(widget.phone.replace(/[^0-9+]/g, ''));
          rows.push(
            `\t\t\t\t\t\t\t<li><a href="tel:<?php echo esc_attr( '${phoneHref}' ); ?>"><?php echo esc_html( '${phone}' ); ?></a></li>`,
          );
        }
        if (widget.address) {
          rows.push(
            `\t\t\t\t\t\t\t<li><?php echo esc_html( '${escapePhpSingleQuoted(widget.address)}' ); ?></li>`,
          );
        }
        return `\t\t\t\t\t<section class="site-footer__widget">
\t\t\t\t\t\t<h3 class="site-footer__heading"><?php echo esc_html( '${heading}' ); ?></h3>
\t\t\t\t\t\t<ul class="site-footer__contact">
${rows.join('\n')}
\t\t\t\t\t\t</ul>
\t\t\t\t\t</section>`;
      }
      case 'social-links': {
        const heading = escapePhpSingleQuoted(widget.title || 'Follow Us');
        const channels =
          widget.socialChannels && widget.socialChannels.length > 0
            ? widget.socialChannels
            : ['Instagram', 'LinkedIn', 'X'];
        return `\t\t\t\t\t<section class="site-footer__widget">
\t\t\t\t\t\t<h3 class="site-footer__heading"><?php echo esc_html( '${heading}' ); ?></h3>
\t\t\t\t\t\t<div class="site-footer__social">
${channels.map((ch) => `\t\t\t\t\t\t\t<a href="#contact"><?php echo esc_html( '${escapePhpSingleQuoted(ch)}' ); ?></a>`).join('\n')}
\t\t\t\t\t\t</div>
\t\t\t\t\t</section>`;
      }
      case 'cta-card': {
        const heading = escapePhpSingleQuoted(widget.title || 'Start a Project');
        const copy = widget.text
          ? `\n\t\t\t\t\t\t<p style="margin:0 0 0.75rem;"><?php echo esc_html( '${escapePhpSingleQuoted(widget.text)}' ); ?></p>`
          : '';
        const btnLabel = escapePhpSingleQuoted(widget.buttonLabel || 'Get in Touch');
        const btnUrl = escapePhpSingleQuoted(sanitizeWidgetUrl(widget.buttonUrl, '#contact'));
        return `\t\t\t\t\t<section class="site-footer__widget site-footer__cta-card">
\t\t\t\t\t\t<h3 class="site-footer__heading"><?php echo esc_html( '${heading}' ); ?></h3>${copy}
\t\t\t\t\t\t<a class="pf-btn pf-btn--primary" href="<?php echo esc_url( '${btnUrl}' ); ?>"><?php echo esc_html( '${btnLabel}' ); ?></a>
\t\t\t\t\t</section>`;
      }
      case 'recent-posts': {
        const heading = escapePhpSingleQuoted(widget.title || 'Latest Posts');
        const count = widget.postCount ?? 3;
        return `\t\t\t\t\t<section class="site-footer__widget">
\t\t\t\t\t\t<h3 class="site-footer__heading"><?php echo esc_html( '${heading}' ); ?></h3>
\t\t\t\t\t\t<ul class="site-footer__recent-posts">
\t\t\t\t\t\t\t<?php
\t\t\t\t\t\t\t$pf_recent = wp_get_recent_posts( array( 'numberposts' => ${count}, 'post_status' => 'publish' ) );
\t\t\t\t\t\t\tif ( ! empty( $pf_recent ) ) :
\t\t\t\t\t\t\t\tforeach ( $pf_recent as $pf_post ) :
\t\t\t\t\t\t\t\t\t?>
\t\t\t\t\t\t\t\t\t<li><a href="<?php echo esc_url( get_permalink( $pf_post['ID'] ) ); ?>"><?php echo esc_html( $pf_post['post_title'] ); ?></a></li>
\t\t\t\t\t\t\t\t\t<?php
\t\t\t\t\t\t\t\tendforeach;
\t\t\t\t\t\t\t\twp_reset_postdata();
\t\t\t\t\t\t\telse :
\t\t\t\t\t\t\t\t?>
\t\t\t\t\t\t\t\t<li><?php esc_html_e( 'Publish posts to display them here.', '${slug}' ); ?></li>
\t\t\t\t\t\t\t<?php endif; ?>
\t\t\t\t\t\t</ul>
\t\t\t\t\t</section>`;
      }
      case 'custom-widget': {
        const heading = escapePhpSingleQuoted(widget.title || 'Custom Widget');
        const copy = widget.text
          ? `\n\t\t\t\t\t\t<p style="margin:0;"><?php echo esc_html( '${escapePhpSingleQuoted(widget.text)}' ); ?></p>`
          : '';
        const sc = (widget.shortcode || '').trim();
        const scOut =
          sc.startsWith('[') && sc.endsWith(']')
            ? `\n\t\t\t\t\t\t<div><?php echo do_shortcode( '${escapePhpSingleQuoted(sc)}' ); ?></div>`
            : '';
        return `\t\t\t\t\t<section class="site-footer__widget">
\t\t\t\t\t\t<h3 class="site-footer__heading"><?php echo esc_html( '${heading}' ); ?></h3>${copy}${scOut}
\t\t\t\t\t</section>`;
      }
    }
  };

  const footerColBlocks: string[] = [];
  for (let col = 1; col <= bp.chrome.footerColumns; col += 1) {
    const colWidgets = footerWidgets.filter((w) => w.column === col);
    const fallbackMarkup =
      colWidgets.length > 0
        ? colWidgets.map(renderPhpFooterWidget).join('\n')
        : `\t\t\t\t\t<section class="site-footer__widget">
\t\t\t\t\t\t<h3 class="site-footer__heading"><?php bloginfo( 'name' ); ?></h3>
\t\t\t\t\t\t<p style="margin:0;"><?php echo esc_html( '${tagline}' ); ?></p>
\t\t\t\t\t</section>`;

    footerColBlocks.push(`\t\t\t<div class="site-footer__col">
\t\t\t\t<?php if ( is_active_sidebar( 'footer-${col}' ) ) : ?>
\t\t\t\t\t<?php dynamic_sidebar( 'footer-${col}' ); ?>
\t\t\t\t<?php else : ?>
${fallbackMarkup}
\t\t\t\t<?php endif; ?>
\t\t\t</div>`);
  }

  return `<?php
/**
 * Site footer template with Widgetized Footer Columns (footer-1..${bp.chrome.footerColumns}),
 * Elementor Pro Theme Builder, and universal hook bridge support.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
?>
<?php ${hookBefore} ?>
<?php
$pf_hide_footer = function_exists( '${fn}_is_element_disabled' ) && ${fn}_is_element_disabled( 'footer' );
$pf_footer_rows = function_exists( '${fn}_get_footer_builder_rows' ) ? ${fn}_get_footer_builder_rows() : array( 'top' => false, 'middle' => true, 'bottom' => true );
if ( ! $pf_hide_footer && ( ! function_exists( 'elementor_theme_do_location' ) || ! elementor_theme_do_location( 'footer' ) ) ) : ?>
<footer id="colophon" class="site-footer" role="contentinfo">
	<?php if ( ! empty( $pf_footer_rows['top'] ) && is_active_sidebar( 'footer-top-row' ) ) : ?>
		<div class="site-footer-row site-top-footer-wrap">
			<div class="pf-container"><?php dynamic_sidebar( 'footer-top-row' ); ?></div>
		</div>
	<?php endif; ?>
	<?php if ( ! empty( $pf_footer_rows['middle'] ) ) : ?>
		<div class="site-footer-row site-middle-footer-wrap">
			<div class="pf-container">
				<?php if ( function_exists( '${fn}_do_before_footer_content' ) ) { ${fn}_do_before_footer_content(); } ?>
				<div class="site-footer__grid">
${footerColBlocks.join('\n')}
				</div>
				<?php if ( function_exists( '${fn}_do_after_footer_content' ) ) { ${fn}_do_after_footer_content(); } ?>
			</div>
		</div>
	<?php endif; ?>
	<?php if ( ! empty( $pf_footer_rows['bottom'] ) ) : ?>
		<div class="site-footer-row site-bottom-footer-wrap">
			<div class="pf-container">
				<div class="site-footer__bottom">
			<p style="margin:0;">
				&copy; <?php echo esc_html( gmdate( 'Y' ) ); ?> <?php bloginfo( 'name' ); ?>
			</p>
			<?php if ( has_nav_menu( 'footer' ) ) : ?>
				<nav aria-label="<?php esc_attr_e( 'Footer Navigation', '${slug}' ); ?>">
					<?php
					wp_nav_menu(
						array(
							'theme_location' => 'footer',
							'container'      => false,
							'depth'          => 1,
						)
					);
					?>
				</nav>
			<?php endif; ?>
				</div>
			</div>
		</div>
	<?php endif; ?>
</footer>
<?php endif; ?>
<?php ${hookAfter} ?>

<?php wp_footer(); ?>
</body>
</html>
`;
}

function buildHeroSlideStudioPhp(
  bp: WordPressThemeBlueprint,
  heroAsset?: BundledHeroImageAsset | null,
): string {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const fn = sanitizePhpPrefix(slug);
  const ss = bp.plugins.slideStudioPro;
  const shortcode = sanitizeShortcodeTag(ss.shortcodeTag, 'slidestudio_pro');
  const ssP = sanitizeCssClassPrefix(ss.cssPrefix, 'slidestudio');
  const fallbackHeroHtml = heroAsset
    ? `\t\t\t\t\t\t\t<img src="<?php echo esc_url( get_template_directory_uri() . '/${escapePhpSingleQuoted(heroAsset.relativePath)}' ); ?>" alt="<?php echo esc_attr( '${escapePhpSingleQuoted(bp.themeName)}' ); ?>" style="width:100%;height:100%;object-fit:cover;display:block;" />`
    : `\t\t\t\t\t\t\t<div style="width:100%;height:100%;min-height:220px;display:flex;align-items:flex-end;padding:2rem;background:linear-gradient(135deg, color-mix(in srgb, var(--wp-primary) 88%, #0f172a) 0%, #0f172a 100%);color:#ffffff;">
\t\t\t\t\t\t\t\t<div>
\t\t\t\t\t\t\t\t\t<p style="margin:0 0 0.25rem;font-size:0.8125rem;opacity:0.85;">SlideStudio Pro Region</p>
\t\t\t\t\t\t\t\t\t<p style="margin:0;font-weight:600;"><?php echo esc_html( '[${escapePhpSingleQuoted(shortcode)} id="hero"]' ); ?></p>
\t\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t</div>`;

  return `<?php
/**
 * Hero template part with native SlideStudio Pro integration.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
?>
<section class="pf-section" aria-label="<?php esc_attr_e( 'Featured Hero', '${slug}' ); ?>">
	<div class="pf-container">
		<div class="pf-hero-grid">
			<div>
				<p class="pf-eyebrow"><?php echo esc_html( '${escapePhpSingleQuoted(bp.hero.eyebrow)}' ); ?></p>
				<h1 class="pf-hero-title pf-hero-editorial"><?php echo esc_html( '${escapePhpSingleQuoted(bp.hero.headline)}' ); ?></h1>
				<p class="pf-hero-lead"><?php echo esc_html( '${escapePhpSingleQuoted(bp.hero.subheadline)}' ); ?></p>
				<div class="pf-actions">
					<a class="pf-btn pf-btn--primary" href="#showcase"><?php echo esc_html( '${escapePhpSingleQuoted(bp.hero.primaryCta)}' ); ?></a>
					<a class="pf-btn pf-btn--secondary" href="#contact"><?php echo esc_html( '${escapePhpSingleQuoted(bp.hero.secondaryCta)}' ); ?></a>
				</div>
			</div>

			<div class="${escapeHtml(ssP)}-container">
				<?php
				if ( function_exists( '${fn}_is_slidestudio_active' ) && ${fn}_is_slidestudio_active() ) {
					echo do_shortcode( '[${escapePhpSingleQuoted(shortcode)} id="hero"]' );
				} else {
					?>
					<div class="${escapeHtml(ssP)}-slide">
						<?php if ( has_post_thumbnail() ) : ?>
							<?php the_post_thumbnail( 'large' ); ?>
						<?php else : ?>
${fallbackHeroHtml}
						<?php endif; ?>
					</div>
					<?php
				}
				?>
			</div>
		</div>
	</div>
</section>
`;
}

function buildContentPostCardPhp(bp: WordPressThemeBlueprint): string {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const rp = resolveRecentPostsConfig(bp.recentPostsConfig);

  return `<?php
/**
 * Native WordPress post card used by the Homepage Recent Posts grid, Blog, and Archives.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
?>
<article id="post-<?php the_ID(); ?>" <?php post_class( 'pf-post-card' ); ?>>
	<?php if ( has_post_thumbnail() ) : ?>
		<a class="pf-post-card__media" href="<?php the_permalink(); ?>">
			<?php the_post_thumbnail( 'medium_large' ); ?>
		</a>
	<?php endif; ?>
	<div class="pf-post-card__body">
		<div class="pf-post-card__meta">
			<span><?php echo esc_html( get_the_date() ); ?></span>
			<?php
			if ( ${rp.showCategory ? 'true' : 'false'} ) {
				$categories = get_the_category();
				if ( ! empty( $categories ) ) {
					echo ' &middot; ' . esc_html( $categories[0]->name );
				}
			}
			?>
		</div>
		<h3 style="font-size:1.1875rem;margin:0;">
			<a href="<?php the_permalink(); ?>" style="color:inherit;text-decoration:none;"><?php the_title(); ?></a>
		</h3>
		<?php if ( ${rp.showExcerpt ? 'true' : 'false'} ) : ?>
			<p style="margin:0;color:var(--wp-muted);font-size:0.9375rem;">
				<?php echo esc_html( wp_trim_words( get_the_excerpt(), 22 ) ); ?>
			</p>
		<?php endif; ?>
	</div>
</article>
`;
}

function buildSectionFormaForgePhp(bp: WordPressThemeBlueprint): string {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const fn = sanitizePhpPrefix(slug);
  const ff = bp.plugins.formaForge;
  const shortcode = sanitizeShortcodeTag(ff.shortcodeTag, 'formaforge');
  const ffP = sanitizeCssClassPrefix(ff.cssPrefix, 'formaforge');

  const fallbackFields = bp.formaForgeSection.fields
    .map((f) => {
      const id = `ff_${f.name}`;
      if (f.type === 'textarea') {
        return `\t\t\t\t\t<div class="${escapeHtml(ffP)}-field">
\t\t\t\t\t\t<label class="${escapeHtml(ffP)}-label" for="${escapeHtml(id)}">${escapeHtml(f.label)}</label>
\t\t\t\t\t\t<textarea id="${escapeHtml(id)}" name="${escapeHtml(f.name)}" class="${escapeHtml(ffP)}-textarea" rows="4" placeholder="${escapeHtml(f.placeholder)}"${f.required ? ' required' : ''}></textarea>
\t\t\t\t\t</div>`;
      }
      if (f.type === 'select') {
        const opts = (f.options && f.options.length > 0 ? f.options : ['General Inquiry', 'Custom Project'])
          .map((opt) => `\t\t\t\t\t\t\t<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`)
          .join('\n');
        return `\t\t\t\t\t<div class="${escapeHtml(ffP)}-field">
\t\t\t\t\t\t<label class="${escapeHtml(ffP)}-label" for="${escapeHtml(id)}">${escapeHtml(f.label)}</label>
\t\t\t\t\t\t<select id="${escapeHtml(id)}" name="${escapeHtml(f.name)}" class="${escapeHtml(ffP)}-select"${f.required ? ' required' : ''}>
${opts}
\t\t\t\t\t\t</select>
\t\t\t\t\t</div>`;
      }
      return `\t\t\t\t\t<div class="${escapeHtml(ffP)}-field">
\t\t\t\t\t\t<label class="${escapeHtml(ffP)}-label" for="${escapeHtml(id)}">${escapeHtml(f.label)}</label>
\t\t\t\t\t\t<input id="${escapeHtml(id)}" type="${escapeHtml(f.type)}" name="${escapeHtml(f.name)}" class="${escapeHtml(ffP)}-input" placeholder="${escapeHtml(f.placeholder)}"${f.required ? ' required' : ''}>
\t\t\t\t\t</div>`;
    })
    .join('\n');

  return `<?php
/**
 * Conversion form section with native FormaForge integration.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
?>
<section id="contact" class="pf-section pf-section--bordered" aria-labelledby="formaforge-section-title">
	<div class="pf-container" style="max-width:780px;">
		<h2 id="formaforge-section-title" style="font-size:clamp(1.75rem,3vw,2.35rem);">
			<?php echo esc_html( '${escapePhpSingleQuoted(bp.formaForgeSection.heading)}' ); ?>
		</h2>
		<p style="color:var(--wp-muted);margin:0 0 2rem;">
			<?php echo esc_html( '${escapePhpSingleQuoted(bp.formaForgeSection.subheading)}' ); ?>
		</p>

		<?php
		if ( function_exists( '${fn}_is_formaforge_active' ) && ${fn}_is_formaforge_active() ) {
			echo do_shortcode( '[${escapePhpSingleQuoted(shortcode)} id="primary"]' );
		} else {
			?>
			<form class="${escapeHtml(ffP)}-form formaforge-form" method="post" action="#contact">
				<?php wp_nonce_field( '${fn}_fallback_contact', '${fn}_contact_nonce' ); ?>
${fallbackFields}
				<div>
					<button type="submit" class="${escapeHtml(ffP)}-submit">
						<?php echo esc_html( '${escapePhpSingleQuoted(bp.formaForgeSection.submitLabel)}' ); ?>
					</button>
					<p style="margin:0.75rem 0 0;font-size:0.8125rem;color:var(--wp-muted);">
						<?php echo esc_html( '${escapePhpSingleQuoted(bp.formaForgeSection.consentNote)}' ); ?>
					</p>
				</div>
			</form>
			<?php
		}
		?>
	</div>
</section>
`;
}

function buildPageTitleBandPhp(bp: WordPressThemeBlueprint): string {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const fn = sanitizePhpPrefix(slug);

  return `<?php
/**
 * Unified Standard Page Title Band.
 *
 * Shared across Standard Pages (Blog, Contact Us, WooCommerce, LearnDash, and
 * default Pages) so header, navigation, and page headers stay visually consistent
 * without placing a hero slider on interior pages.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( function_exists( '${fn}_is_element_disabled' ) && ${fn}_is_element_disabled( 'title' ) ) {
	return;
}

$pf_band_args     = isset( $args ) && is_array( $args ) ? $args : array();
$pf_band_eyebrow  = isset( $pf_band_args['eyebrow'] ) ? (string) $pf_band_args['eyebrow'] : '';
$pf_band_title    = isset( $pf_band_args['title'] ) && '' !== $pf_band_args['title'] ? (string) $pf_band_args['title'] : get_the_title();
$pf_band_subtitle = isset( $pf_band_args['subtitle'] ) ? (string) $pf_band_args['subtitle'] : '';
?>
<header class="pf-page-title-band" role="region" aria-label="<?php esc_attr_e( 'Page Header', '${slug}' ); ?>">
	<div class="pf-container">
		<div class="pf-page-title-band__inner">
			<?php if ( function_exists( '${fn}_render_breadcrumbs' ) ) : ?>
				<div class="pf-page-title-band__breadcrumbs">
					<?php ${fn}_render_breadcrumbs(); ?>
				</div>
			<?php endif; ?>
			<?php if ( function_exists( '${fn}_do_before_entry_title' ) ) { ${fn}_do_before_entry_title(); } ?>
			<?php if ( '' !== $pf_band_eyebrow ) : ?>
				<p class="pf-eyebrow"><?php echo esc_html( $pf_band_eyebrow ); ?></p>
			<?php endif; ?>
			<h1 class="pf-page-title-band__title"><?php echo esc_html( $pf_band_title ); ?></h1>
			<?php if ( '' !== $pf_band_subtitle ) : ?>
				<p class="pf-page-title-band__sub"><?php echo esc_html( $pf_band_subtitle ); ?></p>
			<?php endif; ?>
			<?php if ( function_exists( '${fn}_do_after_entry_title' ) ) { ${fn}_do_after_entry_title(); } ?>
		</div>
	</div>
</header>
`;
}

function buildFrontPagePhp(
  bp: WordPressThemeBlueprint,
  heroAsset?: BundledHeroImageAsset | null,
): string {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const fn = sanitizePhpPrefix(slug);
  const rp = resolveRecentPostsConfig(bp.recentPostsConfig);
  const safeEyebrow = escapePhpSingleQuoted(bp.hero.eyebrow);
  const safeHeadline = escapePhpSingleQuoted(bp.hero.headline);
  const safeSubheadline = escapePhpSingleQuoted(bp.hero.subheadline);
  const safePrimaryCta = escapePhpSingleQuoted(bp.hero.primaryCta);
  const safeSecondaryCta = escapePhpSingleQuoted(bp.hero.secondaryCta);
  const safeThemeName = escapePhpSingleQuoted(bp.themeName);

  const fallbackMediaMarkup = heroAsset
    ? `\t\t\t\t\t\t<div style="border-radius:var(--wp-radius);overflow:hidden;border:1px solid var(--wp-border);aspect-ratio:16/9;">
\t\t\t\t\t\t\t<img src="<?php echo esc_url( get_template_directory_uri() . '/${escapePhpSingleQuoted(heroAsset.relativePath)}' ); ?>" alt="<?php echo esc_attr( '${safeThemeName}' ); ?>" style="width:100%;height:100%;object-fit:cover;display:block;" />
\t\t\t\t\t\t</div>`
    : `\t\t\t\t\t\t<div style="border-radius:var(--wp-radius);border:1px solid var(--wp-border);background:linear-gradient(135deg, color-mix(in srgb, var(--wp-primary) 88%, #0f172a) 0%, #0f172a 100%);color:#ffffff;aspect-ratio:16/9;min-height:220px;display:flex;align-items:flex-end;padding:2rem;">
\t\t\t\t\t\t\t<div>
\t\t\t\t\t\t\t\t<p style="margin:0 0 0.25rem;font-size:0.8125rem;opacity:0.85;"><?php esc_html_e( 'Homepage Full-Width Hero Area', '${slug}' ); ?></p>
\t\t\t\t\t\t\t\t<p style="margin:0;font-weight:600;"><?php echo esc_html( '${safeThemeName}' ); ?></p>
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t</div>`;

  const featuresMarkup = bp.features
    .map(
      (feat) => `\t\t\t<div class="pf-feature-card pf-feature-row">
\t\t\t\t<p class="pf-feature-metric">${escapeHtml(feat.metric)}</p>
\t\t\t\t<h3 class="pf-feature-title">${escapeHtml(feat.title)}</h3>
\t\t\t\t<p class="pf-feature-desc">${escapeHtml(feat.description)}</p>
\t\t\t</div>`,
    )
    .join('\n');

  return `<?php
/**
 * Standard WordPress Front Page (Homepage) template.
 *
 * Exclusively renders the full-width Homepage Hero Slider region:
 * 1. "Homepage Full-Width Hero Slider" widget area (homepage-hero) if active in Appearance > Widgets.
 * 2. SlideStudio Pro hero template part (template-parts/hero-slidestudio.php) when enabled.
 * 3. Built-in theme hero showcase fallback.
 *
 * Followed by Highlights, the Native WordPress Recent Posts grid (WP_Query),
 * and the FormaForge conversion section when enabled.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

get_header();
?>
<main id="primary-content" role="main">
	<?php do_action( '${fn}_front_page_before_hero' ); ?>
	<section class="pf-front-hero-fullwidth" aria-label="<?php esc_attr_e( 'Homepage Hero Slider', '${slug}' ); ?>">
		<?php if ( is_active_sidebar( 'homepage-hero' ) ) : ?>
			<div class="pf-front-hero-widget-wrap">
				<?php dynamic_sidebar( 'homepage-hero' ); ?>
			</div>
		<?php elseif ( ${bp.plugins.slideStudioPro.enabled ? 'true' : 'false'} ) : ?>
			<?php get_template_part( 'template-parts/hero', 'slidestudio' ); ?>
		<?php else : ?>
			<div class="pf-section">
				<div class="pf-container">
					<div class="pf-hero-grid">
						<div>
							<p class="pf-eyebrow"><?php echo esc_html( '${safeEyebrow}' ); ?></p>
							<h1 class="pf-hero-title pf-hero-editorial"><?php echo esc_html( '${safeHeadline}' ); ?></h1>
							<p class="pf-hero-lead"><?php echo esc_html( '${safeSubheadline}' ); ?></p>
							<div class="pf-actions">
								<a class="pf-btn pf-btn--primary" href="#recent-posts"><?php echo esc_html( '${safePrimaryCta}' ); ?></a>
								<a class="pf-btn pf-btn--secondary" href="<?php echo esc_url( function_exists( '${fn}_get_page_url' ) ? ${fn}_get_page_url( 'contact-us' ) : home_url( '/contact-us/' ) ); ?>"><?php echo esc_html( '${safeSecondaryCta}' ); ?></a>
							</div>
						</div>
${fallbackMediaMarkup}
					</div>
					<?php if ( current_user_can( 'edit_theme_options' ) ) : ?>
						<p class="pf-front-hero-hint">
							<strong><?php esc_html_e( 'Full-Width Homepage Hero Slider:', '${slug}' ); ?></strong>
							<?php esc_html_e( 'Add any slider widget, Shortcode block, or Cover block to Appearance > Widgets > Homepage Full-Width Hero Slider to replace this stage automatically.', '${slug}' ); ?>
						</p>
					<?php endif; ?>
				</div>
			</div>
		<?php endif; ?>
	</section>
	<?php do_action( '${fn}_front_page_after_hero' ); ?>

	<section class="pf-section pf-section--bordered" aria-label="<?php esc_attr_e( 'Highlights', '${slug}' ); ?>">
		<div class="pf-container">
			<div class="pf-features-grid">
${featuresMarkup}
			</div>
		</div>
	</section>

	<?php
	$pf_rp_enabled = (bool) get_theme_mod( '${fn}_recent_posts_enabled', ${rp.enabled ? 'true' : 'false'} );
	$pf_rp_cols    = absint( get_theme_mod( '${fn}_recent_posts_columns', ${rp.columns} ) );
	$pf_rp_cols    = in_array( $pf_rp_cols, array( 2, 3, 4 ), true ) ? $pf_rp_cols : ${rp.columns};
	$pf_rp_count   = max( 2, min( 12, absint( get_theme_mod( '${fn}_recent_posts_count', ${rp.postCount} ) ) ) );

	if ( $pf_rp_enabled ) :
		?>
		<section id="recent-posts" class="pf-section pf-section--bordered" aria-labelledby="recent-posts-heading">
			<div class="pf-container">
				<div style="display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:1rem;margin-bottom:2.25rem;">
					<div style="max-width:680px;">
						<h2 id="recent-posts-heading" style="font-size:clamp(1.75rem,3vw,2.35rem);">
							<?php echo esc_html( '${escapePhpSingleQuoted(bp.recentPostsHeading)}' ); ?>
						</h2>
						<p style="color:var(--wp-muted);margin:0;">
							<?php echo esc_html( '${escapePhpSingleQuoted(bp.recentPostsSubheading)}' ); ?>
						</p>
					</div>
					<a class="pf-btn pf-btn--secondary" href="<?php echo esc_url( function_exists( '${fn}_get_page_url' ) ? ${fn}_get_page_url( 'blog' ) : home_url( '/blog/' ) ); ?>">
						<?php esc_html_e( 'View All Posts', '${slug}' ); ?>
					</a>
				</div>

				<?php
				$recent_posts_query = new WP_Query(
					array(
						'post_type'           => 'post',
						'post_status'         => 'publish',
						'posts_per_page'      => $pf_rp_count,
						'ignore_sticky_posts' => true,
					)
				);
				if ( $recent_posts_query->have_posts() ) :
					?>
					<div class="pf-recent-posts-grid pf-recent-posts-grid--cols-<?php echo esc_attr( (string) $pf_rp_cols ); ?>">
						<?php
						while ( $recent_posts_query->have_posts() ) :
							$recent_posts_query->the_post();
							get_template_part( 'template-parts/content', 'post-card' );
						endwhile;
						wp_reset_postdata();
						?>
					</div>
				<?php else : ?>
					<p style="color:var(--wp-muted);">
						<?php esc_html_e( 'Publish posts under Posts -> Add New or run Step 2 in Appearance -> Theme Setup to populate this grid.', '${slug}' ); ?>
					</p>
				<?php endif; ?>
			</div>
		</section>
	<?php endif; ?>

	<?php
	${
    bp.plugins.formaForge.enabled
      ? `get_template_part( 'template-parts/section', 'formaforge' );`
      : `// FormaForge section disabled in theme configuration`
  }
	?>
</main>
<?php
get_footer();
`;
}

function buildIndexPhp(bp: WordPressThemeBlueprint): string {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const fn = sanitizePhpPrefix(slug);
  const rp = resolveRecentPostsConfig(bp.recentPostsConfig);

  return `<?php
/**
 * Main fallback archive and index template with Kadence modular hooks
 * and Elementor Pro archive location support.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

get_header();
if ( function_exists( '${fn}_do_content_before_hooks' ) ) { ${fn}_do_content_before_hooks(); }

if ( ! function_exists( 'elementor_theme_do_location' ) || ! elementor_theme_do_location( 'archive' ) ) :
?>
<div class="pf-section">
	<div class="pf-container pf-content-shell">
		<main id="primary-content" role="main">
			<?php if ( function_exists( '${fn}_do_before_content' ) ) { ${fn}_do_before_content(); } ?>
			<header style="margin-bottom:2rem;">
				<h1><?php is_home() ? single_post_title() : the_archive_title(); ?></h1>
			</header>

			<?php if ( have_posts() ) : ?>
				<div class="pf-recent-posts-grid pf-recent-posts-grid--cols-${rp.columns}">
					<?php
					while ( have_posts() ) :
						the_post();
						get_template_part( 'template-parts/content', 'post-card' );
					endwhile;
					?>
				</div>
				<div class="pf-pagination">
					<?php the_posts_pagination(); ?>
				</div>
			<?php else : ?>
				<p><?php esc_html_e( 'No entries found.', '${slug}' ); ?></p>
			<?php endif; ?>
			<?php if ( function_exists( '${fn}_do_after_content' ) ) { ${fn}_do_after_content(); } ?>
		</main>
		<?php do_action( '${fn}_sidebars' ); ?>
	</div>
</div>
<?php
endif;
if ( function_exists( '${fn}_do_content_after_hooks' ) ) { ${fn}_do_content_after_hooks(); }
get_footer();
`;
}

function buildHomePhp(bp: WordPressThemeBlueprint): string {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const fn = sanitizePhpPrefix(slug);
  const rp = resolveRecentPostsConfig(bp.recentPostsConfig);
  const blogSub = escapePhpSingleQuoted(bp.recentPostsSubheading);

  return `<?php
/**
 * Preconfigured Blog index template (Posts Page) with category filters,
 * responsive article grid, Kadence sidebar hook, and accessible pagination.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

get_header();
if ( function_exists( '${fn}_do_content_before_hooks' ) ) { ${fn}_do_content_before_hooks(); }

if ( ! function_exists( 'elementor_theme_do_location' ) || ! elementor_theme_do_location( 'archive' ) ) :
	$pf_blog_title = get_option( 'page_for_posts' ) ? get_the_title( absint( get_option( 'page_for_posts' ) ) ) : __( 'Blog', '${slug}' );
	$pf_categories = get_categories(
		array(
			'orderby'    => 'count',
			'order'      => 'DESC',
			'hide_empty' => true,
			'number'     => 6,
		)
	);
	get_template_part(
		'template-parts/page-title',
		'band',
		array(
			'eyebrow'  => __( 'Journal & Updates', '${slug}' ),
			'title'    => $pf_blog_title,
			'subtitle' => '${blogSub}',
		)
	);
	?>
<div class="pf-section">
	<div class="pf-container pf-content-shell">
		<main id="primary-content" role="main">
			<?php if ( function_exists( '${fn}_do_before_content' ) ) { ${fn}_do_before_content(); } ?>

			<?php if ( ! empty( $pf_categories ) && ! is_wp_error( $pf_categories ) ) : ?>
				<nav class="pf-blog-filters" aria-label="<?php esc_attr_e( 'Blog Categories', '${slug}' ); ?>">
					<a class="pf-blog-filter is-active" href="<?php echo esc_url( function_exists( '${fn}_get_page_url' ) ? ${fn}_get_page_url( 'blog' ) : home_url( '/blog/' ) ); ?>">
						<?php esc_html_e( 'All Posts', '${slug}' ); ?>
					</a>
					<?php foreach ( $pf_categories as $pf_cat ) : ?>
						<a class="pf-blog-filter" href="<?php echo esc_url( get_category_link( $pf_cat->term_id ) ); ?>">
							<?php echo esc_html( $pf_cat->name ); ?>
						</a>
					<?php endforeach; ?>
				</nav>
			<?php endif; ?>

			<?php if ( have_posts() ) : ?>
				<div class="pf-recent-posts-grid pf-recent-posts-grid--cols-${rp.columns}">
					<?php
					while ( have_posts() ) :
						the_post();
						get_template_part( 'template-parts/content', 'post-card' );
					endwhile;
					?>
				</div>
				<div class="pf-pagination" style="margin-top:2rem;">
					<?php
					the_posts_pagination(
						array(
							'mid_size'  => 1,
							'prev_text' => esc_html__( 'Previous', '${slug}' ),
							'next_text' => esc_html__( 'Next', '${slug}' ),
						)
					);
					?>
				</div>
			<?php else : ?>
				<p><?php esc_html_e( 'No blog posts have been published yet. Add your first post under Posts -> Add New.', '${slug}' ); ?></p>
			<?php endif; ?>
			<?php if ( function_exists( '${fn}_do_after_content' ) ) { ${fn}_do_after_content(); } ?>
		</main>
		<?php do_action( '${fn}_sidebars' ); ?>
	</div>
</div>
	<?php
endif;
if ( function_exists( '${fn}_do_content_after_hooks' ) ) { ${fn}_do_content_after_hooks(); }
get_footer();
`;
}

function buildPageContactUsPhp(bp: WordPressThemeBlueprint): string {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const fn = sanitizePhpPrefix(slug);
  const safeEyebrow = escapePhpSingleQuoted(bp.hero.eyebrow || bp.themeName);
  const safeHeading = escapePhpSingleQuoted(bp.formaForgeSection.heading || 'Contact Us');
  const safeSub = escapePhpSingleQuoted(
    bp.formaForgeSection.subheading ||
      'Tell us about your timeline, scope, or question and our team will respond within one business day.',
  );
  const safeEmail = escapePhpSingleQuoted(`hello@${slug}.com`);
  const safeSubmit = escapePhpSingleQuoted(bp.formaForgeSection.submitLabel || 'Send Message');
  const ffShortcode = escapePhpSingleQuoted(bp.plugins.formaForge.shortcodeTag || 'formaforge');

  return `<?php
/**
 * Template Name: Contact Us
 * Preconfigured Contact Us page template combining studio contact details
 * with FormaForge (when active) or an accessible native contact form fallback.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

get_header();
if ( function_exists( '${fn}_do_content_before_hooks' ) ) { ${fn}_do_content_before_hooks(); }

get_template_part(
	'template-parts/page-title',
	'band',
	array(
		'eyebrow'  => '${safeEyebrow}',
		'title'    => get_the_title() ? get_the_title() : '${safeHeading}',
		'subtitle' => '${safeSub}',
	)
);
?>
<div class="pf-section">
	<div class="pf-container pf-content-shell">
		<main id="primary-content" role="main">
			<?php if ( function_exists( '${fn}_do_before_content' ) ) { ${fn}_do_before_content(); } ?>

			<div class="pf-contact-grid">
				<aside class="pf-contact-details" aria-label="<?php esc_attr_e( 'Studio Contact Details', '${slug}' ); ?>">
					<h2 style="font-size:1.35rem;margin:0 0 0.5rem;"><?php esc_html_e( 'Direct Studio Details', '${slug}' ); ?></h2>
					<p style="margin:0;color:var(--wp-muted);font-size:0.95rem;">
						<?php esc_html_e( 'Reach our team directly for new inquiries, consultations, press requests, or client support.', '${slug}' ); ?>
					</p>
					<ul class="pf-contact-meta-list">
						<li class="pf-contact-meta-item">
							<span class="pf-contact-meta-label"><?php esc_html_e( 'Email', '${slug}' ); ?></span>
							<a class="pf-contact-meta-value" href="mailto:<?php echo esc_attr( get_option( 'admin_email', '${safeEmail}' ) ); ?>">
								<?php echo esc_html( get_option( 'admin_email', '${safeEmail}' ) ); ?>
							</a>
						</li>
						<li class="pf-contact-meta-item">
							<span class="pf-contact-meta-label"><?php esc_html_e( 'Location & Region', '${slug}' ); ?></span>
							<span class="pf-contact-meta-value"><?php echo esc_html( '${safeEyebrow}' ); ?></span>
						</li>
						<li class="pf-contact-meta-item">
							<span class="pf-contact-meta-label"><?php esc_html_e( 'Hours & Response Time', '${slug}' ); ?></span>
							<span class="pf-contact-meta-value"><?php esc_html_e( 'Monday – Friday, 9:00 AM – 6:00 PM · Replies within 1 business day', '${slug}' ); ?></span>
						</li>
					</ul>
				</aside>

				<section class="pf-contact-form-panel" aria-label="<?php esc_attr_e( 'Contact Form', '${slug}' ); ?>">
					<?php
					if ( ${bp.plugins.formaForge.enabled ? `shortcode_exists( '${ffShortcode}' )` : 'false'} ) :
						echo do_shortcode( '[${ffShortcode} id="primary"]' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
					else :
						?>
						<form class="pf-native-form" method="post" action="#contact-confirmation">
							<div>
								<label for="pf-contact-name"><?php esc_html_e( 'Full Name', '${slug}' ); ?></label>
								<input id="pf-contact-name" name="pf_name" type="text" required autocomplete="name" placeholder="<?php esc_attr_e( 'Alex Rivera', '${slug}' ); ?>" />
							</div>
							<div>
								<label for="pf-contact-email"><?php esc_html_e( 'Email Address', '${slug}' ); ?></label>
								<input id="pf-contact-email" name="pf_email" type="email" required autocomplete="email" placeholder="<?php esc_attr_e( 'alex@company.com', '${slug}' ); ?>" />
							</div>
							<div>
								<label for="pf-contact-message"><?php esc_html_e( 'How can we help?', '${slug}' ); ?></label>
								<textarea id="pf-contact-message" name="pf_message" required placeholder="<?php esc_attr_e( 'Share a few details about your goals and timeline...', '${slug}' ); ?>"></textarea>
							</div>
							<div>
								<button type="submit" class="pf-btn pf-btn--primary"><?php echo esc_html( '${safeSubmit}' ); ?></button>
							</div>
						</form>
					<?php endif; ?>
				</section>
			</div>

			<?php
			while ( have_posts() ) :
				the_post();
				$pf_extra = trim( get_the_content() );
				if ( '' !== $pf_extra && false === strpos( $pf_extra, '[${ffShortcode}' ) ) :
					?>
					<div class="entry-content" style="margin-top:2.5rem;">
						<?php the_content(); ?>
					</div>
					<?php
				endif;
			endwhile;
			?>
			<?php if ( function_exists( '${fn}_do_after_content' ) ) { ${fn}_do_after_content(); } ?>
		</main>
		<?php do_action( '${fn}_sidebars' ); ?>
	</div>
</div>
<?php
if ( function_exists( '${fn}_do_content_after_hooks' ) ) { ${fn}_do_content_after_hooks(); }
get_footer();
`;
}

function buildSinglePhp(bp: WordPressThemeBlueprint): string {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const fn = sanitizePhpPrefix(slug);
  return `<?php
/**
 * Single post, CPT, WooCommerce product & LearnDash course template with
 * Kadence Post Settings metabox controls, structural hooks, and Elementor support.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

get_header();
if ( function_exists( '${fn}_do_content_before_hooks' ) ) { ${fn}_do_content_before_hooks(); }

if ( ! function_exists( 'elementor_theme_do_location' ) || ! elementor_theme_do_location( 'single' ) ) :
?>
<div class="pf-section">
	<div class="pf-container pf-content-shell">
		<main id="primary-content" role="main">
			<?php
			while ( have_posts() ) :
				the_post();
				$pf_hide_title    = function_exists( '${fn}_is_element_disabled' ) && ${fn}_is_element_disabled( 'title' );
				$pf_hide_featured = function_exists( '${fn}_is_element_disabled' ) && ${fn}_is_element_disabled( 'featured_image' );
				?>
				<article id="post-<?php the_ID(); ?>" <?php post_class(); ?>>
					<?php if ( function_exists( '${fn}_do_before_content' ) ) { ${fn}_do_before_content(); } ?>
					<?php if ( ! $pf_hide_title ) : ?>
						<header style="margin-bottom:2rem;">
							<?php if ( function_exists( '${fn}_do_before_entry_title' ) ) { ${fn}_do_before_entry_title(); } ?>
							<p class="pf-eyebrow"><?php echo esc_html( get_the_date() ); ?></p>
							<h1 style="font-size:clamp(2rem,4vw,3rem);"><?php the_title(); ?></h1>
							<?php if ( function_exists( '${fn}_do_after_entry_title' ) ) { ${fn}_do_after_entry_title(); } ?>
						</header>
					<?php endif; ?>
					<?php if ( ! $pf_hide_featured && has_post_thumbnail() ) : ?>
						<div style="margin-bottom:2rem;border-radius:var(--wp-radius);overflow:hidden;">
							<?php the_post_thumbnail( 'large' ); ?>
						</div>
					<?php endif; ?>
					<div class="entry-content">
						<?php the_content(); ?>
					</div>
					<?php if ( function_exists( '${fn}_do_after_content' ) ) { ${fn}_do_after_content(); } ?>
				</article>
				<?php
			endwhile;
			?>
		</main>
		<?php do_action( '${fn}_sidebars' ); ?>
	</div>
</div>
<?php
endif;
if ( function_exists( '${fn}_do_content_after_hooks' ) ) { ${fn}_do_content_after_hooks(); }
get_footer();
`;
}

function buildPagePhp(bp: WordPressThemeBlueprint): string {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const fn = sanitizePhpPrefix(slug);
  return `<?php
/**
 * Standard Page template (No Hero Slider) featuring the unified site-wide header,
 * clean Page Title Band, Layout Controls metabox, and structural hooks.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

get_header();
if ( function_exists( '${fn}_do_content_before_hooks' ) ) { ${fn}_do_content_before_hooks(); }

while ( have_posts() ) :
	the_post();
	$pf_page_subtitle = has_excerpt() ? wp_strip_all_tags( get_the_excerpt() ) : '';
	get_template_part(
		'template-parts/page-title',
		'band',
		array(
			'eyebrow'  => '${escapePhpSingleQuoted(bp.themeName)}',
			'title'    => get_the_title(),
			'subtitle' => $pf_page_subtitle,
		)
	);
	?>
<div class="pf-section">
	<div class="pf-container pf-content-shell">
		<main id="primary-content" role="main">
			<article id="post-<?php the_ID(); ?>" <?php post_class(); ?>>
				<?php if ( function_exists( '${fn}_do_before_content' ) ) { ${fn}_do_before_content(); } ?>
				<div class="entry-content">
					<?php the_content(); ?>
				</div>
				<?php if ( function_exists( '${fn}_do_after_content' ) ) { ${fn}_do_after_content(); } ?>
			</article>
		</main>
		<?php do_action( '${fn}_sidebars' ); ?>
	</div>
</div>
	<?php
endwhile;

if ( function_exists( '${fn}_do_content_after_hooks' ) ) { ${fn}_do_content_after_hooks(); }
get_footer();
`;
}

function build404Php(bp: WordPressThemeBlueprint): string {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  return `<?php
/**
 * 404 Not Found template.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

get_header();
?>
<main id="primary-content" class="pf-section" role="main">
	<div class="pf-container" style="max-width:640px;">
		<p class="pf-eyebrow">404</p>
		<h1><?php esc_html_e( 'Page not found', '${slug}' ); ?></h1>
		<p style="color:var(--wp-muted);margin-bottom:1.75rem;">
			<?php esc_html_e( 'The requested page could not be located. Return to the home page or browse recent entries.', '${slug}' ); ?>
		</p>
		<a class="pf-btn pf-btn--primary" href="<?php echo esc_url( home_url( '/' ) ); ?>">
			<?php esc_html_e( 'Back to Home', '${slug}' ); ?>
		</a>
	</div>
</main>
<?php
get_footer();
`;
}

function buildThemeJs(bp: WordPressThemeBlueprint): string {
  const ssP = sanitizeCssClassPrefix(bp.plugins.slideStudioPro.cssPrefix, 'slidestudio');
  const darkModeBlock =
    bp.darkMode.strategy !== 'off'
      ? `
  // Accessible light/dark mode toggles synchronized across desktop header and mobile overlay
  var themeToggles = document.querySelectorAll('.pf-theme-toggle');
  if (themeToggles.length > 0) {
    var root = document.documentElement;
    var resolveCurrentMode = function () {
      var explicit = root.getAttribute('data-theme');
      if (explicit === 'dark' || explicit === 'light') {
        return explicit;
      }
      if ('${bp.darkMode.strategy}' === 'default-dark') {
        return 'dark';
      }
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
    };

    var syncToggleState = function (mode) {
      themeToggles.forEach(function (btn) {
        btn.setAttribute('aria-pressed', mode === 'dark' ? 'true' : 'false');
        var nextLabel =
          mode === 'dark'
            ? btn.getAttribute('data-label-light') || 'Light'
            : btn.getAttribute('data-label-dark') || 'Dark';
        btn.textContent = nextLabel;
      });
    };

    syncToggleState(resolveCurrentMode());

    themeToggles.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = resolveCurrentMode() === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        try {
          localStorage.setItem('pf-theme-mode', next);
        } catch (e) {}
        syncToggleState(next);
      });
    });
  }
`
      : '';

  return `(function () {
  'use strict';

  var header = document.getElementById('masthead');
  var toggle = document.querySelector('.menu-toggle');
  var nav = document.getElementById('primary-navigation');
  var closeBtn = nav ? nav.querySelector('.pf-mobile-menu-close') : null;
  var mobileBreakpoint = nav ? parseInt(nav.getAttribute('data-mobile-breakpoint'), 10) || ${resolveMegaMenuMobileSettings(resolveEffectiveMegaMenu(bp)).mobileBreakpointPx} : ${resolveMegaMenuMobileSettings(resolveEffectiveMegaMenu(bp)).mobileBreakpointPx};

  if (toggle && nav) {
    var setMobileMenuOpen = function (nextOpen, restoreFocus) {
      toggle.setAttribute('aria-expanded', String(nextOpen));
      nav.classList.toggle('is-open', nextOpen);
      document.body.classList.toggle('pf-mobile-menu-open', nextOpen);
      document.body.style.overflow = nextOpen ? 'hidden' : '';
      if (nextOpen) {
        nav.setAttribute('role', 'dialog');
        nav.setAttribute('aria-modal', 'true');
      } else {
        nav.removeAttribute('role');
        nav.removeAttribute('aria-modal');
      }
      if (header) {
        header.classList.toggle('is-menu-open', nextOpen);
        if (nextOpen) {
          header.classList.remove('is-header-hidden');
        }
      }
      if (nextOpen && closeBtn && typeof closeBtn.focus === 'function') {
        window.requestAnimationFrame(function () {
          closeBtn.focus();
        });
      } else if (!nextOpen) {
        nav.querySelectorAll('.is-mega-open').forEach(function (openItem) {
          openItem.classList.remove('is-mega-open');
          var accToggle = openItem.querySelector('.pf-mega-toggle');
          if (accToggle) {
            accToggle.setAttribute('aria-expanded', 'false');
          }
        });
        if (restoreFocus && typeof toggle.focus === 'function') {
          toggle.focus();
        }
      }
    };

    toggle.addEventListener('click', function () {
      var expanded = toggle.getAttribute('aria-expanded') === 'true';
      setMobileMenuOpen(!expanded, expanded);
    });

    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        setMobileMenuOpen(false, true);
      });
    }

    nav.addEventListener('click', function (event) {
      if (!nav.classList.contains('is-open')) {
        return;
      }
      var link = event.target && event.target.closest ? event.target.closest('a[href]') : null;
      if (link) {
        var rawHref = (link.getAttribute('href') || '').trim();
        var parentMega = link.closest('.pf-nav-item--has-mega, .pf-nav-item--has-dropdown');
        if (
          parentMega &&
          link.classList.contains('pf-nav-item__link') &&
          (rawHref === '' || rawHref === '#')
        ) {
          return;
        }
        setMobileMenuOpen(false, false);
      }
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth >= mobileBreakpoint && nav.classList.contains('is-open')) {
        setMobileMenuOpen(false, false);
      }
    });

    document.addEventListener('keydown', function (event) {
      if (!nav.classList.contains('is-open')) {
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileMenuOpen(false, true);
        return;
      }
      if (event.key === 'Tab') {
        var focusables = Array.prototype.slice
          .call(nav.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'))
          .filter(function (el) {
            return el.offsetParent !== null;
          });
        if (!focusables.length) {
          return;
        }
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });
  }

  // Scroll-reactive fixed header controller (shrink height, hide secondary elements, or auto-hide on scroll down)
  if (header) {
    var scrollBehavior = header.getAttribute('data-scroll-behavior') || 'none';
    if (scrollBehavior !== 'none') {
      var scrollTicking = false;
      var lastScrollY = window.scrollY || window.pageYOffset || 0;
      var scrollThreshold = 64;
      var directionDelta = 8;

      var updateHeaderScroll = function () {
        scrollTicking = false;
        var currentY = Math.max(0, window.scrollY || window.pageYOffset || 0);
        var pastThreshold = currentY > scrollThreshold;
        header.classList.toggle('is-scrolled', pastThreshold);

        if (scrollBehavior === 'hide-on-scroll') {
          if (!pastThreshold || header.classList.contains('is-menu-open')) {
            header.classList.remove('is-header-hidden');
          } else if (currentY - lastScrollY > directionDelta) {
            header.classList.add('is-header-hidden');
          } else if (lastScrollY - currentY > directionDelta) {
            header.classList.remove('is-header-hidden');
          }
        } else {
          header.classList.remove('is-header-hidden');
        }

        lastScrollY = currentY;
      };

      window.addEventListener(
        'scroll',
        function () {
          if (scrollTicking) {
            return;
          }
          scrollTicking = true;
          window.requestAnimationFrame(updateHeaderScroll);
        },
        { passive: true }
      );

      updateHeaderScroll();
    }
  }
${darkModeBlock}
${generateWpMegaMenuJs()}
  // Notify SlideStudio Pro instances cleanly on viewport orientation changes
  var resizeTimer;
  window.addEventListener('orientationchange', function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      var sliders = document.querySelectorAll('.${ssP}-container, .slidestudio-pro');
      sliders.forEach(function (el) {
        el.dispatchEvent(new CustomEvent('slidestudio:refresh', { bubbles: true }));
      });
    }, 150);
  });
})();
`;
}

function buildReadmeTxt(
  bp: WordPressThemeBlueprint,
  heroAsset?: BundledHeroImageAsset | null,
  logoAsset?: BundledLogoAsset | null,
  bundledPluginAssets?: Record<string, BundledPluginZipAsset>,
): string {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const ss = bp.plugins.slideStudioPro;
  const rp = resolveRecentPostsConfig(bp.recentPostsConfig);
  const ff = bp.plugins.formaForge;
  const wc = bp.ecosystem.woocommerce;
  const ld = bp.ecosystem.learnDash;
  const ts = bp.ecosystem.themeSystems;
  const k = resolveKadenceConfig(bp.ecosystem);
  const seo = resolveSeoConfig(bp.ecosystem);
  const cf = resolveCustomFieldsConfig(bp.ecosystem);
  const brandLogoCfg = resolveBrandLogoConfig(bp.chrome);
  const installerPlugins = getActiveInstallerPlugins(bp);

  const bundledLines: string[] = [];
  if (heroAsset) {
    bundledLines.push(
      `* Custom hero visual bundled at ${heroAsset.relativePath} and wired into the front-page hero fallback template.`,
    );
  }
  if (logoAsset) {
    bundledLines.push(
      `* Custom brand logo bundled at ${logoAsset.relativePath} (max-height ${logoAsset.maxHeightPx}px) with WordPress Custom Logo override and monogram/text fallback support.`,
    );
  }
  for (const plugin of installerPlugins) {
    const bundled =
      bundledPluginAssets?.[plugin.id] ??
      Object.values(bundledPluginAssets ?? {}).find((a) => a.slug === plugin.slug);
    if (plugin.sourceType === 'bundled' && bundled) {
      bundledLines.push(
        `* Bundled companion plugin ZIP for ${plugin.name} packaged at ${bundled.relativePath} for one-click WordPress Admin installation.`,
      );
    }
  }

  return `=== ${bp.themeName} ===
Contributors: ${bp.author}
Requires at least: 6.5
Tested up to: 6.7
Requires PHP: 8.0
Stable tag: ${sanitizeVersion(bp.version, '1.0.0')}
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

${bp.description}

== Installation ==
1. In your WordPress admin panel, go to Appearance > Themes > Add New > Upload Theme.
2. Upload the exported "${slug}.zip" archive and click "Install Now".
3. Click "Activate" to enable ${bp.themeName}.
4. Open Appearance > Theme Setup for the 3-step launch checklist: (1) One-click companion plugin installation, (2) Starter pages, menus, widgets & sample posts verification, and (3) Theme Options Customizer + JSON settings export/import.
5. Customize colors, header heights, monogram logo fallback, layout, and Recent Posts grid under Appearance > Customize > Theme Options.
${bundledLines.length > 0 ? `\n== Bundled Brand, Media & Plugin Assets ==\n${bundledLines.join('\n')}\n` : ''}
== Unified Theme Setup, Companion Plugins & Native Theme Auto-Updates ==
* Appearance > Theme Setup: ENABLED — inc/theme-setup.php provides a unified launch screen with one-click plugin installation, non-destructive starter page/menu/widget/post seeding, Customizer deep links, allowlisted JSON settings export/import, and native Theme Auto-Update checks.
* WP Admin Notice: ${installerPlugins.length > 0 ? `ENABLED — inc/plugin-installer.php prompts administrators with one-click Install & Activate buttons (plus Install & Activate All) for: ${installerPlugins.map((p) => p.name).join(', ')}.` : 'Disabled in this build.'}
* Native Theme Auto-Updater: ${(() => {
    const u = getThemeUpdaterResolvedDetails(bp);
    if (!u.isActive) {
      return 'Disabled in this build.';
    }
    const fnUpper = sanitizePhpPrefix(slug).toUpperCase();
    return `ENABLED (${u.summaryLabel}) — inc/theme-updater.php hooks WordPress core Dashboard > Updates & Appearance > Themes (with Update URI header in style.css, 12-hour transient caching, ZIP folder slug normalization, and manual "Check for Updates Now" inside Appearance > Theme Setup). For private GitHub repos or Google Drive API v3, optionally define ${fnUpper}_GITHUB_TOKEN or ${fnUpper}_GDRIVE_API_KEY in wp-config.php (or configure in Appearance > Theme Setup).`;
  })()}

== Preconfigured Starter Pages, Mega Menu & Non-Destructive Widgets ==
* Auto-Setup on Theme Activation: ENABLED — inc/components/starter-setup.php idempotently creates missing Home, Blog, and Contact Us pages, configures Reading Settings (static Front Page + Posts Page so front-page.php is active immediately), auto-builds the Primary Mega Menu from current published pages with nested columns/descriptions/icons/promo cards, populates empty Homepage Hero, Footer & Mega Menu Widget Areas (mega-menu-1..4), and seeds starter posts on blank blogs (never overwriting existing pages, menus, widgets, or posts).
* Native WordPress Mega Menu Builder: ENABLED — inc/mega-menu.php extends Appearance > Menus with drag-and-indent multi-column Mega Menu controls (2-4 columns, panel width, icons, badges, descriptions, featured image cards, promo cards, live WordPress Widget Areas mega-menu-1..4, and per-item Hide on Mobile) plus Customizer controls under Appearance > Customize > Theme Options > Mega Menu (including responsive full-screen mobile overlay breakpoint ${resolveMegaMenuMobileSettings(bp.megaMenu).mobileBreakpointPx}px and mobile widget/promo visibility toggles).
* Native WordPress Recent Posts Grid: ${rp.enabled ? `ENABLED — ${rp.columns}-column responsive WP_Query post grid ("${rp.cardDensity}" density) on front-page.php, home.php, and archives via template-parts/content-post-card.php.` : 'Disabled in this build.'}
* Basic Navigation: Home, Blog, Contact Us${bp.ecosystem.woocommerce.enabled ? ' + Shop' : ''}${bp.ecosystem.learnDash.enabled ? ' + Courses' : ''} with automatic WordPress permalink fallbacks in header.php.

== Standard WordPress front-page.php Full-Width Hero Slider ==
* Hybrid PHP Default (front-page.php Active): Exported themes run in Hybrid PHP mode (theme.json v3 + Gutenberg editor support with FSE block templates off by default) so WordPress always loads front-page.php for the homepage rather than bypassing PHP templates via templates/index.html.
* Homepage-Only Full-Width Hero Slider: front-page.php renders the full-width hero stage exclusively on the homepage, checking Appearance > Widgets > Homepage Full-Width Hero Slider (homepage-hero) first, falling back to SlideStudio Pro (template-parts/hero-slidestudio.php) when enabled, and otherwise displaying the theme's built-in hero showcase.
* Consistent Site-Wide Chrome: Standard pages (page.php, home.php, page-contact-us.php) share the exact same 3-row header, Basic Navigation, global palette tokens, unified Page Title Band (template-parts/page-title-band.php), and footer with zero hero slider.

== Kadence Standalone Architecture ==
* 9-Token Global Color Palette: ENABLED — --global-palette1..9 synchronized across style.css, theme.json v3, and inc/components/styles.php.
* Modular Components & Hooks: ${k.modularComponents ? 'ENABLED — inc/components/layout.php & inc/components/hooks.php with canonical kadence_* hook dispatchers.' : 'Disabled in this build.'}
* 3-Row Header & Footer Builder: ENABLED — inc/components/header-footer-builder.php (Header Top/Main/Bottom + Mobile Drawer; Footer Top/Middle/Bottom rows).
* Post & Page Layout Settings Metabox: ${k.postSettingsMetabox ? 'ENABLED — inc/components/meta.php provides per-page sidebar, content width (normal/narrow/full-width), and disable-element controls.' : 'Disabled in this build.'}
* Kadence Hooked Elements Engine: ${k.hookedElements ? 'ENABLED — inc/components/elements.php provides declarative hook targeting by WordPress location rules.' : 'Disabled in this build.'}
* Font Delivery & Assets: ${k.fontDelivery} mode via inc/components/fonts.php · Zero-jQuery deferred vanilla JS (${k.zeroJqueryAssets ? 'enabled' : 'standard'}) · Default layout: ${k.defaultSidebarLayout} / ${k.contentContainerMode}.

== Header, Monogram Logo Placeholder, Footer & Dark Mode ==
* Header Layout: ${bp.chrome.headerLayout} (${bp.chrome.headerBehavior})${bp.chrome.showAnnouncementBar ? ' with top announcement bar' : ''}.
* Logo Placeholder & Text Fallback: Mode "${brandLogoCfg.logoDisplayMode}"${brandLogoCfg.showSiteTagline ? ' with site tagline enabled' : ''}. Displays uploaded/Custom Logo when active, falls back to a rounded monogram badge + site name placeholder when no logo image is set, or renders styled display-font site title text when disabled/removed.
* Fixed Header Height & Scroll: Desktop ${resolveHeaderHeightConfig(bp.chrome).desktopHeightPx}px · Mobile ${resolveHeaderHeightConfig(bp.chrome).mobileHeightPx}px · Scroll mode "${resolveHeaderHeightConfig(bp.chrome).scrollBehavior}"${resolveHeaderHeightConfig(bp.chrome).scrollBehavior === 'shrink' ? ` (shrinks to ${resolveHeaderHeightConfig(bp.chrome).shrinkHeightPx}px desktop / ${resolveHeaderHeightConfig(bp.chrome).mobileShrinkHeightPx}px mobile)` : ''}. Adjustable in Appearance > Customize > Theme Options > Header & Scroll.
* Footer Layout: ${bp.chrome.footerColumns}-column widgetized footer${bp.chrome.showFooterNewsletter ? ' with newsletter subscription bar' : ''}.
* Dark Mode Strategy: ${bp.darkMode.strategy === 'off' ? 'Disabled (Light theme only).' : `${bp.darkMode.strategy} — CSS token variables under [data-theme="dark"] + accessible header switcher in assets/js/theme.js.`}

== Custom Plugin Compatibility ==
Generated by PressForge Studio v${APP_VERSION} with explicit support declarations in inc/plugin-compat.php and token-driven styles in assets/css/plugins-compat.css:

* SlideStudio Pro: ${ss.enabled ? `ENABLED — Shortcode [${ss.shortcodeTag}], CSS prefix .${ss.cssPrefix}-*, aspect ratio ${ss.aspectRatio}, hero mode "${ss.heroHeightMode}".` : 'Disabled in this build.'}
* FormaForge: ${ff.enabled ? `ENABLED — Shortcode [${ff.shortcodeTag}], "${ff.formStyle}" field styling, CSS prefix .${ff.cssPrefix}-*, multi-step styles ${ff.enableMultiStepStyles ? 'included' : 'omitted'}.` : 'Disabled in this build.'}

== Popular WordPress Plugins & Builders (Standard) ==
* Yoast SEO & Rank Math: ${seo.enabled ? `ENABLED — inc/seo-compat.php (${seo.renderBreadcrumbs ? 'breadcrumbs' : 'no breadcrumbs'}${seo.deduplicateSchema ? ' + schema de-duplication' : ''}).` : 'Disabled in this build.'}
* ACF & Meta Box: ${cf.enabled ? 'ENABLED — inc/custom-fields-compat.php dynamic field helper and CPT single/archive hooks.' : 'Disabled in this build.'}
* WooCommerce: ${wc.enabled ? `ENABLED — Standard core support + product gallery zoom/lightbox/slider (${wc.shopColumns}-column responsive grid) via inc/woocommerce-compat.php and assets/css/woocommerce-compat.css.` : 'Disabled in this build.'}
* LearnDash 3.0 (LD30): ${ld.enabled ? `ENABLED — Standard LD30 support + ${ld.courseColumns}-column course grid & progress bar styling via inc/learndash-compat.php and assets/css/learndash-compat.css.` : 'Disabled in this build.'}
* Gutenberg Full Site Editing: ${ts.gutenbergFse ? 'ENABLED — theme.json v3 + block templates (templates/front-page.html, templates/index.html, etc.) and template parts (parts/*.html).' : 'Hybrid PHP Mode (Default) — theme.json v3 active while FSE block templates are omitted so WordPress actively loads front-page.php and classic PHP templates.'}
* Elementor & Elementor Pro: ${ts.elementorThemeBuilder ? 'ENABLED — register_all_core_location() + elementor_theme_do_location() fallbacks.' : 'Disabled in this build.'}
* Bricks / Beaver Builder / Divi: ${ts.pageBuilderCanvas ? 'ENABLED — Full-width builder canvas template (page-templates/template-builder-canvas.php) & builder hooks.' : 'Disabled in this build.'}
* Kadence / Universal Hook Bridge: ${ts.themeHookBridge ? 'ENABLED — Standardized kadence_* hook bridge in inc/theme-systems-compat.php.' : 'Disabled in this build.'}

== Changelog ==
= ${sanitizeVersion(bp.version, '1.0.0')} =
* Generated via PressForge Studio v${APP_VERSION} with unified Appearance > Theme Setup dashboard, consolidated Theme Options Customizer panel, JSON settings export/import, Monogram Logo Placeholder & styled text fallback, Native WordPress Recent Posts grid, auto-seeded starter widgets, standard WooCommerce & LearnDash 3.0 support, and one-click companion plugin installer.
`;
}

export function generateWordPressThemeFiles(
  bp: WordPressThemeBlueprint,
  options?: {
    heroAsset?: BundledHeroImageAsset | null;
    logoAsset?: BundledLogoAsset | null;
    bundledPluginAssets?: Record<string, BundledPluginZipAsset>;
  },
): GeneratedThemeFile[] {
  const heroAsset = options?.heroAsset ?? null;
  const logoAsset = options?.logoAsset ?? null;
  const bundledPluginAssets = options?.bundledPluginAssets;
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const fn = sanitizePhpPrefix(slug);
  const activeInstallerPlugins = getActiveInstallerPlugins(bp);
  const updaterDetails = getThemeUpdaterResolvedDetails(bp);
  const includeSampleManifest =
    updaterDetails.isActive &&
    (updaterDetails.sourceMode === 'google-drive' ||
      updaterDetails.sourceMode === 'github-and-drive' ||
      updaterDetails.sourceMode === 'json-manifest');

  const files: Array<Omit<GeneratedThemeFile, 'sizeBytes'>> = [
    { path: 'style.css', language: 'css', category: 'core', content: buildStyleCss(bp) },
    { path: 'theme.json', language: 'json', category: 'core', content: buildThemeJson(bp) },
    { path: 'functions.php', language: 'php', category: 'core', content: buildFunctionsPhp(bp) },
    ...generateKadenceArchitectureFiles(bp),
    {
      path: 'inc/plugin-compat.php',
      language: 'php',
      category: 'plugin-compat',
      content: buildPluginCompatPhp(bp),
    },
    ...(activeInstallerPlugins.length > 0
      ? [
          {
            path: 'inc/plugin-installer.php',
            language: 'php' as const,
            category: 'plugin-compat' as const,
            content: buildPluginInstallerPhp(bp, fn, slug, bundledPluginAssets),
          },
        ]
      : []),
    ...(updaterDetails.isActive
      ? [
          {
            path: 'inc/theme-updater.php',
            language: 'php' as const,
            category: 'architecture' as const,
            content: buildThemeUpdaterPhp(bp, fn, slug),
          },
        ]
      : []),
    {
      path: 'inc/mega-menu.php',
      language: 'php',
      category: 'architecture',
      content: generateWpMegaMenuPhp(bp, fn, slug),
    },
    {
      path: 'inc/theme-setup.php',
      language: 'php',
      category: 'architecture',
      content: buildThemeSetupPhp(bp, fn, slug),
    },
    {
      path: 'assets/css/plugins-compat.css',
      language: 'css',
      category: 'plugin-compat',
      content: buildPluginsCompatCss(bp),
    },
    ...generateEcosystemFiles(bp),
    {
      path: 'header.php',
      language: 'php',
      category: 'template',
      content: buildHeaderPhp(bp, logoAsset),
    },
    { path: 'footer.php', language: 'php', category: 'template', content: buildFooterPhp(bp) },
    {
      path: 'front-page.php',
      language: 'php',
      category: 'template',
      content: buildFrontPagePhp(bp, heroAsset),
    },
    {
      path: 'template-parts/page-title-band.php',
      language: 'php',
      category: 'template',
      content: buildPageTitleBandPhp(bp),
    },
    {
      path: 'template-parts/content-post-card.php',
      language: 'php',
      category: 'template',
      content: buildContentPostCardPhp(bp),
    },
    {
      path: 'home.php',
      language: 'php',
      category: 'template',
      content: buildHomePhp(bp),
    },
    {
      path: 'page-contact-us.php',
      language: 'php',
      category: 'template',
      content: buildPageContactUsPhp(bp),
    },
    { path: 'index.php', language: 'php', category: 'template', content: buildIndexPhp(bp) },
    { path: 'archive.php', language: 'php', category: 'template', content: buildIndexPhp(bp) },
    { path: 'single.php', language: 'php', category: 'template', content: buildSinglePhp(bp) },
    { path: 'page.php', language: 'php', category: 'template', content: buildPagePhp(bp) },
    { path: '404.php', language: 'php', category: 'template', content: build404Php(bp) },
  ];

  if (bp.plugins.slideStudioPro.enabled) {
    files.push({
      path: 'template-parts/hero-slidestudio.php',
      language: 'php',
      category: 'plugin-compat',
      content: buildHeroSlideStudioPhp(bp, heroAsset),
    });
  }

  if (bp.plugins.formaForge.enabled) {
    files.push({
      path: 'template-parts/section-formaforge.php',
      language: 'php',
      category: 'plugin-compat',
      content: buildSectionFormaForgePhp(bp),
    });
  }

  if (includeSampleManifest) {
    files.push({
      path: 'theme-update.json',
      language: 'json',
      category: 'docs',
      content: buildSampleThemeUpdateManifestJson(bp),
    });
  }

  files.push(
    { path: 'assets/js/theme.js', language: 'js', category: 'assets', content: buildThemeJs(bp) },
    {
      path: 'README.txt',
      language: 'txt',
      category: 'docs',
      content: buildReadmeTxt(bp, heroAsset, logoAsset, bundledPluginAssets),
    },
  );

  return files.map((file) => ({
    ...file,
    sizeBytes: utf8ByteLength(file.content),
  }));
}
