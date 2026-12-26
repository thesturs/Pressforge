import { CheckCircle2, MinusCircle } from 'lucide-react';
import type { BundledPluginZipAsset, WordPressThemeBlueprint } from '../types/theme';
import {
  deriveBrandMonogram,
  normalizePluginPackageUrl,
  resolveBrandLogoConfig,
  resolveCustomFieldsConfig,
  resolveKadenceConfig,
  resolvePluginInstallerConfig,
  resolveRecentPostsConfig,
  resolveSeoConfig,
} from '../utils/sanitizers';
import { resolveEffectiveMegaMenu } from '../utils/megaMenu';
import { getThemeUpdaterResolvedDetails } from '../utils/wpThemeUpdaterGenerator';

interface PluginCompatPanelProps {
  blueprint: WordPressThemeBlueprint;
  bundledPluginAssets?: Record<string, BundledPluginZipAsset>;
  onInspectFile: (path: string) => void;
}

interface CompatRow {
  name: string;
  enabled: boolean;
  supportKey: string;
  binding: string;
  cssScope: string;
  targetFile: string;
  actionLabel: string;
  summary: string;
}

export function PluginCompatPanel({
  blueprint,
  bundledPluginAssets = {},
  onInspectFile,
}: PluginCompatPanelProps) {
  const { slideStudioPro: ss, formaForge: ff } = blueprint.plugins;
  const { woocommerce: wc, learnDash: ld, themeSystems: ts } = blueprint.ecosystem;
  const rp = resolveRecentPostsConfig(blueprint.recentPostsConfig);
  const logoCfg = resolveBrandLogoConfig(blueprint.chrome);
  const brandMonogram = deriveBrandMonogram(blueprint.themeName);
  const megaCfg = resolveEffectiveMegaMenu(blueprint);
  const megaParentCount = megaCfg.items.filter(
    (item) => item.parentId === null && item.isMegaMenu,
  ).length;
  const k = resolveKadenceConfig(blueprint.ecosystem);
  const seo = resolveSeoConfig(blueprint.ecosystem);
  const cf = resolveCustomFieldsConfig(blueprint.ecosystem);
  const installer = resolvePluginInstallerConfig(blueprint.plugins);
  const activeInstallerPlugins = installer.enabled
    ? installer.plugins.filter((p) => p.enabled)
    : [];
  const bundledZipCount = activeInstallerPlugins.filter(
    (p) => p.sourceType === 'bundled' && Boolean(bundledPluginAssets[p.id]),
  ).length;
  const urlReadyCount = activeInstallerPlugins.filter((p) => {
    if (p.sourceType !== 'url') return false;
    const check = normalizePluginPackageUrl(p.sourceUrl);
    return check.valid && Boolean(check.normalizedUrl);
  }).length;
  const updaterDetails = getThemeUpdaterResolvedDetails(blueprint);

  const activeHeaderRows = [
    k.headerRows.topRowEnabled ? 'Top' : null,
    k.headerRows.mainRowEnabled ? 'Main' : null,
    k.headerRows.bottomRowEnabled ? 'Bottom' : null,
  ]
    .filter(Boolean)
    .join('/');

  const activeFooterRows = [
    k.footerRows.topRowEnabled ? 'Top' : null,
    k.footerRows.middleRowEnabled ? 'Middle' : null,
    k.footerRows.bottomRowEnabled ? 'Bottom' : null,
  ]
    .filter(Boolean)
    .join('/');

  const kadenceRows: CompatRow[] = [
    {
      name: '9-Token Global Palette & Dynamic Styles',
      enabled: k.dynamicStyles,
      supportKey: 'inc/components/styles.php (--global-palette1..9)',
      binding: 'kadence_dynamic_css filter -> wp_add_inline_style',
      cssScope: ':root, [data-theme="dark"], .pf-container',
      targetFile: 'inc/components/styles.php',
      actionLabel: 'Inspect PHP',
      summary:
        'Emits Kadence-standard --global-palette1..9 tokens (light & dark), highlight/button companions, normal/narrow/full-width container widths, and minified dynamic CSS.',
    },
    {
      name: '3-Row Header & Footer Builder',
      enabled: true,
      supportKey: 'inc/components/header-footer-builder.php',
      binding: `Header: ${activeHeaderRows || 'None'} · Footer: ${activeFooterRows || 'None'}`,
      cssScope: '.site-top/main/bottom-header-wrap, .site-*-footer-wrap',
      targetFile: 'inc/components/header-footer-builder.php',
      actionLabel: 'Inspect PHP',
      summary:
        'Registers Kadence-style Top/Main/Bottom header rows, Mobile Drawer support, and Top/Middle/Bottom footer rows bridged directly to your Navigation & Footer Widget Builder.',
    },
    {
      name: 'Native WordPress Mega Menu & Widget Areas',
      enabled: megaCfg.enabled,
      supportKey: `inc/mega-menu.php (${megaCfg.triggerMode} · ${megaParentCount} active panels)`,
      binding: 'Appearance -> Menus custom fields + Walker_Nav_Menu + mega-menu-1..4 sidebars',
      cssScope: '.pf-mega-panel, .pf-mega-grid, .pf-mega-promo, .pf-mega-widget-slot',
      targetFile: 'inc/mega-menu.php',
      actionLabel: 'Inspect PHP',
      summary:
        'Automatically enabled and seeded from current published pages with nested 2–4 column Mega Menus, inline SVG icons, badges, descriptions, featured image cards, promo cards, and live dynamic_sidebar() widget areas (mega-menu-1..4)—zero external Mega Menu plugin needed.',
    },
    {
      name: 'Modular Components & Hooks',
      enabled: k.modularComponents,
      supportKey: 'inc/components/layout.php + hooks.php',
      binding: 'kadence_before_* / kadence_after_* / sidebars',
      cssScope: `.pf-layout-${k.defaultSidebarLayout}, .pf-container-${k.contentContainerMode}`,
      targetFile: 'inc/components/layout.php',
      actionLabel: 'Inspect PHP',
      summary: `Standalone Kadence layout architecture (${k.defaultSidebarLayout}, ${k.contentContainerMode} container) with modular hook dispatchers across header, content, single entries, sidebars, and footer.`,
    },
    {
      name: 'Post & Page Layout Settings Metabox',
      enabled: k.postSettingsMetabox,
      supportKey: 'inc/components/meta.php (public post types)',
      binding: 'Layout, Container & Header/Footer visibility meta',
      cssScope: 'Per-page Kadence layout overrides',
      targetFile: 'inc/components/meta.php',
      actionLabel: 'Inspect PHP',
      summary:
        'Nonce-verified, capability-checked editor metabox for per-page sidebar placement, normal/narrow/full-width containers, and chrome visibility toggles.',
    },
    {
      name: 'Kadence Hooked Elements Engine',
      enabled: k.hookedElements,
      supportKey: 'inc/components/elements.php',
      binding: '{prefix}_hooked_elements filter',
      cssScope: 'Conditional hook injection at wp action',
      targetFile: 'inc/components/elements.php',
      actionLabel: 'Inspect PHP',
      summary:
        'Declarative Hooked Elements engine targeting front_page, singular, archive, woocommerce, or learndash views with zero overhead on non-matching pages.',
    },
    {
      name: 'Local Font Library & Zero-jQuery',
      enabled: true,
      supportKey: `Font Delivery: ${k.fontDelivery}`,
      binding: 'WP 6.5+ Font Library + deferred vanilla JS',
      cssScope: 'Zero jQuery dependency · defer strategy',
      targetFile: 'inc/components/fonts.php',
      actionLabel: 'Inspect PHP',
      summary:
        k.fontDelivery === 'local-library'
          ? 'Prioritizes self-hosted /assets/fonts/fonts.css and the WordPress Font Library to eliminate third-party font requests by default.'
          : k.fontDelivery === 'system-stack'
            ? 'Zero-network system typography stack for fastest possible Largest Contentful Paint (LCP).'
            : 'Preconnected Google Fonts stylesheet with display=swap and zero-jQuery deferred interactive scripts.',
    },
    {
      name: 'Unified 3-Step Theme Setup & JSON Settings Transfer',
      enabled: true,
      supportKey: 'inc/theme-setup.php (Appearance -> Theme Setup)',
      binding: 'Plugins + Starter Pages/Widgets/Posts + Customizer & JSON Transfer',
      cssScope: 'WP Admin Launch Checklist + Theme Options Customizer Panel',
      targetFile: 'inc/theme-setup.php',
      actionLabel: 'Inspect PHP',
      summary:
        'Unifies companion plugin installation, non-destructive starter pages/menus/widgets/posts seeding (auto-seeded on activation plus manual AJAX button), Customizer deep-links under one Theme Options panel, and allowlisted JSON settings export/import.',
    },
    {
      name: 'Monogram Logo Placeholder & Text Fallback',
      enabled: true,
      supportKey: `header.php · Mode: ${logoCfg.logoDisplayMode} · Monogram: ${brandMonogram}`,
      binding: 'Custom Logo -> Bundled Logo -> Monogram Badge + Site Title -> Text Only',
      cssScope: '.site-branding__monogram, .site-branding__text-stack, .site-branding__tagline',
      targetFile: 'header.php',
      actionLabel: 'Inspect PHP',
      summary: `Renders a rounded "${brandMonogram}" monogram icon badge beside the site title before a custom logo is uploaded, or switches cleanly to styled site title text${logoCfg.showSiteTagline ? ' with site tagline' : ''} whenever the logo is disabled or removed in Studio or WordPress Customizer.`,
    },
    {
      name: 'Preconfigured 3-Page Setup, Starter Widgets & Sample Posts',
      enabled: true,
      supportKey: 'inc/components/starter-setup.php + home.php + page-contact-us.php',
      binding: 'after_switch_theme + manual AJAX runner + homepage-hero & footer-1..N widgets',
      cssScope: '.pf-blog-filters, .pf-contact-grid, primary/footer menus',
      targetFile: 'inc/components/starter-setup.php',
      actionLabel: 'Inspect PHP',
      summary: `Non-destructively creates Home, Blog, and Contact Us pages, binds front-page.php as a static front page, builds the Basic Navigation menu (${blueprint.navItems.join(', ')}), and seeds starter Homepage Hero, Footer widgets, and sample posts on fresh installs without overwriting existing content.`,
    },
    {
      name: 'Standard front-page.php Full-Width Hero & Page Title Band',
      enabled: true,
      supportKey: 'front-page.php + homepage-hero sidebar + page-title-band.php',
      binding: 'Appearance > Widgets > Homepage Full-Width Hero Slider + SlideStudio Pro fallback',
      cssScope: '.pf-front-hero-fullwidth (Home Only) · .pf-page-title-band (Standard Pages)',
      targetFile: 'front-page.php',
      actionLabel: 'Inspect PHP',
      summary:
        'Uses standard WordPress Template Hierarchy in Hybrid PHP mode so front-page.php renders the full-width Homepage Hero Slider widget area (with SlideStudio Pro fallback) exclusively on the homepage, while page.php, home.php, and page-contact-us.php share the unified header, navigation, and Page Title Band with zero hero slider.',
    },
  ];

  const customPlugins: CompatRow[] = [
    {
      name: 'SlideStudio Pro',
      enabled: ss.enabled,
      supportKey: 'slidestudio-pro',
      binding: `[${ss.shortcodeTag} id="hero"]`,
      cssScope: `.${ss.cssPrefix}-*`,
      targetFile: 'template-parts/hero-slidestudio.php',
      actionLabel: 'Inspect PHP',
      summary: `Responsive ${ss.aspectRatio} hero stage (${ss.heroHeightMode}), orientation-change refresh hook in theme.js, and theme-token caption & control styling.`,
    },
    {
      name: 'Native WordPress Recent Posts Grid',
      enabled: rp.enabled,
      supportKey: 'WP_Query (post_type => post) + Customizer Controls',
      binding: `front-page.php + template-parts/content-post-card.php (${rp.postCount} posts)`,
      cssScope: '.pf-recent-posts-grid, .pf-post-card, .pf-pagination',
      targetFile: 'template-parts/content-post-card.php',
      actionLabel: 'Inspect PHP',
      summary: `${rp.columns}-column responsive native WordPress post card grid (${rp.cardDensity} spacing) with zero plugin dependency, 4:3 featured image framing, category/date metadata, and Customizer toggles.`,
    },
    {
      name: 'FormaForge',
      enabled: ff.enabled,
      supportKey: 'formaforge',
      binding: `[${ff.shortcodeTag} id="primary"]`,
      cssScope: `.${ff.cssPrefix}-*`,
      targetFile: 'template-parts/section-formaforge.php',
      actionLabel: 'Inspect PHP',
      summary: `Theme-matched "${ff.formStyle}" input styling, WCAG focus rings, accessible validation colors, and ${ff.enableMultiStepStyles ? 'multi-step progress bar styles' : 'single-step form flow'}.`,
    },
    {
      name: 'One-Click Companion Plugin Installer',
      enabled: activeInstallerPlugins.length > 0,
      supportKey: 'inc/plugin-installer.php (WP Plugin_Upgrader AJAX)',
      binding: `${activeInstallerPlugins.length} plugins · ${bundledZipCount} bundled ZIP · ${urlReadyCount} URL/GitHub`,
      cssScope: 'WP Admin Notice + Appearance -> Theme Setup (Step 1)',
      targetFile: 'inc/plugin-installer.php',
      actionLabel: 'Inspect PHP',
      summary: `Displays a dismissible WordPress Admin notice and embeds Step 1 inside Appearance -> Theme Setup with one-click Install & Activate buttons (and Install & Activate All) for ${activeInstallerPlugins.map((p) => p.name).join(', ') || 'your configured plugins'}, complete with GitHub folder normalization and capability/nonce verification.`,
    },
    {
      name: 'Native WordPress Theme Auto-Updater',
      enabled: updaterDetails.isActive,
      supportKey: updaterDetails.isActive
        ? `inc/theme-updater.php (${updaterDetails.sourceMode})`
        : 'Disabled (configure in Plugins & Features)',
      binding: updaterDetails.isActive
        ? `pre_set_site_transient_update_themes · ${updaterDetails.summaryLabel}`
        : 'Dashboard -> Updates & Appearance -> Themes hook',
      cssScope: 'Update URI in style.css + Appearance -> Theme Setup (Step 4)',
      targetFile: updaterDetails.isActive ? 'inc/theme-updater.php' : 'inc/theme-setup.php',
      actionLabel: 'Inspect PHP',
      summary: updaterDetails.isActive
        ? `Checks ${updaterDetails.summaryLabel} with 12-hour transient caching, injects native WordPress updates into Dashboard -> Updates and Appearance -> Themes, normalizes extracted ZIP folder names to match the active theme slug, and provides a manual Check for Updates Now card under Appearance -> Theme Setup.`
        : 'Enable Theme Auto-Updates in Wizard Step 5 or the Sidebar to update exported themes natively from GitHub Releases/Branches, a shared Google Drive folder, both together, or a custom HTTPS JSON manifest.',
    },
  ];

  const ecosystemRows: CompatRow[] = [
    {
      name: 'Yoast SEO & Rank Math',
      enabled: seo.enabled,
      supportKey: 'yoast_breadcrumb / rank_math_the_breadcrumbs',
      binding: 'kadence_before_main_content + schema de-dup',
      cssScope: '.pf-breadcrumbs',
      targetFile: 'inc/seo-compat.php',
      actionLabel: 'Inspect PHP',
      summary: `${seo.renderBreadcrumbs ? 'Auto-renders accessible breadcrumbs on interior pages' : 'Breadcrumbs disabled'}${seo.deduplicateSchema ? ' and suppresses duplicate theme microdata whenever Yoast or Rank Math outputs JSON-LD.' : '.'}`,
    },
    {
      name: 'ACF & Meta Box (CPT)',
      enabled: cf.enabled,
      supportKey: 'get_field() / rwmb_meta() helper wrapper',
      binding: 'Dynamic field API + CPT single content hooks',
      cssScope: '.pf-cpt-single, .pf-compat-acf, .pf-compat-metabox',
      targetFile: 'inc/custom-fields-compat.php',
      actionLabel: 'Inspect PHP',
      summary:
        'Safe dynamic field lookup across ACF, Meta Box, and native post meta plus custom post type body classes and single-view hooks.',
    },
    {
      name: 'WooCommerce Core',
      enabled: wc.enabled,
      supportKey: 'woocommerce + wc-product-gallery-*',
      binding: 'loop_shop_columns & conditional asset loader',
      cssScope: '.woocommerce ul.products',
      targetFile: 'assets/css/woocommerce-compat.css',
      actionLabel: 'Inspect CSS',
      summary: `${wc.shopColumns}-column responsive product grid, zoom/lightbox/slider gallery support, mobile-safe cart tables, and checkout input tokens.`,
    },
    {
      name: 'LearnDash 3.0 (LD30)',
      enabled: ld.enabled,
      supportKey: "add_theme_support('learndash')",
      binding: 'LD30 conditional stylesheet & body markers',
      cssScope: '.learndash-wrapper, .ld-course-list-items',
      targetFile: 'assets/css/learndash-compat.css',
      actionLabel: 'Inspect CSS',
      summary: `${ld.courseColumns}-column responsive course grid, theme-synced progress bars, lesson status lists, and touch-friendly study controls.`,
    },
    {
      name: 'Gutenberg Full Site Editing (Optional Block Templates)',
      enabled: ts.gutenbergFse,
      supportKey: 'theme.json v3 + block-template-parts',
      binding: ts.gutenbergFse
        ? 'templates/front-page.html, templates/index.html & parts/*.html'
        : 'Hybrid PHP Mode (theme.json v3 active; front-page.php loads)',
      cssScope: '.wp-block-group, .alignwide, .alignfull',
      targetFile: ts.gutenbergFse ? 'templates/front-page.html' : 'theme.json',
      actionLabel: ts.gutenbergFse ? 'Inspect HTML' : 'Inspect JSON',
      summary:
        'Disabled by default so WordPress runs in Hybrid PHP mode and actively loads front-page.php, header.php, and page.php while still providing theme.json v3 and Gutenberg alignfull support. Enable only if you want full Block Theme HTML templates.',
    },
    {
      name: 'Elementor & Elementor Pro',
      enabled: ts.elementorThemeBuilder,
      supportKey: 'elementor/theme/register_locations',
      binding: 'register_all_core_location() & elementor_theme_do_location()',
      cssScope: '.elementor-page, .pf-compat-elementor',
      targetFile: 'inc/theme-systems-compat.php',
      actionLabel: 'Inspect PHP',
      summary:
        'Header, footer, single, and archive templates gracefully yield to Elementor Pro Theme Builder with safe fallbacks when inactive.',
    },
    {
      name: 'Bricks, Beaver Builder & Divi',
      enabled: ts.pageBuilderCanvas,
      supportKey: 'FLThemeBuilderLayoutData + Bricks token sync',
      binding: 'page-templates/template-builder-canvas.php',
      cssScope: '.pf-builder-canvas, .pf-compat-bricks, .pf-compat-beaver-builder',
      targetFile: 'page-templates/template-builder-canvas.php',
      actionLabel: 'Inspect PHP',
      summary:
        'Zero-constraint full-width builder canvas template, Beaver Themer header/footer hooks, and Bricks token integration synchronized with Layout Controls.',
    },
    {
      name: 'Universal Theme Hook Bridge',
      enabled: ts.themeHookBridge,
      supportKey: 'Kadence, GeneratePress, Astra & THA',
      binding: 'kadence_* / generate_* / astra_* / tha_* actions',
      cssScope: 'Hook action bridge (zero CSS overhead)',
      targetFile: 'inc/theme-systems-compat.php',
      actionLabel: 'Inspect PHP',
      summary:
        'Dispatches standardized header, content, and footer hook aliases so third-party extensions and snippets attach cleanly without template edits.',
    },
  ];

  const renderTable = (rows: CompatRow[]) => (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <th className="py-3 px-4 w-[19%]">Integration</th>
              <th className="py-3 px-4 w-[11%] whitespace-nowrap">Status</th>
              <th className="py-3 px-4 w-[40%]">Theme Support &amp; Binding</th>
              <th className="py-3 px-4 w-[18%]">CSS / Hook Scope</th>
              <th className="py-3 px-4 w-[12%] text-right whitespace-nowrap">Source File</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rows.map((item) => (
              <tr key={item.name} className="align-top">
                <td className="py-3.5 px-4 font-semibold text-slate-900">{item.name}</td>
                <td className="py-3.5 px-4 whitespace-nowrap">
                  {item.enabled ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Enabled</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                      <MinusCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Disabled</span>
                    </span>
                  )}
                </td>
                <td className="py-3.5 px-4">
                  <div className="font-mono text-xs text-slate-900 break-words">
                    {item.supportKey}
                  </div>
                  <div className="font-mono text-[11px] text-slate-500 mt-0.5 break-words">
                    {item.binding}
                  </div>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{item.summary}</p>
                </td>
                <td className="py-3.5 px-4 font-mono text-xs text-slate-700 break-words">
                  {item.cssScope}
                </td>
                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                  {item.enabled ? (
                    <button
                      type="button"
                      onClick={() => onInspectFile(item.targetFile)}
                      className="text-xs font-medium text-blue-600 hover:text-blue-800 underline underline-offset-2 cursor-pointer"
                    >
                      {item.actionLabel}
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">Omitted</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="flex-1 overflow-auto p-5 sm:p-6 lg:p-8 bg-[#F8F9FA]">
      <div className="max-w-5xl mx-auto space-y-8">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Kadence Architecture &amp; Plugin Compatibility
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Every exported ZIP is a standalone WordPress 6.7+ theme structured like Kadence WP—9-token Global Color Palette (--global-palette1..9), 3-row Header &amp; Footer Builder, Post Settings metabox, Hooked Elements, Local Font Library, and guarded bridges for your custom suite and popular plugins.
          </p>
        </div>

        <section aria-labelledby="kadence-core-matrix" className="space-y-3">
          <h3 id="kadence-core-matrix" className="font-display text-base font-semibold text-slate-900">
            01. Kadence Core Architecture
          </h3>
          {renderTable(kadenceRows)}
        </section>

        <section aria-labelledby="custom-plugins-matrix" className="space-y-3">
          <h3
            id="custom-plugins-matrix"
            className="font-display text-base font-semibold text-slate-900"
          >
            02. Companion Plugins &amp; Native Recent Posts (SlideStudio Pro, FormaForge)
          </h3>
          {renderTable(customPlugins)}
        </section>

        <section aria-labelledby="ecosystem-matrix" className="space-y-3">
          <h3 id="ecosystem-matrix" className="font-display text-base font-semibold text-slate-900">
            03. Popular WordPress Plugins &amp; Page Builders
          </h3>
          {renderTable(ecosystemRows)}
        </section>

        <section
          aria-labelledby="install-guide-heading"
          className="grid grid-cols-1 md:grid-cols-2 gap-6"
        >
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
            <h3
              id="install-guide-heading"
              className="font-display text-base font-semibold text-slate-900"
            >
              WordPress 6.7+ Installation Steps
            </h3>
            <ol className="space-y-2 text-sm text-slate-600 list-decimal pl-5">
              <li>
                Click <strong>Export Theme ZIP</strong> to download{' '}
                <code className="font-mono text-xs">
                  {blueprint.slug}-v{blueprint.version}.zip
                </code>
                .
              </li>
              <li>
                In WordPress Admin, open{' '}
                <strong>Appearance &rarr; Themes &rarr; Add New &rarr; Upload Theme</strong>.
              </li>
              <li>
                Upload the ZIP archive, click <strong>Install Now</strong>, and activate{' '}
                <strong>{blueprint.themeName}</strong> (no external parent theme required). On
                first activation, the theme automatically creates missing <strong>Home</strong>,{' '}
                <strong>Blog</strong>, and <strong>Contact Us</strong> pages, configures Reading
                Settings, and assigns the <strong>Primary Navigation</strong> menu safely.
              </li>
              <li>
                Open <strong>Appearance &rarr; Theme Setup</strong> (or click <strong>Open Theme Setup</strong>{' '}
                in the WordPress Admin banner) to install companion plugins in one click, verify or re-run
                starter pages, widgets, and sample posts, jump directly to <strong>Theme Options</strong>{' '}
                in the Customizer, or transfer settings via JSON export/import.
              </li>
            </ol>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Performance &amp; Architecture Safeguards
            </h3>
            <ul className="space-y-2 text-sm text-slate-600 list-disc pl-5">
              <li>
                Dynamic inline CSS (<code className="font-mono text-xs">inc/components/styles.php</code>)
                compiles the 9-token Global Color Palette and active layout rules without bloat.
              </li>
              <li>
                Every plugin integration is guarded by{' '}
                <code className="font-mono text-xs">function_exists()</code>,{' '}
                <code className="font-mono text-xs">class_exists()</code>, or{' '}
                <code className="font-mono text-xs">defined()</code> checks so deactivating any
                plugin never causes errors.
              </li>
              <li>
                Yoast SEO &amp; Rank Math schema de-duplication prevents duplicate structured data
                warnings automatically.
              </li>
              <li>
                Zero-jQuery deferred scripts, Local Font Library readiness, fluid{' '}
                <code className="font-mono text-xs">clamp()</code> scales, and 44px touch targets
                keep Core Web Vitals fast on every device.
              </li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
