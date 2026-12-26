import { useMemo, useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';
import type {
  GenerationMode,
  ReferenceImageState,
  WordPressThemeBlueprint,
  WorkspaceTab,
} from '../types/theme';
import {
  deriveBrandMonogram,
  resolveBrandLogoConfig,
  resolveCustomFieldsConfig,
  resolveHeaderHeightConfig,
  resolveKadenceConfig,
  resolvePluginInstallerConfig,
  resolveRecentPostsConfig,
  resolveSeoConfig,
} from '../utils/sanitizers';
import { resolveEffectiveMegaMenu, resolveMegaMenuMobileSettings } from '../utils/megaMenu';
import { getThemeUpdaterResolvedDetails } from '../utils/wpThemeUpdaterGenerator';

interface OptionsGuidePanelProps {
  blueprint: WordPressThemeBlueprint;
  generationMode?: GenerationMode;
  referenceImage?: ReferenceImageState | null;
  onJumpToTab: (tab: WorkspaceTab) => void;
  onInspectFile: (filePath: string) => void;
}

type GuideCategory =
  | 'all'
  | 'ai'
  | 'identity'
  | 'tokens'
  | 'plugins'
  | 'ecosystem'
  | 'preview';

interface OptionItem {
  id: string;
  name: string;
  currentValue: string;
  whatItControls: string;
  wordPressImpact: string;
  tip?: string;
  action?: {
    label: string;
    type: 'tab' | 'file';
    target: string;
  };
}

interface GuideSection {
  id: Exclude<GuideCategory, 'all'>;
  number: string;
  title: string;
  description: string;
  options: OptionItem[];
}

const CATEGORY_FILTERS: Array<{ id: GuideCategory; label: string }> = [
  { id: 'all', label: 'All Options' },
  { id: 'ai', label: 'AI Brief' },
  { id: 'identity', label: 'Identity & Layout' },
  { id: 'tokens', label: 'CSS & Tokens' },
  { id: 'plugins', label: 'Custom Plugins' },
  { id: 'ecosystem', label: 'WooCommerce, LMS & Builders' },
  { id: 'preview', label: 'Preview & Export' },
];

export function OptionsGuidePanel({
  blueprint,
  generationMode = 'fast',
  referenceImage,
  onJumpToTab,
  onInspectFile,
}: OptionsGuidePanelProps) {
  const [selectedCategory, setSelectedCategory] = useState<GuideCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const sections: GuideSection[] = useMemo(() => {
    const ss = blueprint.plugins.slideStudioPro;
    const rp = resolveRecentPostsConfig(blueprint.recentPostsConfig);
    const logoCfg = resolveBrandLogoConfig(blueprint.chrome);
    const brandMonogram = deriveBrandMonogram(blueprint.themeName);
    const megaCfg = resolveEffectiveMegaMenu(blueprint);
    const megaMobile = resolveMegaMenuMobileSettings(megaCfg);
    const megaTopCount = megaCfg.items.filter((item) => item.parentId === null).length;
    const megaEnabledParents = megaCfg.items.filter(
      (item) => item.parentId === null && item.isMegaMenu,
    ).length;
    const ff = blueprint.plugins.formaForge;
    const wc = blueprint.ecosystem.woocommerce;
    const ld = blueprint.ecosystem.learnDash;
    const ts = blueprint.ecosystem.themeSystems;
    const k = resolveKadenceConfig(blueprint.ecosystem);
    const seo = resolveSeoConfig(blueprint.ecosystem);
    const cf = resolveCustomFieldsConfig(blueprint.ecosystem);
    const installer = resolvePluginInstallerConfig(blueprint.plugins);
    const activeInstallerPlugins = installer.enabled
      ? installer.plugins.filter((p) => p.enabled)
      : [];
    const updaterDetails = getThemeUpdaterResolvedDetails(blueprint);

    return [
      {
        id: 'ai',
        number: '01',
        title: 'AI Theme Brief & Iterative Refinement',
        description:
          'Controls how AI generates your initial layout architecture, color palette, typography pairing, custom CSS, and sample storefront/course content.',
        options: [
          {
            id: 'ai-brief',
            name: 'AI Theme Brief',
            currentValue: 'Natural-language prompt',
            whatItControls:
              'Describe your brand industry, color mood, typography personality, layout structure, and target audience. AI synthesizes a complete theme blueprint—including matched WooCommerce products and LearnDash sample courses.',
            wordPressImpact:
              'Populates design tokens in style.css & theme.json, hero/archive copy, and starter custom CSS.',
            tip: 'Include concrete surface/accent cues (e.g., "warm limestone background, slate navy ink, copper CTA") for high-contrast palettes.',
          },
          {
            id: 'starter-presets',
            name: 'Starter Theme Briefs',
            currentValue: '4 quick presets',
            whatItControls:
              'One-click starter prompts (Nordic Architecture, B2B Climate SaaS, Brand & Editorial Studio, Specialty Coffee Journal) that pre-fill the brief and select an aligned Layout Architecture.',
            wordPressImpact:
              'Updates the brief text and layout preset immediately so you can customize or generate right away.',
          },
          {
            id: 'ai-speed-mode',
            name: 'AI Speed Mode (Fast vs. High Quality)',
            currentValue:
              generationMode === 'quality'
                ? 'High Quality (deeper reasoning)'
                : 'Fast (lowest latency & tokens)',
            whatItControls:
              'Switches AI generation and refinement between Fast (uses our fastest lightweight model with minimal thinking for rapid iterations and low token usage) and High Quality (uses deeper visual reasoning for intricate typography, color harmony, and layout direction).',
            wordPressImpact:
              'Both modes output identical WordPress 6.7+ schemas, WCAG AA contrast checks, and dynamically skip disabled plugins/WooCommerce/LearnDash copy to save tokens. Identical repeat prompts are served instantly from a short-lived server cache.',
            tip: 'Use Fast while exploring ideas or applying quick color tweaks, then switch to High Quality for a flagship final pass.',
          },
          {
            id: 'reference-image-upload',
            name: 'Reference Image Upload & Influence Mode',
            currentValue: referenceImage
              ? `${referenceImage.fileName} (${referenceImage.influenceMode})`
              : 'No image attached',
            whatItControls:
              'Optionally attach a PNG, JPG, or WebP brand photo, moodboard, or website screenshot (up to 4 MB) alongside your required text brief. Your browser automatically creates a lightweight 768px AI analysis copy to cut multimodal tokens and upload time while keeping the crisp original file locally for optional hero bundling. Choose from Full Visual Direction, Palette & Mood Only, or Screenshot Layout Match.',
            wordPressImpact:
              'Runs multimodal vision analysis to derive synchronized CSS variables, theme.json palettes, typography pairings, and bespoke custom CSS.',
            tip: 'Pair an uploaded screenshot with a brief naming your brand and industry so AI keeps the visual styling while writing authentic copy.',
          },
          {
            id: 'bundle-hero-image',
            name: 'Bundle Uploaded Image as Theme Hero Visual',
            currentValue: referenceImage?.bundleAsHero ? 'Bundled in preview & ZIP' : 'AI inspiration only',
            whatItControls:
              'When toggled on, displays your full-resolution uploaded image live inside the Home preview hero stage and packages the original binary image file into your exported WordPress theme ZIP.',
            wordPressImpact:
              'Writes the image into assets/images/hero-reference.<ext> and wires get_template_directory_uri() inside template-parts/hero-slidestudio.php and front-page.php.',
          },
          {
            id: 'refine-theme',
            name: 'Refine Current Theme (Patch Mode)',
            currentValue: 'Sparse diff patch',
            whatItControls:
              'Applies targeted follow-up requests (such as "darker navy header", "softer corner radius", or "warmer editorial serif") in patch mode: only a compact token summary is sent and only changed fields are returned, dramatically lowering tokens and response time while leaving untouched cards, products, and courses intact.',
            wordPressImpact:
              'Deep-merges updated colors, typography, headings, and custom CSS directly into your active theme without resetting your slug or plugin setup.',
          },
        ],
      },
      {
        id: 'identity',
        number: '02',
        title: 'Theme Identity, Layout & Typography',
        description:
          'Defines WordPress theme header metadata, page composition structure, and global font pairings.',
        options: [
          {
            id: 'theme-name',
            name: 'Theme Name & Slug',
            currentValue: `${blueprint.themeName} (${blueprint.slug})`,
            whatItControls:
              'Sets the human-readable title shown in WordPress Appearance -> Themes and automatically generates a safe lowercase slug.',
            wordPressImpact:
              'Writes Theme Name & Text Domain in style.css, names the root folder inside the ZIP archive, and prefixes every PHP function to avoid collisions.',
            action: { label: 'Inspect style.css', type: 'file', target: 'style.css' },
          },
          {
            id: 'author-version',
            name: 'Author & Theme Version',
            currentValue: `${blueprint.author} · v${blueprint.version}`,
            whatItControls:
              'Sets attribution metadata and semantic version string for your exported theme.',
            wordPressImpact:
              'Embedded in style.css headers, the ZIP filename, and the PHP version constant used for browser cache-busting when enqueuing CSS/JS.',
            action: { label: 'Inspect functions.php', type: 'file', target: 'functions.php' },
          },
          {
            id: 'layout-architecture',
            name: 'Layout Architecture',
            currentValue: blueprint.layoutStyle,
            whatItControls:
              'Chooses the structural hero & content rhythm: Asymmetric Split (two-column hero with SlideStudio media stage), Editorial Grid (balanced publication rhythm), Minimal Studio (centered single-column typography focus), or Magazine Hub (media-heavy split showcasing visual stories).',
            wordPressImpact:
              'Shapes the CSS Grid layout rules in style.css, front-page.php section structure, and Live Preview composition.',
          },
          {
            id: 'typography-pairing',
            name: 'Typography Pairing & Specimen Studio',
            currentValue: `${blueprint.typography.displayFont} + ${blueprint.typography.bodyFont} (w${blueprint.typography.headingWeight})`,
            whatItControls:
              'Browse 24 curated Google Fonts pairings across 5 style categories (Editorial, Modern, Bold, Luxury, Tech) with live specimen previews, custom headline testing, heading weight tuning (500–700), and full Custom Mix display/body selection.',
            wordPressImpact:
              'Enqueues exact supported Google Font weights in functions.php and writes accurate serif/sans fallback stacks for --wp-font-display and --wp-font-body across style.css and theme.json.',
            action: { label: 'Inspect theme.json', type: 'file', target: 'theme.json' },
          },
          {
            id: 'brand-logo-upload',
            name: 'Brand Logo, Monogram Placeholder & Text Fallback',
            currentValue: `${logoCfg.logoDisplayMode === 'text-only' ? 'Text Only' : `Logo / Monogram (${brandMonogram})`}${logoCfg.showSiteTagline ? ' + Tagline' : ''}`,
            whatItControls:
              'Displays a crisp rounded monogram icon badge alongside your site title before a custom logo image is uploaded. Upload a PNG/JPG/WebP logo (≤ 2 MB) to replace the monogram, or switch to Text Only (or remove the logo) to render clean styled site title text with an optional tagline.',
            wordPressImpact:
              'Bundles assets/images/brand-logo.<ext> when uploaded, wires deterministic 3-step branding logic in header.php (Custom Logo -> Bundled Logo -> Monogram Placeholder -> Text-Only Fallback), and exposes Logo Display Mode and Show Site Tagline in Appearance -> Customize -> Theme Options -> Header & Scroll.',
            action: { label: 'Inspect header.php', type: 'file', target: 'header.php' },
          },
          {
            id: 'header-footer-chrome',
            name: 'Navigation & Footer Widget Builder, Header Layout & Announcement Bar',
            currentValue: `${blueprint.chrome.headerLayout} (${blueprint.chrome.headerBehavior}) · ${blueprint.chrome.footerColumns}-col footer`,
            whatItControls:
              'Compose your Navigation header across 3 visual zones (Left, Center, Right) using modular widgets (Brand, Primary Menu, CTA Button, Search Drawer/Inline, WooCommerce Cart, Light/Dark Toggle, Social Links, Contact Note, or Custom Shortcode) and assemble 2/3/4-column Footers using Brand Bio, Link Lists, Newsletter Signup, Contact Card, Social Channels, CTA Card, Recent Posts Feed, and Custom Widgets.',
            wordPressImpact:
              'Registers header-left, header-center, header-right, and footer-1..N sidebars via register_sidebar() in functions.php, outputs dynamic_sidebar() with complete widget fallbacks in header.php and footer.php, and mirrors configured widgets into Gutenberg FSE parts/header.html and parts/footer.html.',
            action: { label: 'Inspect header.php', type: 'file', target: 'header.php' },
          },
          {
            id: 'wordpress-mega-menu-builder',
            name: 'WordPress-Style Visual Mega Menu & Responsive Mobile Overlay',
            currentValue: megaCfg.enabled
              ? `Enabled (${megaCfg.triggerMode}) · ${megaTopCount} top-level · ${megaEnabledParents} mega panels · Mobile < ${megaMobile.mobileBreakpointPx}px`
              : `Disabled (Standard nav links · Mobile < ${megaMobile.mobileBreakpointPx}px)`,
            whatItControls:
              'Automatically enabled and pre-populated with your current site pages (Home, Blog, Shop, Courses, Contact Us). Organize navigation in a familiar WordPress Appearance -> Menus nested tree (drag & drop or indent/outdent from Top-Level -> Columns -> Links) with 2–4 column panels, curated SVG icons, badges, descriptions, featured image cards, optional promo cards, live embedded widgets, and an automatic full-screen mobile overlay with accordions below your chosen breakpoint (600–1280px, 1024px default), plus global and per-item mobile visibility controls.',
            wordPressImpact:
              'Exports inc/mega-menu.php with native Appearance -> Menus custom fields (including per-item Hide on Mobile via _pf_mega_hide_mobile), 4 registered Mega Menu Widget Areas (mega-menu-1..4), an accessible Walker_Nav_Menu renderer, dynamic Customizer breakpoint & mobile widget/promo visibility controls under Appearance -> Customize -> Theme Options -> Mega Menu, and automatic starter-setup menu & widget seeding.',
            action: { label: 'Inspect mega-menu.php', type: 'file', target: 'inc/mega-menu.php' },
          },
          {
            id: 'fixed-header-height-scroll',
            name: 'Fixed Header Height & Scroll-Down Shrink / Auto-Hide',
            currentValue: (() => {
              const hc = resolveHeaderHeightConfig(blueprint.chrome);
              return `${hc.desktopHeightPx}px desktop / ${hc.mobileHeightPx}px mobile · ${hc.scrollBehavior === 'shrink' ? `Shrink to ${hc.shrinkHeightPx}px` : hc.scrollBehavior === 'hide-on-scroll' ? 'Auto-Hide on Scroll' : 'Keep Fixed'}`;
            })(),
            whatItControls:
              'Locks exact fixed pixel heights for your desktop (56–140px) and mobile (48–96px) headers, with optional scroll-down choreography: Shrink Height & Hide Elements (with individual checkboxes for Announcement Bar, Top/Bottom Rows, Header Utilities, and Brand Logo) or Auto-Hide on Scroll Down / Reveal on Scroll Up. Test instantly using the Preview Scrolled toolbar toggle.',
            wordPressImpact:
              'Writes --wp-header-height, --wp-header-height-mobile, and --wp-header-shrink-height into style.css and inc/components/styles.php, registers Appearance -> Customize -> Header Height & Scroll controls in functions.php, and ships a zero-jQuery passive requestAnimationFrame scroll controller in assets/js/theme.js with prefers-reduced-motion and :focus-within accessibility safeguards.',
            action: { label: 'Inspect theme.js', type: 'file', target: 'assets/js/theme.js' },
          },
          {
            id: 'starter-pages-basic-nav',
            name: 'Unified 3-Step Theme Setup, Starter Pages, Widgets & JSON Transfer',
            currentValue: `${blueprint.navItems.join(' · ')}`,
            whatItControls:
              'Preconfigures Home, Blog, and Contact Us pages, Basic Navigation, Homepage Hero & Footer starter widgets, and sample posts—automatically on fresh installs and re-runnable anytime from Appearance -> Theme Setup, alongside allowlisted JSON settings export/import and a consolidated Theme Options Customizer panel.',
            wordPressImpact:
              'Exports inc/theme-setup.php and inc/components/starter-setup.php, safely creates missing starter pages/menus/widgets/posts without overwriting existing content, and groups all theme Customizer sections under one top-level Theme Options panel.',
            action: {
              label: 'Inspect theme-setup.php',
              type: 'file',
              target: 'inc/theme-setup.php',
            },
          },
          {
            id: 'front-page-fullwidth-hero',
            name: 'Standard WordPress front-page.php Full-Width Hero & Page Title Band',
            currentValue: ts.gutenbergFse
              ? 'Block Theme Mode (templates/front-page.html)'
              : 'Hybrid PHP Active (front-page.php)',
            whatItControls:
              'Follows standard WordPress Template Hierarchy so only the Homepage (front-page.php) renders the full-width hero slider region, while every standard page (page.php, Blog, Contact Us) displays a clean unified Page Title Band under the identical header and navigation.',
            wordPressImpact:
              'Registers the "Homepage Full-Width Hero Slider" (homepage-hero) widget area in functions.php and renders it edge-to-edge inside front-page.php, falling back automatically to SlideStudio Pro (template-parts/hero-slidestudio.php) or the built-in hero showcase. Standard pages render template-parts/page-title-band.php with zero hero slider.',
            action: {
              label: 'Inspect front-page.php',
              type: 'file',
              target: 'front-page.php',
            },
          },
          {
            id: 'dark-mode-strategy',
            name: 'Built-in Dark Mode Toggle & Strategy',
            currentValue:
              blueprint.darkMode.strategy === 'off'
                ? 'Off (Light only)'
                : `${blueprint.darkMode.strategy} + switcher`,
            whatItControls:
              'Adds a built-in Light/Dark theme palette and preview toggle. Choose Auto + Header Toggle (follows system preference with manual override), Default Dark + Toggle, or Off (Light only).',
            wordPressImpact:
              'Emits [data-theme="dark"] and prefers-color-scheme CSS variable blocks in style.css, an anti-flash inline bootstrap script in header.php, and an accessible localStorage toggle in assets/js/theme.js.',
            action: { label: 'Inspect theme.js', type: 'file', target: 'assets/js/theme.js' },
          },
        ],
      },
      {
        id: 'tokens',
        number: '03',
        title: 'Color System, Geometry & Custom CSS',
        description:
          'Fine-tune exact CSS variables and theme.json tokens inside the CSS & Tokens tab.',
        options: [
          {
            id: 'color-tokens',
            name: '7 Theme Color Tokens',
            currentValue: `${blueprint.colors.primary} primary · ${blueprint.colors.accent} accent`,
            whatItControls:
              'Background (--wp-bg), Surface (--wp-surface for cards/forms), Ink Text (--wp-ink), Muted Text (--wp-muted), Primary Brand (--wp-primary for buttons & LearnDash progress), Accent (--wp-accent for eyebrows & WooCommerce sale badges), and Border (--wp-border).',
            wordPressImpact:
              'Synced automatically into style.css :root variables, theme.json v3 color palette, WooCommerce buttons/prices, LearnDash progress bars, and FormaForge fields.',
            action: { label: 'Open CSS & Tokens', type: 'tab', target: 'css' },
          },
          {
            id: 'geometry-scale',
            name: 'Corner Radius, Container Width & Base Font Size',
            currentValue: `${blueprint.typography.radiusPx}px radius · ${blueprint.typography.containerMaxPx}px max · ${blueprint.typography.baseSizePx}px base`,
            whatItControls:
              'Corner Radius (0px sharp architectural to 24px soft rounded) styles every card, button, and input. Container Max Width (1040px–1440px) sets desktop content width. Base Font Size (15px–18px) anchors fluid clamp() typography.',
            wordPressImpact:
              'Written to --wp-radius, --wp-container, and theme.json layout.contentSize / wideSize for consistent Gutenberg & builder alignment.',
            action: { label: 'Open CSS & Tokens', type: 'tab', target: 'css' },
          },
          {
            id: 'custom-css',
            name: 'Custom Theme CSS',
            currentValue: `${blueprint.customCss.trim() ? `${blueprint.customCss.split('\n').length} lines` : 'Empty'}`,
            whatItControls:
              'Lets you edit AI-generated CSS refinements or add your own custom rules with live preview updates.',
            wordPressImpact:
              'Sanitized and appended directly to the end of style.css inside your exported theme ZIP.',
            action: { label: 'Open CSS & Tokens', type: 'tab', target: 'css' },
          },
          {
            id: 'wcag-contrast-guard',
            name: 'Live WCAG AA Contrast Guard & Auto-Fix',
            currentValue: '4 core pairs · 4.5:1 AA check',
            whatItControls:
              'Audits Canvas/Ink, Surface/Ink, Canvas/Muted, and Primary Button/White Text in real time for both Light and Dark palettes. Click Auto-Fix Contrast to deterministically adjust lightness while preserving your brand hue.',
            wordPressImpact:
              'Ensures exported style.css and theme.json color tokens meet WCAG 2.1 AA legibility before you upload your theme to WordPress.',
            action: { label: 'Open CSS & Tokens', type: 'tab', target: 'css' },
          },
        ],
      },
      {
        id: 'plugins',
        number: '04',
        title: 'Companion Plugins & Native Recent Posts (SlideStudio Pro, FormaForge)',
        description:
          'Configures dedicated PHP bridges for SlideStudio Pro and FormaForge alongside the built-in native WordPress Recent Posts Grid.',
        options: [
          {
            id: 'slidestudio-pro',
            name: 'SlideStudio Pro (Shortcode, CSS Prefix, Aspect Ratio, Hero Frame)',
            currentValue: ss.enabled
              ? `Enabled · [${ss.shortcodeTag}] · ${ss.aspectRatio} (${ss.heroHeightMode})`
              : 'Disabled',
            whatItControls:
              'Enables hero showcase integration. Shortcode sets the rendered tag; CSS Prefix scopes .prefix-* selectors; Aspect Ratio locks 16:9, 21:9 Cinema, or 4:3 framing; Hero Frame switches between Framed Card (with radius/border) and edge-to-edge Full Bleed.',
            wordPressImpact:
              'Generates template-parts/hero-slidestudio.php, declares add_theme_support(\'slidestudio-pro\'), adds orientation-change resize handling in theme.js, and styles slides in assets/css/plugins-compat.css.',
            action: { label: 'Inspect PHP Bridge', type: 'file', target: 'inc/plugin-compat.php' },
          },
          {
            id: 'native-recent-posts',
            name: 'Native WordPress Recent Posts Grid (Columns, Spacing, Post Count)',
            currentValue: rp.enabled
              ? `Enabled · ${rp.columns} cols · ${rp.cardDensity} · ${rp.postCount} posts`
              : 'Disabled',
            whatItControls:
              'Renders your latest WordPress posts directly on the homepage and blog archive using native WP_Query—zero external archive plugin required. Configure 2, 3, or 4 desktop columns, Airy/Balanced/Compact spacing, and post count.',
            wordPressImpact:
              'Generates template-parts/content-post-card.php, wires a native WP_Query loop in front-page.php and home.php, and exposes live toggle, column, and post count controls under Appearance -> Customize -> Theme Options -> Homepage Hero & Recent Posts.',
            action: {
              label: 'Inspect Post Card PHP',
              type: 'file',
              target: 'template-parts/content-post-card.php',
            },
          },
          {
            id: 'formaforge',
            name: 'FormaForge (Shortcode, Input Style, Multi-Step Styles)',
            currentValue: ff.enabled
              ? `Enabled · [${ff.shortcodeTag}] · ${ff.formStyle}`
              : 'Disabled',
            whatItControls:
              'Styles embedded lead and intake forms. Shortcode sets the form tag; Input Style chooses Outlined, Filled Surface, or Minimal Underline fields; Multi-step styles adds step-progress indicator CSS.',
            wordPressImpact:
              'Generates template-parts/section-formaforge.php and accessible 44px touch-target inputs with WCAG focus rings and validation states.',
            action: {
              label: 'Inspect Plugin CSS',
              type: 'file',
              target: 'assets/css/plugins-compat.css',
            },
          },
        ],
      },
      {
        id: 'ecosystem',
        number: '05',
        title: 'WooCommerce, LearnDash 3.0 & Universal Theme Systems',
        description:
          'Ensures every exported theme runs cleanly on all devices, storefronts, LMS courses, and major WordPress page builders.',
        options: [
          {
            id: 'woocommerce-core',
            name: 'WooCommerce Core & Shop Columns (2 / 3 / 4)',
            currentValue: wc.enabled ? `Enabled · ${wc.shopColumns}-col grid` : 'Disabled',
            whatItControls:
              'Declares official WooCommerce support plus product gallery zoom, lightbox, and slider, and sets the default desktop catalog column count (auto-adapting to 2 columns on tablet and 1 column on mobile).',
            wordPressImpact:
              'Generates inc/woocommerce-compat.php and conditionally enqueues assets/css/woocommerce-compat.css only when WooCommerce is active so non-shop pages stay fast.',
            action: {
              label: 'Inspect WooCommerce CSS',
              type: 'file',
              target: 'assets/css/woocommerce-compat.css',
            },
          },
          {
            id: 'learndash-core',
            name: 'LearnDash 3.0 (LD30) & Course Grid Columns (2 / 3)',
            currentValue: ld.enabled ? `Enabled · ${ld.courseColumns}-col courses` : 'Disabled',
            whatItControls:
              'Declares LearnDash 3.0 template support and aligns course catalogs, course progress bars, lesson rows, ribbons, and enrollment buttons with your theme colors and fonts.',
            wordPressImpact:
              'Generates inc/learndash-compat.php and conditionally loads assets/css/learndash-compat.css for .learndash-wrapper and .ld-course-list-items.',
            action: {
              label: 'Inspect LearnDash CSS',
              type: 'file',
              target: 'assets/css/learndash-compat.css',
            },
          },
          {
            id: 'gutenberg-fse',
            name: 'Gutenberg FSE & Block Templates (Optional)',
            currentValue: ts.gutenbergFse ? 'Enabled (Block Theme)' : 'Disabled (Hybrid PHP Default)',
            whatItControls:
              'Disabled by default so WordPress stays in Hybrid PHP mode and actively loads front-page.php, header.php, and page.php while keeping theme.json v3 and full-width Gutenberg blocks active. Turn on only if you want WordPress to switch to HTML Block Templates.',
            wordPressImpact:
              'When enabled, exports parts/header.html, parts/footer.html, templates/front-page.html, templates/index.html, templates/home.html, templates/page-contact-us.html, templates/single.html, templates/page.html, and theme.json v3 templateParts.',
            action: ts.gutenbergFse
              ? { label: 'Inspect front-page.html', type: 'file', target: 'templates/front-page.html' }
              : { label: 'Inspect front-page.php', type: 'file', target: 'front-page.php' },
          },
          {
            id: 'elementor-locations',
            name: 'Elementor & Elementor Pro Locations',
            currentValue: ts.elementorThemeBuilder ? 'Enabled' : 'Disabled',
            whatItControls:
              'Allows Elementor Pro Theme Builder templates to override the Header, Footer, Single Post, Archive, and 404 layouts cleanly.',
            wordPressImpact:
              'Calls register_all_core_location() in inc/theme-systems-compat.php and wraps header.php, footer.php, single.php, and index.php with elementor_theme_do_location().',
            action: {
              label: 'Inspect Systems PHP',
              type: 'file',
              target: 'inc/theme-systems-compat.php',
            },
          },
          {
            id: 'builder-canvas',
            name: 'Bricks, Beaver Builder & Divi Canvas',
            currentValue: ts.pageBuilderCanvas ? 'Enabled' : 'Disabled',
            whatItControls:
              'Adds a selectable edge-to-edge page template without inner container padding constraints, plus automatic builder detection body classes.',
            wordPressImpact:
              'Exports page-templates/template-builder-canvas.php (available on pages, posts, WooCommerce products, and LearnDash courses).',
            action: {
              label: 'Inspect Canvas Template',
              type: 'file',
              target: 'page-templates/template-builder-canvas.php',
            },
          },
          {
            id: 'theme-hook-bridge',
            name: 'Kadence, GeneratePress & Astra Hooks',
            currentValue: ts.themeHookBridge ? 'Enabled' : 'Disabled',
            whatItControls:
              'Fires standard header, content, and footer hook aliases used by popular lightweight theme frameworks and Theme Hook Alliance (THA).',
            wordPressImpact:
              'Dispatches kadence_*, generate_*, astra_*, and tha_* actions via inc/theme-systems-compat.php so third-party code snippets attach without editing template files.',
            action: {
              label: 'Inspect Hook Bridge',
              type: 'file',
              target: 'inc/theme-systems-compat.php',
            },
          },
          {
            id: 'kadence-architecture',
            name: 'Kadence Architecture (9-Token Palette, 3-Row Builder & Metabox)',
            currentValue: `${k.defaultSidebarLayout} · ${k.contentContainerMode} · ${k.fontDelivery}`,
            whatItControls:
              'Structures every exported theme as a standalone Kadence WP architecture: 9-token Global Color Palette (--global-palette1..9), 3-row Header & Footer Builder, modular inc/components/ hooks, dynamic CSS compiler, per-page Post & Page Layout Settings metabox, Hooked Elements engine, Local Font Library, and zero-jQuery deferred scripts.',
            wordPressImpact:
              'Exports inc/components/layout.php, hooks.php, styles.php, header-footer-builder.php, meta.php, elements.php, and fonts.php with Customizer layout & container width controls.',
            action: {
              label: 'Inspect Dynamic Styles PHP',
              type: 'file',
              target: 'inc/components/styles.php',
            },
          },
          {
            id: 'plugin-installer-suite',
            name: 'My Plugins & My Default Stack Preset',
            currentValue:
              activeInstallerPlugins.length > 0
                ? `${activeInstallerPlugins.length} plugins in Appearance -> Theme Setup`
                : 'Disabled',
            whatItControls:
              'Pre-populates SlideStudio Pro, FormaForge, and Blockcraft Pro plus any custom plugins via GitHub/HTTPS .zip URLs or bundled local .zip uploads. Use My Default Stack to save your preferred plugin URLs, header heights, scroll behavior, logo display mode, and WooCommerce/LearnDash defaults to local storage and Cloud Sync for instant reuse on future themes.',
            wordPressImpact:
              'Exports inc/plugin-installer.php and inc/theme-setup.php (plus bundled .zip files under inc/plugins/) to show a dismissible WordPress Admin notice and Step 1 of Appearance -> Theme Setup with one-click Install & Activate buttons.',
            action:
              activeInstallerPlugins.length > 0
                ? {
                    label: 'Inspect Theme Setup PHP',
                    type: 'file',
                    target: 'inc/theme-setup.php',
                  }
                : undefined,
          },
          {
            id: 'theme-auto-updater',
            name: 'Native Theme Auto-Updates (GitHub, Google Drive & JSON)',
            currentValue: updaterDetails.summaryLabel,
            whatItControls:
              'Lets exported WordPress themes receive one-click updates in Dashboard -> Updates and Appearance -> Themes just like plugins, pulling releases from a GitHub repository, a shared Google Drive folder, both together, or a self-hosted HTTPS JSON manifest.',
            wordPressImpact:
              'Writes Update URI in style.css, exports inc/theme-updater.php (and a starter theme-update.json for Drive/JSON modes), normalizes extracted ZIP folder names to match the active theme slug, and adds a Step 4 Check for Updates Now card in Appearance -> Theme Setup. Private GitHub tokens and Google Drive API keys are configured safely inside WordPress Admin or wp-config.php.',
            action: updaterDetails.isActive
              ? {
                  label: 'Inspect Theme Updater PHP',
                  type: 'file',
                  target: 'inc/theme-updater.php',
                }
              : undefined,
          },
          {
            id: 'seo-yoast-rankmath',
            name: 'Yoast SEO & Rank Math (Breadcrumbs & Schema De-Dup)',
            currentValue: seo.enabled
              ? `${seo.renderBreadcrumbs ? 'Breadcrumbs' : 'No Breadcrumbs'} · ${seo.deduplicateSchema ? 'Schema De-Dup' : 'Standard Schema'}`
              : 'Disabled',
            whatItControls:
              'Auto-renders accessible breadcrumbs via Kadence structural content hooks and suppresses duplicate theme microdata whenever Yoast SEO or Rank Math outputs JSON-LD.',
            wordPressImpact:
              'Generates inc/seo-compat.php wired into kadence_before_main_content and kadence_microdata.',
            action: {
              label: 'Inspect SEO Bridge',
              type: 'file',
              target: 'inc/seo-compat.php',
            },
          },
          {
            id: 'acf-metabox-cpt',
            name: 'ACF & Meta Box (Dynamic CPT Templates & Helpers)',
            currentValue: cf.enabled ? 'Enabled · Field Helper + CPT Hooks' : 'Disabled',
            whatItControls:
              'Provides a safe dynamic field lookup helper across ACF (get_field), Meta Box (rwmb_meta), and native post meta plus CPT single-view hooks.',
            wordPressImpact:
              'Generates inc/custom-fields-compat.php with zero fatal errors when either plugin is deactivated.',
            action: {
              label: 'Inspect Custom Fields PHP',
              type: 'file',
              target: 'inc/custom-fields-compat.php',
            },
          },
        ],
      },
      {
        id: 'preview',
        number: '06',
        title: 'Live Preview, Inspection & ZIP Export Controls',
        description:
          'Tools for verifying responsive behavior across devices and packaging your ready-to-upload WordPress ZIP.',
        options: [
          {
            id: 'preview-pages',
            name: 'Live Preview Page Switcher (Home / Blog / Contact Us / Shop / Course)',
            currentValue: '5 WordPress templates',
            whatItControls:
              'Switches the sandboxed preview across Home (front-page.php), Blog (home.php), Contact Us (page-contact-us.php), Shop (WooCommerce), and Course (LearnDash). Clicking Basic Navigation links inside the preview also switches pages live.',
            wordPressImpact:
              'Verifies consistent site-wide header/navigation styling, the homepage-only full-width hero slider in front-page.php, and clean Standard Page Title Bands across interior pages before exporting your WordPress ZIP.',
            action: { label: 'Open Live Preview', type: 'tab', target: 'preview' },
          },
          {
            id: 'viewport-switcher',
            name: 'Device Viewports (Desktop / Tablet / Mobile)',
            currentValue: '1280px · 768px · 390px',
            whatItControls:
              'Resizes the preview frame to test responsive grids, typography scaling, and touch ergonomics across monitors, tablets, and phones.',
            wordPressImpact:
              'Mirrors the responsive CSS breakpoints and safe-area rules generated inside style.css, woocommerce-compat.css, and learndash-compat.css.',
          },
          {
            id: 'plugin-regions',
            name: 'Show Plugin Regions Toggle',
            currentValue: 'Visual overlay helper',
            whatItControls:
              'Draws dashed blue outlines and labels around SlideStudio Pro, Native Recent Posts, FormaForge, WooCommerce, and LearnDash integration zones in the preview.',
            wordPressImpact:
              'Preview-only diagnostic aid—never included in your exported WordPress theme CSS.',
          },
          {
            id: 'export-zip',
            name: 'Export Theme ZIP & Recent Themes',
            currentValue: `${blueprint.slug}-v${blueprint.version}.zip`,
            whatItControls:
              'Packages all generated PHP, CSS, JS, HTML block templates, theme.json v3, README.txt, and a 1200x900 screenshot.png inside a single root folder ready for WordPress -> Appearance -> Themes -> Upload Theme. Recent Themes saves up to 8 iterations locally in your browser.',
            wordPressImpact:
              'Produces a self-contained, production-ready WordPress 6.7+ theme archive with zero external build step required.',
            action: { label: 'Browse Theme Files', type: 'tab', target: 'files' },
          },
          {
            id: 'realtime-split-preview',
            name: 'Flicker-Free Real-Time Preview & CSS Split View',
            currentValue: 'Side-by-side live editing',
            whatItControls:
              'Keeps the live preview docked beside your color pickers, WCAG contrast guard, geometry sliders, and Custom CSS editor in CSS & Tokens. Token and CSS changes apply instantaneously without reloading the frame or losing your scroll position.',
            wordPressImpact:
              'Matches the exact CSS custom properties and custom style overrides written into style.css and theme.json.',
            action: { label: 'Open CSS & Tokens', type: 'tab', target: 'css' },
          },
          {
            id: 'direct-edit-interactive',
            name: 'Direct Edit Inline Copy & Interactive Preview Controls',
            currentValue: 'Click-to-edit + working slider/nav/cart',
            whatItControls:
              'Test your SlideStudio hero carousel, header dark-mode toggle, Shop/Course navigation, WooCommerce Add to Cart counter, and FormaForge/newsletter forms live inside the preview. Toggle Direct Edit to click and edit headlines, buttons, and card text right on the canvas.',
            wordPressImpact:
              'Every inline copy edit updates your active theme blueprint, Theme Files, exported ZIP, and cloud sync automatically.',
            action: { label: 'Open Live Preview', type: 'tab', target: 'preview' },
          },
          {
            id: 'live-ai-streaming',
            name: 'Live Streaming AI Generation & Refinement',
            currentValue: 'Progressive SSE updates',
            whatItControls:
              'Streams palette tokens, typography, hero copy, page sections, and custom CSS onto the preview canvas incrementally while AI generates or refines your theme, with a one-click Cancel button to restore your prior state safely.',
            wordPressImpact:
              'Produces the same validated, normalized WordPress 6.7+ theme blueprint with faster visual feedback.',
          },
          {
            id: 'cloud-sync-account',
            name: 'Google Account Sign-In & Cloud Theme Library',
            currentValue: 'Optional cross-device sync',
            whatItControls:
              'Sign in with Google from the workspace sub-toolbar to save and sync your WordPress theme blueprints across devices, or keep working locally as a guest. Local themes can be imported into your cloud library with one click.',
            wordPressImpact:
              'Only structured theme tokens, copy, and layout settings sync to your private account—binary reference images and brand logos stay strictly in your browser and exported ZIP.',
          },
        ],
      },
    ];
  }, [blueprint, generationMode, referenceImage]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredSections = useMemo(() => {
    return sections
      .filter((sec) => selectedCategory === 'all' || sec.id === selectedCategory)
      .map((sec) => {
        if (!normalizedQuery) return sec;
        const matchingOptions = sec.options.filter(
          (opt) =>
            opt.name.toLowerCase().includes(normalizedQuery) ||
            opt.whatItControls.toLowerCase().includes(normalizedQuery) ||
            opt.wordPressImpact.toLowerCase().includes(normalizedQuery) ||
            opt.currentValue.toLowerCase().includes(normalizedQuery) ||
            (opt.tip && opt.tip.toLowerCase().includes(normalizedQuery)),
        );
        return { ...sec, options: matchingOptions };
      })
      .filter((sec) => sec.options.length > 0);
  }, [sections, selectedCategory, normalizedQuery]);

  const totalMatches = filteredSections.reduce((sum, sec) => sum + sec.options.length, 0);

  return (
    <div className="flex-1 overflow-auto p-5 sm:p-6 lg:p-8 bg-[#F8F9FA]">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header & Search */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 mb-1">
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Theme Generator Reference</span>
            </div>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Every Option Explained
            </h2>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              See what each sidebar control, token, plugin setting, and theme system switch does in
              your exported WordPress ZIP—alongside your currently active value.
            </p>
          </div>

          <div className="relative w-full sm:w-72 shrink-0">
            <label htmlFor="options-guide-search" className="sr-only">
              Filter theme options
            </label>
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="options-guide-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter options (e.g. Elementor, CSS, Shop)..."
              className="w-full min-h-[40px] pl-9 pr-8 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear option search"
                className="p-1 text-slate-400 hover:text-slate-700 absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-1 border-b border-slate-200">
          <div
            role="tablist"
            aria-label="Option categories"
            className="flex flex-wrap items-center gap-1.5 pb-2.5"
          >
            {CATEGORY_FILTERS.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`min-h-[34px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
          <span className="text-xs text-slate-500 tabular-nums pb-2.5">
            {totalMatches} {totalMatches === 1 ? 'option' : 'options'} shown
          </span>
        </div>

        {/* Empty Search State */}
        {filteredSections.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-900">
              No options matched &ldquo;{searchQuery}&rdquo;
            </p>
            <p className="text-xs text-slate-500">
              Try searching for a plugin name (SlideStudio, FormaForge), Recent Posts, Logo,
              WooCommerce, LearnDash, Elementor, or Typography.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
              }}
              className="mt-2 inline-flex items-center px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 cursor-pointer"
            >
              Reset filter
            </button>
          </div>
        ) : (
          <div className="space-y-7">
            {filteredSections.map((section) => (
              <section
                key={section.id}
                aria-labelledby={`guide-section-${section.id}`}
                className="space-y-3"
              >
                <div>
                  <h3
                    id={`guide-section-${section.id}`}
                    className="font-display text-base font-semibold text-slate-900"
                  >
                    {section.number}. {section.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">{section.description}</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200 overflow-hidden">
                  {section.options.map((opt) => (
                    <div key={opt.id} className="p-4 sm:p-5 space-y-2.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h4 className="text-sm font-semibold text-slate-900">{opt.name}</h4>
                        <span className="font-mono text-xs text-slate-600 tabular-nums">
                          Active: <strong className="font-semibold text-slate-900">{opt.currentValue}</strong>
                        </span>
                      </div>

                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                        {opt.whatItControls}
                      </p>

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-slate-100 text-xs">
                        <p className="text-slate-600">
                          <span className="font-semibold text-slate-800">Exported impact:</span>{' '}
                          {opt.wordPressImpact}
                        </p>

                        {opt.action && (
                          <button
                            type="button"
                            onClick={() => {
                              if (opt.action!.type === 'file') {
                                onInspectFile(opt.action!.target);
                              } else {
                                onJumpToTab(opt.action!.target as WorkspaceTab);
                              }
                            }}
                            className="self-start sm:self-auto shrink-0 font-medium text-blue-600 hover:text-blue-800 underline underline-offset-2 cursor-pointer whitespace-nowrap"
                          >
                            {opt.action.label}
                          </button>
                        )}
                      </div>

                      {opt.tip && (
                        <p className="text-xs text-slate-500">
                          <span className="font-semibold text-slate-700">Tip:</span> {opt.tip}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
