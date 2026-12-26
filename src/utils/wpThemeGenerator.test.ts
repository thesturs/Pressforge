import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { DEFAULT_THEME_BLUEPRINT } from './themePresets';
import { deriveKadencePalette } from './kadencePalette';
import {
  deriveBrandMonogram,
  escapePhpSingleQuoted,
  normalizeBlueprint,
  normalizeGitHubThemeRepoUrl,
  normalizeGoogleDriveFolderUrl,
  normalizePluginPackageUrl,
  normalizeThemeUpdateManifestUrl,
  resolveBrandLogoConfig,
  resolveHeaderHeightConfig,
  resolvePluginInstallerConfig,
  resolveRecentPostsConfig,
  resolveThemeUpdaterConfig,
  sanitizeChromeConfig,
  sanitizeCssClassPrefix,
  sanitizeCustomCss,
  sanitizeDarkModeConfig,
  sanitizeFontFamily,
  sanitizeHexColor,
  sanitizeShortcodeTag,
  sanitizeSlug,
  sanitizeStudioDefaultStack,
} from './sanitizers';
import {
  applyDefaultStackToBlueprint,
  extractDefaultStackFromBlueprint,
} from './defaultStack';
import {
  getBundledPluginZipRelativePath,
  inspectUploadedPluginZip,
} from './pluginInstaller';
import {
  buildBlueprintWithDriveUpdater,
  buildDriveReleaseManifestJson,
  bumpSemver,
  getCanonicalDriveFolderUrl,
} from './googleDrive';
import { buildSampleThemeUpdateManifestJson } from './wpThemeUpdaterGenerator';
import {
  BODY_FONT_OPTIONS,
  DISPLAY_FONT_OPTIONS,
  TYPOGRAPHY_PAIRINGS,
  buildGoogleFontsCssUrl,
  filterTypographyPairings,
  findMatchingPairing,
  getFontFallbackStack,
  getFontGenericCategory,
} from './typographyPairings';
import {
  FOOTER_WIDGET_CATALOG,
  FOOTER_WIDGET_PRESETS,
  HEADER_WIDGET_CATALOG,
  HEADER_WIDGET_PRESETS,
  clampFooterWidgetsToColumns,
  createFooterWidget,
  createHeaderWidget,
  moveFooterWidgetToColumn,
  moveHeaderWidgetToZone,
  reorderFooterWidgetInColumn,
  reorderHeaderWidgetInZone,
  sanitizeFooterWidgets,
  sanitizeHeaderWidgets,
  sanitizeWidgetUrl,
  updateChromeWithWidgetSync,
} from './chromeWidgets';
import { generateWordPressThemeFiles } from './wpThemeGenerator';
import { buildPreviewSrcDoc } from './previewRenderer';
import {
  addMegaMenuCustomLink,
  addMegaMenuPageItems,
  addMegaMenuWidgetItem,
  applyMegaMenuPreset,
  buildDefaultMegaMenuFromBlueprint,
  canIndentMegaMenuItem,
  canOutdentMegaMenuItem,
  clampMegaMenuMobileBreakpoint,
  extractTopLevelNavLabels,
  getMegaMenuItemDepth,
  indentMegaMenuItem,
  moveMegaMenuItem,
  outdentMegaMenuItem,
  removeMegaMenuItem,
  reorderMegaMenuItemDrag,
  resolveEffectiveMegaMenu,
  resolveMegaMenuMobileSettings,
  sanitizeMegaMenuConfig,
  syncMegaMenuWithCurrentPages,
} from './megaMenu';
import { createWordPressThemeZip } from './zipExporter';
import {
  getHeroAssetRelativePath,
  getLogoAssetRelativePath,
  validateReferenceImagePayload,
} from './imageValidation';
import {
  auditPaletteContrast,
  autoFixPaletteContrast,
  deriveDarkPaletteFromLight,
  getContrastRatio,
} from './contrast';
import {
  buildCompactRefineContext,
  buildDynamicThemeSchema,
  buildRefinePatchSchema,
  createBoundedLruCache,
  FAST_MODEL_NAME,
  getModelConfigForMode,
  mergeBlueprintPatch,
  QUALITY_MODEL_NAME,
  sanitizeGenerationMode,
} from './aiOptimization';
import {
  describeStreamingStage,
  extractCompletedTopLevelFields,
} from './streamingParser';
import {
  analyzeThemeZip,
  buildCompactAuditPayload,
  buildThemeUpgradePlan,
  createDefaultUpgradeOptions,
  createSampleLegacyThemeZip,
  createSampleParentAndChildZips,
  exportUpgradedThemeZip,
  isUnsafeZipEntryPath,
} from './themeZipUpgrader';
import {
  applyWizardPalette,
  applyWizardSiteArchetype,
  detectMatchingPaletteId,
  syncNavItemsForModules,
  WIZARD_PALETTES,
  WIZARD_SITE_ARCHETYPES,
} from './wizardPresets';
import {
  applyInlineFieldEdit,
  buildPreviewStructuralKey,
  buildPreviewStylePatch,
  buildPreviewTextMap,
  isAllowedEditableField,
} from './previewBridge';

test('sanitizers strictly clean slugs, PHP strings, shortcodes, colors, and CSS', () => {
  assert.equal(sanitizeSlug('  Nordic Studio & Co!! '), 'nordic-studio-co');
  assert.equal(sanitizeSlug('***'), 'pressforge-theme');
  assert.equal(escapePhpSingleQuoted("Studio's \\ Theme\nLine2"), "Studio\\'s \\\\ Theme Line2");
  assert.equal(sanitizeShortcodeTag('[slidestudio_pro!@#]', 'fallback'), 'slidestudio_pro');
  assert.equal(sanitizeCssClassPrefix('123bad', 'formaforge'), 'formaforge');
  assert.equal(sanitizeHexColor('#abc', '#000000'), '#AABBCC');
  assert.equal(sanitizeHexColor('not-a-color', '#1E3A5F'), '#1E3A5F');

  const dirtyCss = `.x { color: red; }</style><script>alert(1)</script> @import url("https://evil.test");`;
  const cleanedCss = sanitizeCustomCss(dirtyCss);
  assert.equal(cleanedCss.includes('<script>'), false);
  assert.equal(cleanedCss.includes('</style>'), false);
  assert.equal(cleanedCss.includes('@import'), false);
});

test('generateWordPressThemeFiles creates complete WP 6.7+ structure with Native Recent Posts, Theme Setup, and Companion Plugins', () => {
  const files = generateWordPressThemeFiles(DEFAULT_THEME_BLUEPRINT);
  const byPath = new Map(files.map((f) => [f.path, f]));

  const requiredPaths = [
    'style.css',
    'theme.json',
    'functions.php',
    'inc/theme-setup.php',
    'inc/plugin-compat.php',
    'assets/css/plugins-compat.css',
    'header.php',
    'footer.php',
    'front-page.php',
    'index.php',
    'archive.php',
    'single.php',
    'page.php',
    '404.php',
    'template-parts/hero-slidestudio.php',
    'template-parts/content-post-card.php',
    'template-parts/section-formaforge.php',
    'assets/js/theme.js',
    'README.txt',
  ];

  for (const reqPath of requiredPaths) {
    assert.ok(byPath.has(reqPath), `Expected generated file ${reqPath}`);
  }
  assert.equal(byPath.has('template-parts/content-bulkcraft.php'), false);

  // Valid JSON in theme.json
  const themeJson = JSON.parse(byPath.get('theme.json')!.content);
  assert.equal(themeJson.version, 3);
  assert.equal(themeJson.settings.custom.pluginSupport.slideStudioPro, true);
  assert.equal(themeJson.settings.custom.pluginSupport.formaForge, true);
  assert.equal(themeJson.settings.custom.pluginSupport.recentPostsGrid, true);
  assert.equal(themeJson.settings.custom.pluginSupport.themeSetup, true);

  // Plugin compat PHP declarations (WP BulkCraft permanently removed)
  const compatPhp = byPath.get('inc/plugin-compat.php')!.content;
  assert.ok(compatPhp.includes("add_theme_support(\n\t\t'slidestudio-pro'"));
  assert.equal(compatPhp.includes('wp-bulkcraft'), false);
  assert.ok(compatPhp.includes("add_theme_support(\n\t\t'formaforge'"));

  // WordPress theme header in style.css
  const styleCss = byPath.get('style.css')!.content;
  assert.ok(styleCss.includes('Theme Name: Atelier Nord'));
  assert.ok(styleCss.includes('Tested up to: 6.7'));
  assert.ok(styleCss.includes('Text Domain: atelier-nord'));
});

test('disabling plugins omits plugin-specific template parts and reflects custom shortcodes', () => {
  const customBp = {
    ...DEFAULT_THEME_BLUEPRINT,
    themeName: 'Kinetix Grid',
    slug: 'kinetix-grid',
    plugins: {
      slideStudioPro: {
        ...DEFAULT_THEME_BLUEPRINT.plugins.slideStudioPro,
        enabled: true,
        shortcodeTag: 'ssp_hero_deck',
        cssPrefix: 'ssp',
      },
      formaForge: {
        ...DEFAULT_THEME_BLUEPRINT.plugins.formaForge,
        enabled: true,
        shortcodeTag: 'ff_lead_form',
        cssPrefix: 'fform',
      },
    },
  };

  const files = generateWordPressThemeFiles(customBp);
  const paths = files.map((f) => f.path);

  assert.ok(paths.includes('template-parts/hero-slidestudio.php'));
  assert.ok(paths.includes('template-parts/section-formaforge.php'));
  assert.ok(paths.includes('template-parts/content-post-card.php'));
  assert.equal(paths.includes('template-parts/content-bulkcraft.php'), false);

  const heroPhp = files.find((f) => f.path === 'template-parts/hero-slidestudio.php')!.content;
  assert.ok(heroPhp.includes('[ssp_hero_deck id="hero"]'));

  const formPhp = files.find((f) => f.path === 'template-parts/section-formaforge.php')!.content;
  assert.ok(formPhp.includes('[ff_lead_form id="primary"]'));
});

test('previewRenderer produces script-free sanitized HTML across Home, Shop, and Course views', () => {
  const bpWithInjection = {
    ...DEFAULT_THEME_BLUEPRINT,
    themeName: 'Studio <script>alert(1)</script>',
    customCss: 'body { color: inherit; }</style><script>evil()</script>',
  };

  const homeHtml = buildPreviewSrcDoc(bpWithInjection, { showPluginRegions: true, page: 'home' });
  assert.equal(homeHtml.includes('<script>'), false);
  assert.ok(homeHtml.includes('&lt;script&gt;'));
  assert.ok(homeHtml.includes('SlideStudio Pro'));
  assert.ok(homeHtml.includes('Native WordPress Recent Posts'));
  assert.equal(homeHtml.includes('WP BulkCraft'), false);
  assert.ok(homeHtml.includes('FormaForge'));

  const shopHtml = buildPreviewSrcDoc(bpWithInjection, { showPluginRegions: true, page: 'shop' });
  assert.equal(shopHtml.includes('<script>'), false);
  assert.ok(shopHtml.includes('wc-product-card'));
  assert.ok(shopHtml.includes('WooCommerce Storefront'));
  assert.ok(shopHtml.includes('WooCommerce Core'));
  assert.ok(shopHtml.includes('Add to Cart'));

  const courseHtml = buildPreviewSrcDoc(bpWithInjection, {
    showPluginRegions: true,
    page: 'course',
  });
  assert.equal(courseHtml.includes('<script>'), false);
  assert.ok(courseHtml.includes('ld-course-card'));
  assert.ok(courseHtml.includes('LearnDash 3.0 Academy'));
  assert.ok(courseHtml.includes('.learndash-wrapper'));
  assert.ok(courseHtml.includes('Sample Lesson Outline (.ld-item-list)'));
});

test('generateWordPressThemeFiles includes WooCommerce, LearnDash 3.0, optional Gutenberg FSE, and universal builder hooks', () => {
  const fseEnabledBp = {
    ...DEFAULT_THEME_BLUEPRINT,
    ecosystem: {
      ...DEFAULT_THEME_BLUEPRINT.ecosystem,
      themeSystems: {
        ...DEFAULT_THEME_BLUEPRINT.ecosystem.themeSystems,
        gutenbergFse: true,
      },
    },
  };
  const files = generateWordPressThemeFiles(fseEnabledBp);
  const byPath = new Map(files.map((f) => [f.path, f]));

  const v11Paths = [
    'inc/woocommerce-compat.php',
    'assets/css/woocommerce-compat.css',
    'inc/learndash-compat.php',
    'assets/css/learndash-compat.css',
    'inc/theme-systems-compat.php',
    'page-templates/template-builder-canvas.php',
    'parts/header.html',
    'parts/footer.html',
    'templates/front-page.html',
    'templates/index.html',
    'templates/single.html',
    'templates/page.html',
  ];

  for (const p of v11Paths) {
    assert.ok(byPath.has(p), `Expected v1.1.0 file ${p}`);
  }

  // WooCommerce PHP & CSS
  const wcPhp = byPath.get('inc/woocommerce-compat.php')!.content;
  assert.ok(wcPhp.includes("add_theme_support( 'wc-product-gallery-zoom' )"));
  assert.ok(wcPhp.includes("add_theme_support( 'wc-product-gallery-lightbox' )"));
  assert.ok(wcPhp.includes("add_theme_support( 'wc-product-gallery-slider' )"));
  assert.ok(wcPhp.includes("add_filter( 'loop_shop_columns'"));
  const wcCss = byPath.get('assets/css/woocommerce-compat.css')!.content;
  assert.ok(wcCss.includes('.woocommerce ul.products'));

  // LearnDash 3.0 PHP & CSS
  const ldPhp = byPath.get('inc/learndash-compat.php')!.content;
  assert.ok(ldPhp.includes("add_theme_support(\n\t\t'learndash'"));
  assert.ok(ldPhp.includes("'template'       => 'ld30'"));
  const ldCss = byPath.get('assets/css/learndash-compat.css')!.content;
  assert.ok(ldCss.includes('.learndash-wrapper'));
  assert.ok(ldCss.includes('.ld-course-list-items'));

  // Elementor Pro + GeneratePress / Kadence / Astra / THA hook bridge
  const tsPhp = byPath.get('inc/theme-systems-compat.php')!.content;
  assert.ok(tsPhp.includes('register_all_core_location'));
  assert.ok(tsPhp.includes("do_action( 'generate_before_header' )"));
  assert.ok(tsPhp.includes("do_action( 'kadence_before_header' )"));
  assert.ok(tsPhp.includes("do_action( 'astra_header_before' )"));
  assert.ok(tsPhp.includes("do_action( 'tha_header_before' )"));

  // Elementor Theme Builder checks in core PHP templates
  assert.ok(byPath.get('header.php')!.content.includes("elementor_theme_do_location( 'header' )"));
  assert.ok(byPath.get('footer.php')!.content.includes("elementor_theme_do_location( 'footer' )"));
  assert.ok(byPath.get('single.php')!.content.includes("elementor_theme_do_location( 'single' )"));
  assert.ok(byPath.get('index.php')!.content.includes("elementor_theme_do_location( 'archive' )"));

  // Responsive multi-device guardrails in style.css
  const styleCss = byPath.get('style.css')!.content;
  assert.ok(styleCss.includes('overflow-x: clip'));
  assert.ok(styleCss.includes('env(safe-area-inset-left'));
  assert.ok(styleCss.includes('.pf-builder-canvas'));

  // theme.json v3 templateParts
  const themeJson = JSON.parse(byPath.get('theme.json')!.content);
  assert.ok(Array.isArray(themeJson.templateParts));
  assert.equal(themeJson.templateParts.length, 2);
});

test('createWordPressThemeZip exports a valid ZIP archive rooted under theme slug with screenshot.png and v1.1.0 ecosystem files', async () => {
  const result = await createWordPressThemeZip(DEFAULT_THEME_BLUEPRINT);
  assert.equal(result.filename, 'atelier-nord-v1.0.0.zip');
  assert.equal(result.folderName, 'atelier-nord');
  assert.ok(result.bytes.byteLength > 1000);

  const loaded = await JSZip.loadAsync(result.bytes);
  const entryNames = Object.keys(loaded.files);

  assert.ok(entryNames.includes('atelier-nord/style.css'));
  assert.ok(entryNames.includes('atelier-nord/theme.json'));
  assert.ok(entryNames.includes('atelier-nord/functions.php'));
  assert.ok(entryNames.includes('atelier-nord/inc/plugin-compat.php'));
  assert.ok(entryNames.includes('atelier-nord/assets/css/plugins-compat.css'));
  assert.ok(entryNames.includes('atelier-nord/inc/woocommerce-compat.php'));
  assert.ok(entryNames.includes('atelier-nord/assets/css/woocommerce-compat.css'));
  assert.ok(entryNames.includes('atelier-nord/inc/learndash-compat.php'));
  assert.ok(entryNames.includes('atelier-nord/assets/css/learndash-compat.css'));
  assert.ok(entryNames.includes('atelier-nord/inc/theme-systems-compat.php'));
  assert.ok(entryNames.includes('atelier-nord/front-page.php'));
  assert.ok(entryNames.includes('atelier-nord/template-parts/page-title-band.php'));
  assert.equal(entryNames.includes('atelier-nord/templates/index.html'), false);
  assert.ok(entryNames.includes('atelier-nord/screenshot.png'));

  const pngBytes = await loaded.file('atelier-nord/screenshot.png')!.async('uint8array');
  // Verify PNG magic signature: 89 50 4E 47
  assert.equal(pngBytes[0], 0x89);
  assert.equal(pngBytes[1], 0x50);
  assert.equal(pngBytes[2], 0x4e);
  assert.equal(pngBytes[3], 0x47);
});

test('validateReferenceImagePayload validates magic bytes, MIME allowlist, size, and influence mode', () => {
  const validPngBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

  const ok = validateReferenceImagePayload({
    mimeType: 'image/png',
    base64Data: validPngBase64,
    influenceMode: 'layout-match',
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.value.mimeType, 'image/png');
    assert.equal(ok.value.influenceMode, 'layout-match');
  }

  // Reject unsupported MIME (SVG)
  const svgRejected = validateReferenceImagePayload({
    mimeType: 'image/svg+xml',
    base64Data: validPngBase64,
    influenceMode: 'full-direction',
  });
  assert.equal(svgRejected.ok, false);

  // Reject mismatched magic bytes (plain text pretending to be PNG)
  const spoofedPng = validateReferenceImagePayload({
    mimeType: 'image/png',
    base64Data: Buffer.from('<script>alert(1)</script>').toString('base64'),
    influenceMode: 'palette-mood',
  });
  assert.equal(spoofedPng.ok, false);
});

test('bundled hero reference image wires into preview, PHP templates, and ZIP archive safely', async () => {
  const validPngBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';
  const heroAsset = {
    relativePath: getHeroAssetRelativePath('image/png'),
    mimeType: 'image/png' as const,
    base64Data: validPngBase64,
    dataUrl: `data:image/png;base64,${validPngBase64}`,
    sizeBytes: 68,
  };

  // Preview embeds valid data URL and blocks unsafe schemes
  const previewValid = buildPreviewSrcDoc(DEFAULT_THEME_BLUEPRINT, {
    page: 'home',
    heroImageDataUrl: heroAsset.dataUrl,
  });
  assert.ok(previewValid.includes(heroAsset.dataUrl));

  const previewMalicious = buildPreviewSrcDoc(DEFAULT_THEME_BLUEPRINT, {
    page: 'home',
    heroImageDataUrl: 'javascript:alert(1)',
  });
  assert.equal(previewMalicious.includes('javascript:alert(1)'), false);

  // PHP templates reference bundled hero asset path
  const files = generateWordPressThemeFiles(DEFAULT_THEME_BLUEPRINT, { heroAsset });
  const heroPhp = files.find((f) => f.path === 'template-parts/hero-slidestudio.php')!.content;
  assert.ok(heroPhp.includes("get_template_directory_uri() . '/assets/images/hero-reference.png'"));

  // ZIP includes binary asset file at expected path
  const zipRes = await createWordPressThemeZip(DEFAULT_THEME_BLUEPRINT, { heroAsset });
  const loaded = await JSZip.loadAsync(zipRes.bytes);
  assert.ok(Object.keys(loaded.files).includes('atelier-nord/assets/images/hero-reference.png'));
  const bundledBytes = await loaded
    .file('atelier-nord/assets/images/hero-reference.png')!
    .async('uint8array');
  assert.equal(bundledBytes[0], 0x89);
  assert.equal(bundledBytes[1], 0x50);
});

test('getModelConfigForMode and sanitizeGenerationMode route Fast vs High Quality cleanly', () => {
  assert.equal(sanitizeGenerationMode('fast'), 'fast');
  assert.equal(sanitizeGenerationMode('quality'), 'quality');
  assert.equal(sanitizeGenerationMode('unknown', 'fast'), 'fast');

  const fastCfg = getModelConfigForMode('fast');
  assert.equal(fastCfg.model, FAST_MODEL_NAME);
  assert.equal(fastCfg.thinkingLevel, 'minimal');

  const qualityCfg = getModelConfigForMode('quality');
  assert.equal(qualityCfg.model, QUALITY_MODEL_NAME);
  assert.equal(qualityCfg.thinkingLevel, 'medium');
});

test('buildDynamicThemeSchema omits disabled plugin, WooCommerce, and LearnDash fields', () => {
  const fullSchema = buildDynamicThemeSchema(
    DEFAULT_THEME_BLUEPRINT.plugins,
    DEFAULT_THEME_BLUEPRINT.ecosystem,
  ) as { properties: Record<string, unknown>; required: string[] };

  assert.ok('recentPostsItems' in fullSchema.properties);
  assert.ok('formaForgeSection' in fullSchema.properties);
  assert.ok('shopProducts' in fullSchema.properties);
  assert.ok('courseItems' in fullSchema.properties);

  const prunedSchema = buildDynamicThemeSchema(
    {
      ...DEFAULT_THEME_BLUEPRINT.plugins,
      formaForge: { ...DEFAULT_THEME_BLUEPRINT.plugins.formaForge, enabled: false },
    },
    {
      ...DEFAULT_THEME_BLUEPRINT.ecosystem,
      woocommerce: { ...DEFAULT_THEME_BLUEPRINT.ecosystem.woocommerce, enabled: false },
      learnDash: { ...DEFAULT_THEME_BLUEPRINT.ecosystem.learnDash, enabled: false },
    },
  ) as { properties: Record<string, unknown>; required: string[] };

  assert.ok('recentPostsItems' in prunedSchema.properties);
  assert.equal('formaForgeSection' in prunedSchema.properties, false);
  assert.equal('shopProducts' in prunedSchema.properties, false);
  assert.equal('courseItems' in prunedSchema.properties, false);
  assert.equal(prunedSchema.required.includes('shopProducts'), false);
  assert.equal(prunedSchema.required.includes('courseItems'), false);
  assert.ok(prunedSchema.required.includes('colors'));
  assert.ok(prunedSchema.required.includes('hero'));
});

test('mergeBlueprintPatch applies sparse refinement patches while preserving untouched arrays and sanitizing inputs', () => {
  const patchSchema = buildRefinePatchSchema() as { required?: string[] };
  assert.equal(patchSchema.required, undefined);

  const compactContext = buildCompactRefineContext(DEFAULT_THEME_BLUEPRINT);
  assert.ok(compactContext.length < JSON.stringify(DEFAULT_THEME_BLUEPRINT).length);

  const updated = mergeBlueprintPatch(DEFAULT_THEME_BLUEPRINT, {
    colors: { primary: '#0f172a' },
    typography: { radiusPx: 14 },
    hero: { headline: 'Sharper Editorial Precision' },
    customCss: '.hero-card { letter-spacing: -0.02em; }</style><script>evil()</script>',
  });

  assert.equal(updated.colors.primary, '#0F172A');
  assert.equal(updated.colors.background, DEFAULT_THEME_BLUEPRINT.colors.background);
  assert.equal(updated.typography.radiusPx, 14);
  assert.equal(updated.hero.headline, 'Sharper Editorial Precision');
  assert.equal(updated.hero.subheadline, DEFAULT_THEME_BLUEPRINT.hero.subheadline);
  assert.deepEqual(updated.shopProducts, DEFAULT_THEME_BLUEPRINT.shopProducts);
  assert.deepEqual(updated.courseItems, DEFAULT_THEME_BLUEPRINT.courseItems);
  assert.deepEqual(updated.recentPostsItems, DEFAULT_THEME_BLUEPRINT.recentPostsItems);
  assert.equal(updated.customCss.includes('<script>'), false);
});

test('createBoundedLruCache enforces maxEntries eviction and TTL expiry', () => {
  const cache = createBoundedLruCache<string>(2, 1000);
  cache.set('k1', 'v1', 100);
  cache.set('k2', 'v2', 100);
  // Touch k1 so k2 becomes least recently used
  assert.equal(cache.get('k1', 200), 'v1');
  cache.set('k3', 'v3', 300);

  assert.equal(cache.size(), 2);
  assert.equal(cache.get('k2', 350), undefined);
  assert.equal(cache.get('k1', 350), 'v1');
  assert.equal(cache.get('k3', 350), 'v3');

  // Expired after TTL
  assert.equal(cache.get('k1', 1500), undefined);
});

test('contrast guard audits failing pairs, auto-fixes to WCAG AA, and derives accessible dark palettes', () => {
  assert.ok(getContrastRatio('#000000', '#FFFFFF') >= 20.9);
  assert.equal(Math.round(getContrastRatio('#777777', '#777777') * 100) / 100, 1);

  const failingPalette = {
    background: '#FFFFFF',
    surface: '#F4F4F5',
    ink: '#D4D4D8',
    muted: '#E4E4E7',
    primary: '#A5F3FC',
    accent: '#FDE047',
    border: '#E4E4E7',
  };

  const before = auditPaletteContrast(failingPalette);
  assert.ok(before.every((item) => item.status !== 'pass'));

  const fixed = autoFixPaletteContrast(failingPalette);
  const after = auditPaletteContrast(fixed);
  assert.ok(after.every((item) => item.status === 'pass' && item.ratio >= 4.5));

  const darkPalette = deriveDarkPaletteFromLight(DEFAULT_THEME_BLUEPRINT.colors);
  const darkAudit = auditPaletteContrast(darkPalette);
  assert.ok(darkAudit.every((item) => item.status === 'pass' && item.ratio >= 4.5));
});

test('v1.2.0 codegen and ZIP exporter emit dark mode CSS/JS, chrome layouts, and bundled brand logo', async () => {
  const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);
  const base64Data = Buffer.from(pngBytes).toString('base64');
  const logoAsset = {
    mimeType: 'image/png' as const,
    relativePath: getLogoAssetRelativePath('image/png'),
    base64Data,
    dataUrl: `data:image/png;base64,${base64Data}`,
    sizeBytes: pngBytes.byteLength,
    maxHeightPx: 44,
  };

  const blueprint = {
    ...DEFAULT_THEME_BLUEPRINT,
    chrome: {
      ...DEFAULT_THEME_BLUEPRINT.chrome,
      headerLayout: 'split' as const,
      headerBehavior: 'sticky' as const,
      showAnnouncementBar: true,
      announcementText: 'Spring Release — Free Shipping Over $90',
      showHeaderSearch: true,
      showHeaderCart: true,
      footerColumns: 4 as const,
      showFooterNewsletter: true,
    },
    darkMode: {
      ...DEFAULT_THEME_BLUEPRINT.darkMode,
      strategy: 'auto' as const,
    },
  };

  const files = generateWordPressThemeFiles(blueprint, { logoAsset });
  const byPath = new Map(files.map((f) => [f.path, f.content]));

  const styleCss = byPath.get('style.css') ?? '';
  assert.ok(styleCss.includes(':root[data-theme="dark"]'));
  assert.ok(styleCss.includes('@media (prefers-color-scheme: dark)'));
  assert.ok(styleCss.includes('.pf-announcement-bar'));
  assert.ok(styleCss.includes('.site-footer__newsletter'));

  const headerPhp = byPath.get('header.php') ?? '';
  assert.ok(headerPhp.includes('assets/images/brand-logo.png'));
  assert.ok(headerPhp.includes('Spring Release — Free Shipping Over $90'));
  assert.ok(headerPhp.includes('pf-theme-toggle'));
  assert.ok(headerPhp.includes("localStorage.getItem('pf-theme-mode')"));

  const footerPhp = byPath.get('footer.php') ?? '';
  assert.ok(footerPhp.includes('footer-4'));
  assert.ok(footerPhp.includes('site-footer__newsletter'));

  const functionsPhp = byPath.get('functions.php') ?? '';
  assert.ok(functionsPhp.includes("'footer-' . $col"));
  assert.ok(functionsPhp.includes('$col <= 4'));

  const themeJs = byPath.get('assets/js/theme.js') ?? '';
  assert.ok(themeJs.includes('.pf-theme-toggle'));
  assert.ok(themeJs.includes('data-theme'));

  const zipResult = await createWordPressThemeZip(blueprint, { logoAsset });
  const loadedZip = await JSZip.loadAsync(zipResult.bytes);
  const logoEntry = loadedZip.file(`${blueprint.slug}/assets/images/brand-logo.png`);
  assert.ok(logoEntry, 'Expected bundled brand logo inside exported ZIP');
  const extracted = await logoEntry!.async('uint8array');
  assert.deepEqual(Array.from(extracted), Array.from(pngBytes));
});

test('previewRenderer applies dark mode palette, chrome controls, and safe brand logo rendering', () => {
  const blueprint = {
    ...DEFAULT_THEME_BLUEPRINT,
    chrome: {
      ...DEFAULT_THEME_BLUEPRINT.chrome,
      headerLayout: 'center' as const,
      showAnnouncementBar: true,
      announcementText: 'Members Early Access Live',
      footerColumns: 3 as const,
      showFooterNewsletter: true,
    },
    darkMode: {
      ...DEFAULT_THEME_BLUEPRINT.darkMode,
      strategy: 'default-dark' as const,
    },
  };

  const validLogo = {
    mimeType: 'image/png' as const,
    relativePath: 'assets/images/brand-logo.png',
    base64Data: 'iVBORw0KGgo=',
    dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    sizeBytes: 8,
    maxHeightPx: 40,
  };

  const darkHtml = buildPreviewSrcDoc(blueprint, {
    page: 'home',
    colorMode: 'dark',
    logoAsset: validLogo,
  });

  assert.ok(darkHtml.includes('data-theme="dark"'));
  assert.ok(darkHtml.includes(blueprint.darkMode.colors.background));
  assert.ok(darkHtml.includes('Members Early Access Live'));
  assert.ok(darkHtml.includes('data:image/png;base64,iVBORw0KGgo='));
  assert.ok(darkHtml.includes('pf-footer-newsletter'));

  const unsafeHtml = buildPreviewSrcDoc(blueprint, {
    page: 'home',
    colorMode: 'light',
    logoAsset: {
      ...validLogo,
      dataUrl: 'javascript:alert(1)',
    },
  });
  assert.equal(unsafeHtml.includes('javascript:alert'), false);
});

test('sanitizeChromeConfig and sanitizeDarkModeConfig fall back safely on invalid options', () => {
  const chrome = sanitizeChromeConfig(
    {
      headerLayout: 'invalid' as unknown as 'left',
      headerBehavior: 'floating' as unknown as 'sticky',
      footerColumns: 99 as unknown as 3,
      announcementText: '   Flash Sale   ',
    },
    DEFAULT_THEME_BLUEPRINT.chrome,
  );

  assert.equal(chrome.headerLayout, DEFAULT_THEME_BLUEPRINT.chrome.headerLayout);
  assert.equal(chrome.headerBehavior, DEFAULT_THEME_BLUEPRINT.chrome.headerBehavior);
  assert.equal(chrome.footerColumns, DEFAULT_THEME_BLUEPRINT.chrome.footerColumns);
  assert.equal(chrome.announcementText, 'Flash Sale');

  const dark = sanitizeDarkModeConfig(
    {
      strategy: 'bogus' as unknown as 'auto',
      colors: {
        ...DEFAULT_THEME_BLUEPRINT.darkMode.colors,
        background: 'not-a-hex',
      },
    },
    DEFAULT_THEME_BLUEPRINT.darkMode,
    DEFAULT_THEME_BLUEPRINT.colors,
  );
  assert.equal(dark.strategy, DEFAULT_THEME_BLUEPRINT.darkMode.strategy);
  assert.ok(/^#[0-9A-F]{6}$/.test(dark.colors.background));
});

test('extractCompletedTopLevelFields incrementally extracts finished JSON keys from partial streams', () => {
  const partial1 = '{"themeName":"Solaris Studio","colors":{"background":"#FFFFFF","ink":"#111827"},"hero":{"headline":"Incomplete';
  const extracted1 = extractCompletedTopLevelFields(partial1);
  assert.equal(extracted1.themeName, 'Solaris Studio');
  assert.deepEqual(extracted1.colors, { background: '#FFFFFF', ink: '#111827' });
  assert.equal('hero' in extracted1, false);
  assert.equal(describeStreamingStage(Object.keys(extracted1), 'generate'), 'Applying palette & typography tokens');

  const partial2 =
    '{"themeName":"Solaris \\"North\\"","hero":{"headline":"Daylight Craft"},"customCss":".hero { gap: 1rem; }"}';
  const extracted2 = extractCompletedTopLevelFields(partial2);
  assert.equal(extracted2.themeName, 'Solaris "North"');
  assert.deepEqual(extracted2.hero, { headline: 'Daylight Craft' });
  assert.equal(extracted2.customCss, '.hero { gap: 1rem; }');
  assert.equal(describeStreamingStage(Object.keys(extracted2), 'generate'), 'Applying custom CSS overrides');
});

test('previewBridge enforces allowlisted inline edits, strips HTML, and keeps structural keys stable for hot-patching', () => {
  assert.equal(isAllowedEditableField('hero.headline'), true);
  assert.equal(isAllowedEditableField('features.0.title'), true);
  assert.equal(isAllowedEditableField('recentPostsItems.2.excerpt'), true);
  assert.equal(isAllowedEditableField('__proto__'), false);
  assert.equal(isAllowedEditableField('plugins.slideStudioPro.shortcodeTag'), false);

  const edited = applyInlineFieldEdit(
    DEFAULT_THEME_BLUEPRINT,
    'hero.headline',
    '  <b>Nordic Light</b> & Quiet Timber  ',
  );
  assert.equal(edited.hero.headline, 'Nordic Light & Quiet Timber');

  const editedFeature = applyInlineFieldEdit(
    edited,
    'features.1.title',
    'Calibrated Daylight Studies',
  );
  assert.equal(editedFeature.features[1].title, 'Calibrated Daylight Studies');

  const blocked = applyInlineFieldEdit(
    editedFeature,
    'plugins.slideStudioPro.shortcodeTag',
    'evil_tag',
  );
  assert.equal(
    blocked.plugins.slideStudioPro.shortcodeTag,
    DEFAULT_THEME_BLUEPRINT.plugins.slideStudioPro.shortcodeTag,
  );

  // Structural key must NOT change for color, typography, custom CSS, or text tweaks
  const keyBase = buildPreviewStructuralKey(DEFAULT_THEME_BLUEPRINT, { page: 'home' });
  const hotPatchedBp = {
    ...editedFeature,
    colors: { ...editedFeature.colors, primary: '#0F172A' },
    typography: { ...editedFeature.typography, radiusPx: 18, baseSizePx: 18 },
    customCss: '.pf-hero-title { letter-spacing: -0.03em; }',
  };
  const keyAfterHotPatch = buildPreviewStructuralKey(hotPatchedBp, { page: 'home' });
  assert.equal(keyBase, keyAfterHotPatch);

  // Structural key MUST change when switching page or header layout
  const keyShop = buildPreviewStructuralKey(hotPatchedBp, { page: 'shop' });
  assert.notEqual(keyBase, keyShop);

  const stylePatch = buildPreviewStylePatch(hotPatchedBp, 'dark');
  assert.equal(stylePatch.colorMode, 'dark');
  assert.equal(stylePatch.colors.background, hotPatchedBp.darkMode.colors.background);
});

test('previewRenderer interactive bridge mode adds strict CSP, nonce runtime, and rejects malformed tokens', () => {
  const interactiveHtml = buildPreviewSrcDoc(DEFAULT_THEME_BLUEPRINT, {
    page: 'home',
    interactiveBridgeToken: 'abcdef1234567890',
    directEdit: true,
  });

  assert.ok(interactiveHtml.includes('Content-Security-Policy'));
  assert.ok(interactiveHtml.includes('id="pf-preview-runtime"'));
  assert.ok(interactiveHtml.includes('data-pf-edit="true"'));
  assert.ok(interactiveHtml.includes('data-pf-field="hero.headline"'));
  assert.ok(interactiveHtml.includes('data-pf-action="slide-next"'));
  assert.ok(interactiveHtml.includes('"abcdef1234567890"'));

  const badTokenHtml = buildPreviewSrcDoc(DEFAULT_THEME_BLUEPRINT, {
    page: 'home',
    interactiveBridgeToken: 'bad";alert(1);//',
  });
  assert.equal(badTokenHtml.includes('id="pf-preview-runtime"'), false);
  assert.equal(badTokenHtml.includes('alert(1)'), false);
});

test('wizardPresets curated palettes all pass WCAG AA on light and derived dark modes', () => {
  assert.ok(WIZARD_PALETTES.length >= 6);
  for (const preset of WIZARD_PALETTES) {
    const lightAudit = auditPaletteContrast(preset.colors);
    for (const check of lightAudit) {
      assert.equal(
        check.status,
        'pass',
        `Light palette ${preset.id} failed ${check.id} (${check.ratio.toFixed(2)}:1)`,
      );
    }

    const updated = applyWizardPalette(DEFAULT_THEME_BLUEPRINT, preset.id);
    assert.equal(detectMatchingPaletteId(updated.colors), preset.id);
    const darkAudit = auditPaletteContrast(updated.darkMode.colors);
    for (const check of darkAudit) {
      assert.equal(
        check.status,
        'pass',
        `Derived dark palette ${preset.id} failed ${check.id} (${check.ratio.toFixed(2)}:1)`,
      );
    }
  }
});

test('wizardPresets site archetypes keep WooCommerce and LearnDash standard and preserve custom copy when requested', () => {
  assert.equal(WIZARD_SITE_ARCHETYPES.length, 5);

  const storeBp = applyWizardSiteArchetype(DEFAULT_THEME_BLUEPRINT, 'store');
  assert.equal(storeBp.ecosystem.woocommerce.enabled, true);
  assert.equal(storeBp.ecosystem.learnDash.enabled, true);
  assert.equal(storeBp.chrome.showHeaderCart, true);
  assert.equal(storeBp.chrome.showAnnouncementBar, true);
  assert.ok(storeBp.navItems.includes('Shop'));

  const academyBp = applyWizardSiteArchetype(storeBp, 'academy');
  assert.equal(academyBp.ecosystem.learnDash.enabled, true);
  assert.equal(academyBp.ecosystem.woocommerce.enabled, true);
  assert.ok(academyBp.navItems.includes('Courses'));

  const customized = {
    ...academyBp,
    themeName: 'My Custom Brand',
    slug: 'my-custom-brand',
    hero: { ...academyBp.hero, headline: 'Keep This Exact Headline' },
  };
  const switchedPreserving = applyWizardSiteArchetype(customized, 'business', {
    preserveCustomCopy: true,
  });
  assert.equal(switchedPreserving.themeName, 'My Custom Brand');
  assert.equal(switchedPreserving.hero.headline, 'Keep This Exact Headline');
  assert.equal(switchedPreserving.layoutStyle, 'asymmetric-split');
  assert.equal(academyBp.plugins.slideStudioPro.enabled, true);
  assert.equal(switchedPreserving.plugins.slideStudioPro.enabled, true);

  const navWithBoth = syncNavItemsForModules(['Home', 'About', 'Contact'], true, true);
  assert.ok(navWithBoth.includes('Shop'));
  assert.ok(navWithBoth.includes('Courses'));
  const navWithoutShop = syncNavItemsForModules(navWithBoth, false, true);
  assert.equal(navWithoutShop.includes('Shop'), false);
  assert.ok(navWithoutShop.includes('Courses'));
});

test('themeZipUpgrader rejects path traversal, non-ZIP files, and archives without style.css', async () => {
  assert.equal(isUnsafeZipEntryPath('../evil.php'), true);
  assert.equal(isUnsafeZipEntryPath('/etc/passwd'), true);
  assert.equal(isUnsafeZipEntryPath('theme\\evil.php'), true);
  assert.equal(isUnsafeZipEntryPath('theme/inc/safe.php'), false);

  // Non-ZIP bytes
  const fakeBytes = new TextEncoder().encode('not a zip archive at all').buffer;
  await assert.rejects(() => analyzeThemeZip(fakeBytes, 'broken.zip'), /valid ZIP/i);

  // ZIP containing path traversal entry
  const slipZip = new JSZip();
  slipZip.file('../escape.php', '<?php echo 1;');
  slipZip.file('my-theme/style.css', '/* Theme Name: Slip */');
  const slipBuffer = await slipZip.generateAsync({ type: 'arraybuffer' });
  await assert.rejects(() => analyzeThemeZip(slipBuffer, 'slip.zip'), /unsafe file path/i);

  // Valid ZIP missing WordPress style.css
  const noThemeZip = new JSZip();
  noThemeZip.file('readme.txt', 'hello');
  const noThemeBuffer = await noThemeZip.generateAsync({ type: 'arraybuffer' });
  await assert.rejects(() => analyzeThemeZip(noThemeBuffer, 'not-a-theme.zip'), /style\.css/i);
});

test('themeZipUpgrader In-Place Additive mode upgrades legacy WP 5.0 theme non-destructively and cleans junk', async () => {
  const sample = await createSampleLegacyThemeZip();
  const analysis = await analyzeThemeZip(sample.buffer, sample.fileName);

  assert.equal(analysis.headers.themeName, 'Heritage Classic');
  assert.equal(analysis.slug, 'heritage-classic');
  assert.equal(analysis.checks.hasThemeJson, false);
  assert.equal(analysis.checks.hasWooCommerceSupport, false);
  assert.equal(analysis.checks.hasLearnDashSupport, false);
  assert.ok(analysis.junkFilePaths.length >= 2);
  assert.ok(analysis.demoClutterPaths.some((p) => p.endsWith('demo-content.xml')));
  assert.ok(
    analysis.staticFindings.some((f) => /license|update/i.test(`${f.title} ${f.detail}`)),
    'Should flag legacy vendor update/license hook for manual review',
  );

  const options = createDefaultUpgradeOptions(analysis);
  options.cleanDemoClutter = true;
  const plan = buildThemeUpgradePlan(analysis, options);

  assert.equal(plan.strategy, 'in-place');
  assert.equal(plan.outputZipName, 'heritage-classic-upgraded.zip');

  const updatedStyle = plan.modifiedFiles.find((f) => f.path === 'style.css');
  assert.ok(updatedStyle);
  assert.ok(updatedStyle.after.includes('Requires at least: 6.7'));
  assert.ok(updatedStyle.after.includes('Requires PHP: 8.1'));
  assert.ok(updatedStyle.after.includes('font-family: Georgia, serif;'));

  const updatedFunctions = plan.modifiedFiles.find((f) => f.path === 'functions.php');
  assert.ok(updatedFunctions);
  assert.ok(updatedFunctions.after.includes('inc/pressforge-modern-compat.php'));
  // Original vendor hook must remain untouched (non-destructive)
  assert.ok(updatedFunctions.after.includes('heritage_classic_check_license_update'));

  assert.ok(plan.addedFiles.some((f) => f.path === 'theme.json'));
  assert.ok(plan.addedFiles.some((f) => f.path === 'inc/pressforge-modern-compat.php'));
  assert.ok(plan.addedFiles.some((f) => f.path === 'assets/css/pressforge-woocommerce.css'));
  assert.ok(plan.addedFiles.some((f) => f.path === 'assets/css/pressforge-learndash.css'));
  assert.ok(plan.addedFiles.some((f) => f.path === 'assets/css/pressforge-builders.css'));
  const reportFile = plan.addedFiles.find((f) => f.path === 'UPGRADE-REPORT.md');
  assert.ok(reportFile);
  assert.ok(reportFile.after.includes('## PHP 8.1+ & WordPress 6.7+ Developer Migration Checklist'));
  assert.ok(reportFile.after.includes('wp_body_open()'));
  assert.ok(reportFile.after.includes('PHP 8.1+ Nullable String Safety'));

  // Export upgraded ZIP and verify contents
  const outBlob = await exportUpgradedThemeZip(analysis, plan);
  const outZip = await JSZip.loadAsync(await outBlob.arrayBuffer());
  assert.ok(outZip.file('heritage-classic/style.css'));
  assert.ok(outZip.file('heritage-classic/theme.json'));
  assert.ok(outZip.file('heritage-classic/inc/pressforge-modern-compat.php'));
  assert.ok(outZip.file('heritage-classic/header.php'), 'Original template must be preserved');
  assert.equal(outZip.file('heritage-classic/.DS_Store'), null, 'OS junk must be removed');
  assert.equal(outZip.file('heritage-classic/demo-content.xml'), null, 'Demo XML must be removed');

  // Compact AI payload stays bounded and excludes PHP source code
  const compactPayload = buildCompactAuditPayload(analysis, options);
  assert.equal(compactPayload.themeName, 'Heritage Classic');
  assert.equal(JSON.stringify(compactPayload).includes('heritage_classic_setup'), false);
});

test('themeZipUpgrader Zero-Touch Child Theme mode outputs standalone modernized child theme ZIP', async () => {
  const sample = await createSampleLegacyThemeZip();
  const analysis = await analyzeThemeZip(sample.buffer, sample.fileName);
  const options = {
    ...createDefaultUpgradeOptions(analysis),
    strategy: 'child-theme' as const,
    childThemeName: 'Heritage Classic Modernized',
  };

  const plan = buildThemeUpgradePlan(analysis, options);
  assert.equal(plan.strategy, 'child-theme');
  assert.equal(plan.modifiedFiles.length, 0);
  assert.equal(plan.removedPaths.length, 0);
  assert.equal(plan.outputSlug, 'heritage-classic-modernized');
  assert.equal(plan.outputZipName, 'heritage-classic-modernized.zip');

  const childStyle = plan.addedFiles.find((f) => f.path === 'style.css');
  assert.ok(childStyle);
  assert.ok(childStyle.after.includes('Template: heritage-classic'));
  assert.ok(childStyle.after.includes('Requires at least: 6.7'));

  const outBlob = await exportUpgradedThemeZip(analysis, plan);
  const outZip = await JSZip.loadAsync(await outBlob.arrayBuffer());
  assert.ok(outZip.file('heritage-classic-modernized/style.css'));
  assert.ok(outZip.file('heritage-classic-modernized/functions.php'));
  assert.ok(outZip.file('heritage-classic-modernized/theme.json'));
  assert.ok(outZip.file('heritage-classic-modernized/UPGRADE-REPORT.md'));
  assert.equal(outZip.file('heritage-classic-modernized/header.php'), null);
});

test('themeZipUpgrader in-place mode handles namespaced functions.php and preserves Child Theme Template header', async () => {
  const zip = new JSZip();
  zip.file(
    'nordic-child/style.css',
    `/*
Theme Name: Nordic Child Custom
Template: nordic-parent
Version: 1.2.0
Requires at least: 5.5
*/
.custom-child { color: #111827; }
`,
  );
  zip.file(
    'nordic-child/functions.php',
    `<?php
declare(strict_types=1);
namespace NordicChild\\Core;

function custom_banner(): string {
    return 'Nordic Child Banner';
}
?>`,
  );

  const buffer = await zip.generateAsync({ type: 'arraybuffer' });
  const analysis = await analyzeThemeZip(buffer, 'nordic-child.zip');
  assert.equal(analysis.checks.isChildTheme, true);
  assert.equal(analysis.headers.template, 'nordic-parent');

  const options = createDefaultUpgradeOptions(analysis);
  const plan = buildThemeUpgradePlan(analysis, options);

  const updatedStyle = plan.modifiedFiles.find((f) => f.path === 'style.css');
  assert.ok(updatedStyle);
  assert.ok(updatedStyle.after.includes('Template: nordic-parent'), 'Template header must stay intact');
  assert.ok(updatedStyle.after.includes('Requires at least: 6.7'));
  assert.ok(updatedStyle.after.includes('.custom-child { color: #111827; }'));

  const updatedFunctions = plan.modifiedFiles.find((f) => f.path === 'functions.php');
  assert.ok(updatedFunctions);
  assert.ok(
    updatedFunctions.after.includes('\\trailingslashit( \\get_stylesheet_directory() )'),
    'Namespaced functions.php must use global-safe backslash calls',
  );
  assert.ok(updatedFunctions.after.includes('\\file_exists( $pf_compat_file )'));
  assert.ok(updatedFunctions.after.includes("return 'Nordic Child Banner';"));
  // Loader must be injected before any closing ?> tag
  assert.ok(
    updatedFunctions.after.indexOf('$pf_compat_file') <
      updatedFunctions.after.lastIndexOf('?>'),
  );

  assert.ok(
    plan.findings.some(
      (f) => f.severity === 'preserved' && /Template:\s*nordic-parent/i.test(`${f.title} ${f.detail}`),
    ),
    'Should record preserved finding for existing Child Theme Template header',
  );
});

test('themeZipUpgrader Merge Child + Parent preserves child-first functions.php order, flags PHP collisions, merges CSS & theme.json, and exports standalone ZIP', async () => {
  const { parent, child } = await createSampleParentAndChildZips();
  const parentAnalysis = await analyzeThemeZip(parent.buffer, parent.fileName);
  const childAnalysis = await analyzeThemeZip(child.buffer, child.fileName);

  const options = createDefaultUpgradeOptions(parentAnalysis, childAnalysis);
  assert.equal(options.strategy, 'merge-child-parent');
  assert.equal(options.mergedThemeName, 'Heritage Classic Pro Child Standalone');

  const plan = buildThemeUpgradePlan(parentAnalysis, options, childAnalysis);
  assert.equal(plan.strategy, 'merge-child-parent');
  assert.ok(plan.mergeSummary);
  assert.equal(plan.mergeSummary.parentThemeName, 'Heritage Classic');
  assert.equal(plan.mergeSummary.childThemeName, 'Heritage Classic Pro Child');
  assert.equal(plan.mergeSummary.templateMismatch, false);
  assert.ok(plan.mergeSummary.safePluggableOverrides.includes('heritage_classic_footer_credit'));
  assert.equal(plan.mergeSummary.collisionCount, 1);
  assert.ok(plan.mergeSummary.overriddenTemplatePaths.includes('header.php'));

  // Child functions.php isolated verbatim into inc/pressforge-merged-child-functions.php
  const childModule = plan.addedFiles.find(
    (f) => f.path === 'inc/pressforge-merged-child-functions.php',
  );
  assert.ok(childModule);
  assert.ok(childModule.after.includes('heritage_classic_footer_credit'));
  assert.ok(childModule.after.includes('heritage_classic_format_badge'));

  // Merged functions.php loads child module BEFORE Parent PHP runs
  const mergedFunctions = plan.modifiedFiles.find((f) => f.path === 'functions.php');
  assert.ok(mergedFunctions);
  const childLoaderIdx = mergedFunctions.after.indexOf('inc/pressforge-merged-child-functions.php');
  const parentFnIdx = mergedFunctions.after.indexOf('function heritage_classic_setup');
  assert.ok(childLoaderIdx > 0 && parentFnIdx > 0 && childLoaderIdx < parentFnIdx);
  assert.ok(mergedFunctions.after.includes('inc/pressforge-modern-compat.php'));

  // Findings: safe pluggable override preserved, unguarded duplicate flagged, parent style enqueue flagged
  assert.ok(
    plan.findings.some(
      (f) =>
        f.severity === 'preserved' &&
        f.title.includes('heritage_classic_footer_credit'),
    ),
  );
  assert.ok(
    plan.findings.some(
      (f) =>
        f.severity === 'review' &&
        f.title.includes('heritage_classic_format_badge'),
    ),
  );
  assert.ok(
    plan.findings.some(
      (f) =>
        f.severity === 'review' &&
        /enqueues parent style\.css/i.test(f.title),
    ),
  );

  // Merged style.css removes Template:, strips @import, cascades Parent then Child CSS
  const mergedStyle = plan.modifiedFiles.find((f) => f.path === 'style.css');
  assert.ok(mergedStyle);
  assert.equal(/^Template\s*:/im.test(mergedStyle.after), false);
  assert.equal(mergedStyle.after.includes('@import url("../heritage-classic/style.css")'), false);
  const parentCssIdx = mergedStyle.after.indexOf('font-family: Georgia, serif;');
  const childCssIdx = mergedStyle.after.indexOf('--brand-accent: #1d4ed8;');
  assert.ok(parentCssIdx > 0 && childCssIdx > parentCssIdx);

  // Deep-merged theme.json v3 includes child palette
  const mergedThemeJsonFile =
    plan.modifiedFiles.find((f) => f.path === 'theme.json') ||
    plan.addedFiles.find((f) => f.path === 'theme.json');
  assert.ok(mergedThemeJsonFile);
  const mergedThemeJson = JSON.parse(mergedThemeJsonFile.after);
  assert.equal(mergedThemeJson.version, 3);
  assert.ok(Array.isArray(mergedThemeJson.settings?.color?.palette));
  assert.ok(
    mergedThemeJson.settings.color.palette.some(
      (c: { slug?: string; color?: string }) => c.slug === 'brand-accent' && c.color === '#1d4ed8',
    ),
  );

  // Overlapping header.php overridden by Child version
  const headerOverride = plan.modifiedFiles.find((f) => f.path === 'header.php');
  assert.ok(headerOverride);
  assert.ok(headerOverride.after.includes('wp_body_open()'));
  assert.ok(headerOverride.after.includes('site-header--custom'));

  // UPGRADE-REPORT.md contains Child + Parent Merge Summary
  const reportFile = plan.addedFiles.find((f) => f.path === 'UPGRADE-REPORT.md');
  assert.ok(reportFile);
  assert.ok(reportFile.after.includes('## Child + Parent Merge Summary'));

  // Exported standalone ZIP contains Parent files, Child overrides, Child-only assets, and compat modules
  const outBlob = await exportUpgradedThemeZip(parentAnalysis, plan, childAnalysis);
  const outZip = await JSZip.loadAsync(await outBlob.arrayBuffer());
  const prefix = `${plan.outputSlug}/`;
  assert.ok(outZip.file(`${prefix}style.css`));
  assert.ok(outZip.file(`${prefix}functions.php`));
  assert.ok(outZip.file(`${prefix}inc/pressforge-merged-child-functions.php`));
  assert.ok(outZip.file(`${prefix}inc/pressforge-modern-compat.php`));
  assert.ok(outZip.file(`${prefix}theme.json`));
  assert.ok(outZip.file(`${prefix}footer.php`), 'Untouched Parent template must be preserved');
  assert.ok(outZip.file(`${prefix}assets/child-custom.css`), 'Child-only asset must be included');
  const exportedHeader = await outZip.file(`${prefix}header.php`)!.async('string');
  assert.ok(exportedHeader.includes('site-header--custom'), 'Child header.php must win over Parent');
});

test('themeZipUpgrader Merge handles namespaced Parent functions.php and flags __DIR__ shift in relocated Child functions.php', async () => {
  const parentZip = new JSZip();
  parentZip.file(
    'ns-parent/style.css',
    `/*
Theme Name: NS Parent
Version: 2.0.0
*/
body { margin: 0; }
`,
  );
  parentZip.file(
    'ns-parent/functions.php',
    `<?php
declare(strict_types=1);
namespace NsParent\\Theme;

use NsParent\\Helpers\\Boot;

function init_parent(): void {
    Boot::run();
}
`,
  );

  const childZip = new JSZip();
  childZip.file(
    'ns-child/style.css',
    `/*
Theme Name: NS Child
Template: ns-parent
Version: 1.0.0
*/
.ns-child { padding: 1rem; }
`,
  );
  childZip.file(
    'ns-child/functions.php',
    `<?php
require_once __DIR__ . '/inc/child-helper.php';
function ns_child_extra() {
    return true;
}
`,
  );

  const [parentBuf, childBuf] = await Promise.all([
    parentZip.generateAsync({ type: 'arraybuffer' }),
    childZip.generateAsync({ type: 'arraybuffer' }),
  ]);
  const [parentAnalysis, childAnalysis] = await Promise.all([
    analyzeThemeZip(parentBuf, 'ns-parent.zip'),
    analyzeThemeZip(childBuf, 'ns-child.zip'),
  ]);

  const options = createDefaultUpgradeOptions(parentAnalysis, childAnalysis);
  const plan = buildThemeUpgradePlan(parentAnalysis, options, childAnalysis);

  const mergedFunctions = plan.modifiedFiles.find((f) => f.path === 'functions.php');
  assert.ok(mergedFunctions);

  const declareIdx = mergedFunctions.after.indexOf('declare(strict_types=1);');
  const namespaceIdx = mergedFunctions.after.indexOf('namespace NsParent\\Theme;');
  const useIdx = mergedFunctions.after.indexOf('use NsParent\\Helpers\\Boot;');
  const childLoaderIdx = mergedFunctions.after.indexOf('inc/pressforge-merged-child-functions.php');
  const parentFnIdx = mergedFunctions.after.indexOf('function init_parent');

  assert.ok(declareIdx > 0 && namespaceIdx > declareIdx && useIdx > namespaceIdx);
  assert.ok(
    childLoaderIdx > useIdx && childLoaderIdx < parentFnIdx,
    'Child loader must be inserted strictly after declare/namespace/use and before parent functions',
  );
  assert.ok(
    mergedFunctions.after.includes('\\trailingslashit( \\get_stylesheet_directory() )'),
    'Namespaced parent functions.php must use global-safe backslash calls for child loader',
  );

  assert.ok(
    plan.findings.some(
      (f) => f.severity === 'review' && f.title.includes('__DIR__'),
    ),
    'Should warn about __DIR__ path shift inside relocated child functions.php',
  );
});

test('typographyPairings exposes 24+ curated pairings across 5 categories with valid allowlisted fonts and accurate Google Fonts weight axes', () => {
  assert.ok(TYPOGRAPHY_PAIRINGS.length >= 24);
  assert.ok(DISPLAY_FONT_OPTIONS.length >= 20);
  assert.ok(BODY_FONT_OPTIONS.length >= 15);

  const uniqueIds = new Set(TYPOGRAPHY_PAIRINGS.map((p) => p.id));
  assert.equal(uniqueIds.size, TYPOGRAPHY_PAIRINGS.length);

  const categories = new Set(TYPOGRAPHY_PAIRINGS.map((p) => p.category));
  for (const expectedCat of ['editorial', 'modern', 'bold', 'luxury', 'tech'] as const) {
    assert.ok(categories.has(expectedCat), `Missing category ${expectedCat}`);
  }

  for (const pair of TYPOGRAPHY_PAIRINGS) {
    assert.equal(
      sanitizeFontFamily(pair.displayFont, 'FALLBACK'),
      pair.displayFont,
      `Display font ${pair.displayFont} must be allowlisted`,
    );
    assert.equal(
      sanitizeFontFamily(pair.bodyFont, 'FALLBACK'),
      pair.bodyFont,
      `Body font ${pair.bodyFont} must be allowlisted`,
    );
  }

  // Exact Google Fonts weight axes for 400-only and 400/700 families
  const url400Only = buildGoogleFontsCssUrl(['Anton', 'Fauna One', 'Anton']);
  assert.equal(
    url400Only,
    'https://fonts.googleapis.com/css2?family=Anton&family=Fauna+One&display=swap',
  );

  const urlTwoWeights = buildGoogleFontsCssUrl(['Bitter', 'Atkinson Hyperlegible']);
  assert.equal(
    urlTwoWeights,
    'https://fonts.googleapis.com/css2?family=Bitter:wght@400;500;600;700&family=Atkinson+Hyperlegible:wght@400;700&display=swap',
  );

  assert.equal(getFontGenericCategory('Bodoni Moda'), 'serif');
  assert.equal(getFontGenericCategory('Outfit'), 'sans-serif');
  assert.ok(getFontFallbackStack('Bodoni Moda').includes('Georgia'));
  assert.ok(getFontFallbackStack('Outfit').includes('sans-serif'));
});

test('filterTypographyPairings and findMatchingPairing filter by category, font name, and mood', () => {
  assert.equal(filterTypographyPairings('all', '').length, TYPOGRAPHY_PAIRINGS.length);

  const luxuryPairs = filterTypographyPairings('luxury', '');
  assert.ok(luxuryPairs.length >= 4);
  assert.ok(luxuryPairs.every((p) => p.category === 'luxury'));

  const slabMatches = filterTypographyPairings('all', 'slab');
  assert.ok(slabMatches.some((p) => p.displayFont === 'Bitter'));

  const playfairMatches = filterTypographyPairings('editorial', 'playfair');
  assert.equal(playfairMatches.length, 1);
  assert.equal(playfairMatches[0].id, 'playfair-public');

  assert.equal(findMatchingPairing('Cinzel', 'Fauna One')?.id, 'cinzel-fauna');
  assert.equal(findMatchingPairing('Syne', 'Atkinson Hyperlegible'), null);
});

test('new typography pairings flow into WordPress theme files, preview renderer, and live style patch bridge', () => {
  const customBp = {
    ...DEFAULT_THEME_BLUEPRINT,
    typography: {
      ...DEFAULT_THEME_BLUEPRINT.typography,
      displayFont: 'Cinzel',
      bodyFont: 'Fauna One',
      headingWeight: 700,
    },
  };

  const files = generateWordPressThemeFiles(customBp);
  const styleCss = files.find((f) => f.path === 'style.css')!.content;
  const functionsPhp = files.find((f) => f.path === 'functions.php')!.content;
  const fontLibraryPhp = files.find((f) => f.path === 'inc/components/fonts.php')!.content;
  const themeJson = JSON.parse(files.find((f) => f.path === 'theme.json')!.content);

  assert.ok(styleCss.includes("--wp-font-display: 'Cinzel', Georgia, 'Times New Roman', serif;"));
  assert.ok(styleCss.includes("--wp-font-body: 'Fauna One', Georgia, 'Times New Roman', serif;"));
  assert.ok(functionsPhp.includes("'/inc/components/fonts.php'"));
  assert.ok(fontLibraryPhp.includes('family=Cinzel:wght@400;500;600;700&family=Fauna+One&display=swap'));
  assert.equal(themeJson.settings.typography.fontFamilies[0].name, 'Cinzel');
  assert.equal(themeJson.settings.typography.fontFamilies[1].name, 'Fauna One');

  const previewHtml = buildPreviewSrcDoc(customBp, { page: 'home' });
  assert.ok(previewHtml.includes('family=Cinzel:wght@400;500;600;700&family=Fauna+One&display=swap'));

  const stylePatch = buildPreviewStylePatch(customBp, 'light');
  assert.equal(stylePatch.displayFont, 'Cinzel');
  assert.equal(stylePatch.bodyFont, 'Fauna One');
  assert.ok(stylePatch.displayFontStack.includes('Cinzel'));
  assert.ok(stylePatch.bodyFontStack.includes('Fauna One'));
  assert.ok(stylePatch.googleFontsHref.includes('family=Fauna+One&display=swap'));
});

test('chromeWidgets supports header/footer catalogs, presets, reorder, zone/column move, clamping, and URL sanitization', () => {
  assert.equal(HEADER_WIDGET_CATALOG.length, 9);
  assert.equal(FOOTER_WIDGET_CATALOG.length, 8);
  assert.equal(HEADER_WIDGET_PRESETS.length, 4);
  assert.equal(FOOTER_WIDGET_PRESETS.length, 4);

  // URL sanitization blocks javascript: and data: XSS schemes
  assert.equal(sanitizeWidgetUrl('javascript:alert(1)', '#contact'), '#contact');
  assert.equal(sanitizeWidgetUrl('https://studio.example/book', '#contact'), 'https://studio.example/book');
  assert.equal(sanitizeWidgetUrl('mailto:team@studio.example', '#contact'), 'mailto:team@studio.example');

  // Header add, reorder within zone, and move across zones
  let hdr = HEADER_WIDGET_PRESETS[0].build(['Work', 'Shop', 'Contact']);
  const cta = createHeaderWidget('cta-button', 'right', hdr, ['Work', 'Shop', 'Contact']);
  hdr = [...hdr, cta];
  const reorderedHdr = reorderHeaderWidgetInZone(hdr, cta.id, 'up');
  const rightIds = reorderedHdr.filter((w) => w.zone === 'right').map((w) => w.id);
  assert.equal(rightIds[rightIds.length - 2], cta.id);

  const movedHdr = moveHeaderWidgetToZone(reorderedHdr, cta.id, 'left');
  assert.equal(movedHdr.find((w) => w.id === cta.id)?.zone, 'left');

  // Footer add, reorder, move, and clamp when reducing column count
  let ftr = FOOTER_WIDGET_PRESETS[1].build(['Work', 'Shop', 'Contact']); // 4-col Agency preset
  const recent = createFooterWidget('recent-posts', 4, ftr, ['Work', 'Shop', 'Contact']);
  ftr = [...ftr, recent];
  const reorderedFtr = reorderFooterWidgetInColumn(ftr, recent.id, 'up');
  const col4Ids = reorderedFtr.filter((w) => w.column === 4).map((w) => w.id);
  assert.equal(col4Ids[0], recent.id);

  const movedFtr = moveFooterWidgetToColumn(reorderedFtr, recent.id, 3);
  assert.equal(movedFtr.find((w) => w.id === recent.id)?.column, 3);

  const clamped = clampFooterWidgetsToColumns(movedFtr, 2);
  assert.ok(clamped.every((w) => w.column <= 2));

  // Syncing legacy chrome flags updates custom widgets cleanly
  const syncedChrome = updateChromeWithWidgetSync(
    {
      ...DEFAULT_THEME_BLUEPRINT.chrome,
      footerColumns: 4,
      headerWidgets: movedHdr,
      footerWidgets: movedFtr,
    },
    { showHeaderSearch: true, showFooterNewsletter: true, footerColumns: 2 },
    ['Work', 'Shop', 'Contact'],
  );
  assert.equal(syncedChrome.showHeaderSearch, true);
  assert.ok(syncedChrome.headerWidgets?.some((w) => w.type === 'search' && w.enabled));
  assert.ok(syncedChrome.footerWidgets?.some((w) => w.type === 'newsletter' && w.enabled));
  assert.ok(syncedChrome.footerWidgets?.every((w) => w.column <= 2));

  // Sanitizers strip HTML tags & clamp invalid columns
  const cleanedHdr = sanitizeHeaderWidgets(
    [
      {
        id: 'bad id!',
        type: 'cta-button',
        zone: 'right',
        enabled: true,
        label: '<script>alert(1)</script>Book Call',
        url: 'javascript:evil()',
      },
    ],
    DEFAULT_THEME_BLUEPRINT.chrome,
  );
  assert.equal(cleanedHdr[0].label, 'alert(1)Book Call');
  assert.equal(cleanedHdr[0].url, '#contact');

  const cleanedFtr = sanitizeFooterWidgets(
    [
      {
        id: 'ftr-x',
        type: 'recent-posts',
        column: 4,
        enabled: true,
        title: '<b>News</b>',
        postCount: 99,
      },
    ],
    2,
    false,
  );
  assert.equal(cleanedFtr[0].column, 2);
  assert.equal(cleanedFtr[0].postCount, 5);
  assert.equal(cleanedFtr[0].title, 'News');
});

test('configured Navigation and Footer widgets render in preview, WordPress PHP sidebars/templates, and Gutenberg FSE parts', () => {
  const widgetBp = {
    ...DEFAULT_THEME_BLUEPRINT,
    chrome: sanitizeChromeConfig(
      {
        ...DEFAULT_THEME_BLUEPRINT.chrome,
        headerLayout: 'split',
        footerColumns: 4,
        headerWidgets: [
          { id: 'hdr-brand', type: 'brand', zone: 'left', enabled: true },
          {
            id: 'hdr-nav',
            type: 'nav-menu',
            zone: 'center',
            enabled: true,
            styleVariant: 'underline',
            items: ['Studio', 'Pricing', 'Contact'],
          },
          {
            id: 'hdr-search',
            type: 'search',
            zone: 'right',
            enabled: true,
            styleVariant: 'inline',
            placeholder: 'Search catalog...',
          },
          {
            id: 'hdr-cta',
            type: 'cta-button',
            zone: 'right',
            enabled: true,
            label: 'Book Demo',
            url: '/book-demo',
            styleVariant: 'primary',
          },
          {
            id: 'hdr-sc',
            type: 'custom-slot',
            zone: 'right',
            enabled: true,
            label: 'Status',
            shortcode: '[studio_badge]',
          },
        ],
        footerWidgets: [
          { id: 'ftr-bio', type: 'brand-bio', column: 1, enabled: true, title: 'Atelier' },
          {
            id: 'ftr-contact',
            type: 'contact-card',
            column: 2,
            enabled: true,
            title: 'Headquarters',
            email: 'desk@atelier.example',
            phone: '+45 33 12 45 67',
            address: 'Bredgade 45, Copenhagen',
          },
          {
            id: 'ftr-posts',
            type: 'recent-posts',
            column: 3,
            enabled: true,
            title: 'Journal Entries',
            postCount: 2,
          },
          {
            id: 'ftr-cta',
            type: 'cta-card',
            column: 4,
            enabled: true,
            title: 'Commission Work',
            text: 'Schedule a technical review.',
            buttonLabel: 'Start Brief',
            buttonUrl: '#contact',
          },
        ],
      },
      DEFAULT_THEME_BLUEPRINT.chrome,
      DEFAULT_THEME_BLUEPRINT.navItems,
    ),
  };

  // WordPress PHP + CSS + optional FSE export checks
  const files = generateWordPressThemeFiles({
    ...widgetBp,
    ecosystem: {
      ...widgetBp.ecosystem,
      themeSystems: {
        ...widgetBp.ecosystem.themeSystems,
        gutenbergFse: true,
      },
    },
  });
  const functionsPhp = files.find((f) => f.path === 'functions.php')!.content;
  const headerPhp = files.find((f) => f.path === 'header.php')!.content;
  const footerPhp = files.find((f) => f.path === 'footer.php')!.content;
  const styleCss = files.find((f) => f.path === 'style.css')!.content;
  const blockHeader = files.find((f) => f.path === 'parts/header.html')!.content;
  const blockFooter = files.find((f) => f.path === 'parts/footer.html')!.content;

  assert.ok(functionsPhp.includes("'header-left'"));
  assert.ok(functionsPhp.includes("'header-center'"));
  assert.ok(functionsPhp.includes("'header-right'"));
  assert.ok(functionsPhp.includes("'footer-' . $col"));

  assert.ok(headerPhp.includes("is_active_sidebar( 'header-left' )"));
  assert.ok(headerPhp.includes("dynamic_sidebar( 'header-right' )"));
  assert.ok(headerPhp.includes('Book Demo'));
  assert.ok(headerPhp.includes('get_search_form()'));
  assert.ok(headerPhp.includes("do_shortcode( '[studio_badge]' )"));

  assert.ok(footerPhp.includes("is_active_sidebar( 'footer-4' )"));
  assert.ok(footerPhp.includes('desk@atelier.example'));
  assert.ok(footerPhp.includes('wp_get_recent_posts'));
  assert.ok(footerPhp.includes('Commission Work'));
  assert.ok(footerPhp.includes('Start Brief'));

  assert.ok(styleCss.includes('.site-header__zones') || styleCss.includes('.site-header__zone'));
  assert.ok(styleCss.includes('.site-footer__cta-card'));

  assert.ok(blockHeader.includes('Book Demo'));
  assert.ok(blockHeader.includes('wp:search'));
  assert.ok(blockFooter.includes('wp:columns'));
  assert.ok(blockFooter.includes('wp:latest-posts {"postsToShow":2}'));

  // Live preview + structural key checks
  const previewHtml = buildPreviewSrcDoc(widgetBp, { page: 'home' });
  assert.ok(previewHtml.includes('pf-header-zone--left'));
  assert.ok(previewHtml.includes('pf-header-zone--right'));
  assert.ok(previewHtml.includes('Book Demo'));
  assert.ok(previewHtml.includes('Search catalog...'));
  assert.ok(previewHtml.includes('desk@atelier.example'));
  assert.ok(previewHtml.includes('Journal Entries'));
  assert.ok(previewHtml.includes('Commission Work'));

  const keyDefault = buildPreviewStructuralKey(DEFAULT_THEME_BLUEPRINT, { page: 'home' });
  const keyCustom = buildPreviewStructuralKey(widgetBp, { page: 'home' });
  assert.notEqual(keyDefault, keyCustom);
});

test('generates standalone Kadence WP architecture modules, 9-token palette, 3-row builder, and custom/popular plugin compatibility', () => {
  // 9-token palette derivation for light and dark palettes
  const lightPalette = deriveKadencePalette(DEFAULT_THEME_BLUEPRINT.colors);
  const darkPalette = deriveKadencePalette(DEFAULT_THEME_BLUEPRINT.darkMode.colors);
  for (let i = 1; i <= 9; i++) {
    const key = `palette${i}` as keyof typeof lightPalette;
    assert.match(lightPalette[key], /^#[0-9A-F]{6}$/);
    assert.match(darkPalette[key], /^#[0-9A-F]{6}$/);
  }
  assert.equal(lightPalette.palette1, DEFAULT_THEME_BLUEPRINT.colors.primary.toUpperCase());
  assert.equal(lightPalette.palette9, DEFAULT_THEME_BLUEPRINT.colors.background.toUpperCase());
  assert.equal(darkPalette.palette9, DEFAULT_THEME_BLUEPRINT.darkMode.colors.background.toUpperCase());

  const files = generateWordPressThemeFiles(DEFAULT_THEME_BLUEPRINT);
  const byPath = new Map(files.map((f) => [f.path, f.content]));

  // Kadence core modules present
  const requiredKadencePaths = [
    'inc/components/layout.php',
    'inc/components/hooks.php',
    'inc/components/styles.php',
    'inc/components/header-footer-builder.php',
    'inc/components/meta.php',
    'inc/components/elements.php',
    'inc/components/fonts.php',
    'inc/seo-compat.php',
    'inc/custom-fields-compat.php',
  ];
  for (const p of requiredKadencePaths) {
    assert.ok(byPath.has(p), `Missing expected Kadence / ecosystem file: ${p}`);
  }

  // Kadence Blocks & Starter Patterns are omitted by default on new themes
  assert.ok(!byPath.has('inc/kadence-blocks-compat.php'));
  assert.ok(!byPath.has('assets/css/kadence-blocks-compat.css'));
  assert.ok(!byPath.has('patterns/row-hero.php'));
  assert.ok(!byPath.has('patterns/info-box-grid.php'));
  assert.ok(!byPath.has('patterns/cta-row.php'));

  // Legacy GP One core module paths are completely removed
  assert.ok(!byPath.has('inc/structure/layout.php'));
  assert.ok(!byPath.has('inc/structure/hooks.php'));
  assert.ok(!byPath.has('inc/css-output.php'));
  assert.ok(!byPath.has('inc/generateblocks-compat.php'));

  // Companion plugins, Native Recent Posts & commerce/LMS preserved
  assert.ok(byPath.has('inc/plugin-compat.php'));
  assert.ok(byPath.has('template-parts/hero-slidestudio.php'));
  assert.ok(byPath.has('template-parts/content-post-card.php'));
  assert.equal(byPath.has('template-parts/content-bulkcraft.php'), false);
  assert.ok(byPath.has('template-parts/section-formaforge.php'));
  assert.ok(byPath.has('inc/woocommerce-compat.php'));
  assert.ok(byPath.has('inc/learndash-compat.php'));

  // Functions.php wires all Kadence modules, primary sidebar, and zero-jQuery defer
  const functionsPhp = byPath.get('functions.php')!;
  assert.ok(functionsPhp.includes("'primary-sidebar'"));
  assert.ok(functionsPhp.includes('/inc/components/layout.php'));
  assert.ok(functionsPhp.includes('/inc/components/styles.php'));
  assert.ok(functionsPhp.includes('/inc/components/header-footer-builder.php'));
  assert.ok(functionsPhp.includes('/inc/components/meta.php'));
  assert.ok(functionsPhp.includes('/inc/components/elements.php'));
  assert.ok(functionsPhp.includes('/inc/components/fonts.php'));
  assert.ok(!functionsPhp.includes('/inc/kadence-blocks-compat.php'));
  assert.ok(functionsPhp.includes('/inc/seo-compat.php'));
  assert.ok(functionsPhp.includes('/inc/custom-fields-compat.php'));
  assert.ok(functionsPhp.includes("'strategy'  => 'defer'"));

  // style.css & theme.json v3 emit --global-palette1..9 / theme-palette1..9
  const styleCss = byPath.get('style.css')!;
  for (let i = 1; i <= 9; i++) {
    assert.ok(styleCss.includes(`--global-palette${i}:`), `Missing --global-palette${i} in style.css`);
  }

  // Post Settings metabox enforces nonce, autosave guard, and capability check
  const metaPhp = byPath.get('inc/components/meta.php')!;
  assert.ok(metaPhp.includes('wp_nonce_field'));
  assert.ok(metaPhp.includes('wp_verify_nonce'));
  assert.ok(metaPhp.includes('DOING_AUTOSAVE'));
  assert.ok(metaPhp.includes("current_user_can( 'edit_post'"));

  // Dynamic CSS compiler outputs Kadence inline styles cleanly
  const stylesPhp = byPath.get('inc/components/styles.php')!;
  assert.ok(stylesPhp.includes('Kadence_Dynamic_CSS'));
  assert.ok(stylesPhp.includes('wp_add_inline_style'));
  assert.ok(stylesPhp.includes('kadence_dynamic_css'));
  assert.ok(stylesPhp.includes('--global-palette1'));

  // 3-row Header & Footer builder markup present in header.php and footer.php
  const headerPhp = byPath.get('header.php')!;
  const footerPhp = byPath.get('footer.php')!;
  assert.ok(headerPhp.includes('id="masthead"'));
  assert.ok(headerPhp.includes('site-top-header-wrap'));
  assert.ok(headerPhp.includes('site-main-header-wrap'));
  assert.ok(headerPhp.includes('site-bottom-header-wrap'));
  assert.ok(footerPhp.includes('id="colophon"'));
  assert.ok(footerPhp.includes('site-top-footer-wrap'));
  assert.ok(footerPhp.includes('site-middle-footer-wrap'));
  assert.ok(footerPhp.includes('site-bottom-footer-wrap'));

  // SEO bridge supports both Yoast & Rank Math breadcrumbs and Kadence schema de-duplication
  const seoPhp = byPath.get('inc/seo-compat.php')!;
  assert.ok(seoPhp.includes('yoast_breadcrumb'));
  assert.ok(seoPhp.includes('rank_math_the_breadcrumbs'));
  assert.ok(seoPhp.includes('kadence_before_main_content'));
  assert.ok(seoPhp.includes('kadence_microdata'));

  // ACF & Meta Box bridge supports both APIs safely
  const cfPhp = byPath.get('inc/custom-fields-compat.php')!;
  assert.ok(cfPhp.includes("function_exists( 'get_field' )"));
  assert.ok(cfPhp.includes("function_exists( 'rwmb_meta' )"));

  // Beaver Themer + Bricks + Elementor Pro all present in theme-systems-compat.php
  const systemsPhp = byPath.get('inc/theme-systems-compat.php')!;
  assert.ok(systemsPhp.includes('FLThemeBuilderLayoutData'));
  assert.ok(systemsPhp.includes('BRICKS_VERSION'));
  assert.ok(systemsPhp.includes('elementor/theme/register_locations'));

  // theme.json v3 valid with theme-palette1..9, spacingSizes, fluid fontSizes, and Kadence metadata
  const themeJson = JSON.parse(byPath.get('theme.json')!);
  assert.equal(themeJson.version, 3);
  const slugs = new Set(themeJson.settings.color.palette.map((c: { slug: string }) => c.slug));
  for (let i = 1; i <= 9; i++) {
    assert.ok(slugs.has(`theme-palette${i}`), `Missing theme-palette${i} in theme.json`);
  }
  assert.ok(Array.isArray(themeJson.settings.spacing.spacingSizes));
  assert.ok(Array.isArray(themeJson.settings.typography.fontSizes));
  assert.equal(themeJson.settings.custom.kadence.architecture, 'standalone-kadence');
  assert.equal(themeJson.settings.custom.pluginSupport.kadenceBlocks, undefined);
  assert.equal(themeJson.settings.custom.pluginSupport.pluginInstaller, true);
  assert.equal(themeJson.settings.custom.pluginSupport.yoastAndRankMathSeo, true);
  assert.equal(themeJson.settings.custom.pluginSupport.acfAndMetaBox, true);

  // Even if a legacy saved blueprint still includes ecosystem.kadenceBlocks, it is never generated
  const legacyKbBp = normalizeBlueprint(
    {
      ecosystem: {
        ...DEFAULT_THEME_BLUEPRINT.ecosystem,
        kadenceBlocks: {
          enabled: true,
          syncGlobalPalette: true,
          registerStarterPatterns: true,
        },
      } as unknown as typeof DEFAULT_THEME_BLUEPRINT.ecosystem,
    },
    DEFAULT_THEME_BLUEPRINT,
  );
  const legacyKbFiles = generateWordPressThemeFiles(legacyKbBp);
  const legacyKbPaths = new Set(legacyKbFiles.map((f) => f.path));
  assert.ok(!legacyKbPaths.has('inc/kadence-blocks-compat.php'));
  assert.ok(!legacyKbPaths.has('assets/css/kadence-blocks-compat.css'));
  assert.ok(!legacyKbPaths.has('patterns/row-hero.php'));
  assert.ok(!legacyKbPaths.has('patterns/info-box-grid.php'));
  assert.ok(!legacyKbPaths.has('patterns/cta-row.php'));
});

test('Kadence sidebar, container modes, 3-row builder, and legacy GeneratePress One migration work cleanly', () => {
  // Legacy GeneratePress One / GenerateBlocks blueprint migrates cleanly to Kadence
  // and safely discards legacy generateBlocks / kadenceBlocks keys.
  const legacyNormalized = normalizeBlueprint(
    {
      ecosystem: {
        woocommerce: DEFAULT_THEME_BLUEPRINT.ecosystem.woocommerce,
        learnDash: DEFAULT_THEME_BLUEPRINT.ecosystem.learnDash,
        themeSystems: DEFAULT_THEME_BLUEPRINT.ecosystem.themeSystems,
        generatePressOne: {
          dynamicCss: false,
          modularStructureHooks: true,
          layoutMetabox: true,
          conditionalElements: false,
          fontDelivery: 'google-fonts',
          defaultSidebarLayout: 'left-sidebar',
          contentContainerMode: 'contained',
          zeroJqueryAssets: true,
        },
        generateBlocks: {
          enabled: true,
          syncGlobalStyles: true,
          registerStarterPatterns: false,
        },
      } as unknown as typeof DEFAULT_THEME_BLUEPRINT.ecosystem,
    },
    DEFAULT_THEME_BLUEPRINT,
  );
  assert.equal(legacyNormalized.ecosystem.kadence?.dynamicStyles, false);
  assert.equal(legacyNormalized.ecosystem.kadence?.hookedElements, false);
  assert.equal(legacyNormalized.ecosystem.kadence?.fontDelivery, 'google-fonts');
  assert.equal(legacyNormalized.ecosystem.kadence?.defaultSidebarLayout, 'left-sidebar');
  assert.equal(legacyNormalized.ecosystem.kadence?.contentContainerMode, 'normal');
  assert.equal('kadenceBlocks' in legacyNormalized.ecosystem, false);
  assert.equal(legacyNormalized.ecosystem.seo?.renderBreadcrumbs, true);
  assert.equal(legacyNormalized.ecosystem.customFields?.enabled, true);

  // Right sidebar + narrow + top header row + shop page renders in preview
  const kadenceBp = {
    ...DEFAULT_THEME_BLUEPRINT,
    ecosystem: {
      ...DEFAULT_THEME_BLUEPRINT.ecosystem,
      kadence: {
        ...DEFAULT_THEME_BLUEPRINT.ecosystem.kadence!,
        defaultSidebarLayout: 'right-sidebar' as const,
        contentContainerMode: 'narrow' as const,
        fontDelivery: 'system-stack' as const,
        headerRows: {
          topRowEnabled: true,
          mainRowEnabled: true,
          bottomRowEnabled: true,
          mobileDrawerEnabled: true,
        },
      },
      seo: {
        enabled: true,
        renderBreadcrumbs: true,
        deduplicateSchema: true,
      },
    },
  };

  const shopPreview = buildPreviewSrcDoc(kadenceBp, { page: 'shop' });
  assert.ok(shopPreview.includes('--global-palette1:'));
  assert.ok(shopPreview.includes('--global-palette9:'));
  assert.ok(shopPreview.includes('pf-kadence-row--top'));
  assert.ok(shopPreview.includes('pf-kadence-row--bottom'));
  assert.ok(shopPreview.includes('pf-preview-shell--right-sidebar'));
  assert.ok(shopPreview.includes('pf-preview-sidebar'));
  assert.ok(shopPreview.includes('pf-breadcrumbs'));
  assert.ok(shopPreview.includes('var(--global-content-narrow-width)'));

  // System stack mode keeps inc/components/fonts.php on system-stack
  const files = generateWordPressThemeFiles(kadenceBp);
  const fontLib = files.find((f) => f.path === 'inc/components/fonts.php')!.content;
  assert.ok(fontLib.includes("'system-stack'"));
});

test('preconfigured 3-page setup (Home, Blog, Contact Us) and Basic Navigation defaults stay within 3-5 items', () => {
  assert.deepEqual(DEFAULT_THEME_BLUEPRINT.navItems, ['Home', 'Blog', 'Shop', 'Courses', 'Contact Us']);
  assert.ok(DEFAULT_THEME_BLUEPRINT.navItems.length <= 5);

  for (const arch of WIZARD_SITE_ARCHETYPES) {
    assert.ok(arch.navItems.includes('Home'), `Archetype ${arch.id} missing Home`);
    assert.ok(arch.navItems.includes('Blog'), `Archetype ${arch.id} missing Blog`);
    assert.ok(arch.navItems.includes('Contact Us'), `Archetype ${arch.id} missing Contact Us`);
    assert.ok(
      arch.navItems.length >= 3 && arch.navItems.length <= 5,
      `Archetype ${arch.id} navItems out of range`,
    );
  }

  const synced = syncNavItemsForModules(['Home', 'Blog', 'Contact Us'], true, true);
  assert.deepEqual(synced, ['Home', 'Blog', 'Shop', 'Courses', 'Contact Us']);
  const syncedMinimal = syncNavItemsForModules(synced, false, false);
  assert.deepEqual(syncedMinimal, ['Home', 'Blog', 'Contact Us']);
});

test('WordPress theme generator emits starter-setup.php, front-page.php, home.php, page-contact-us.php, and optional FSE templates', () => {
  // Default Hybrid PHP build omits templates/index.html so WordPress actively runs front-page.php
  const defaultFiles = generateWordPressThemeFiles(DEFAULT_THEME_BLUEPRINT);
  const byPath = new Map(defaultFiles.map((f) => [f.path, f.content]));

  assert.equal(DEFAULT_THEME_BLUEPRINT.ecosystem.themeSystems.gutenbergFse, false);
  assert.ok(byPath.has('front-page.php'));
  assert.ok(byPath.has('inc/components/starter-setup.php'));
  assert.ok(byPath.has('home.php'));
  assert.ok(byPath.has('page-contact-us.php'));
  assert.equal(byPath.has('templates/index.html'), false);
  assert.equal(byPath.has('templates/home.html'), false);

  const functionsPhp = byPath.get('functions.php')!;
  assert.ok(functionsPhp.includes('/inc/components/starter-setup.php'));

  const starterPhp = byPath.get('inc/components/starter-setup.php')!;
  assert.ok(starterPhp.includes("add_action( 'after_switch_theme'"));
  assert.ok(starterPhp.includes("'starter-content'"));
  assert.ok(starterPhp.includes("current_user_can( 'manage_options' )"));
  assert.ok(starterPhp.includes('_starter_setup_done'));
  assert.ok(starterPhp.includes("update_option( 'show_on_front', 'page' )"));
  assert.ok(starterPhp.includes("update_option( 'page_on_front'"));
  assert.ok(starterPhp.includes("update_option( 'page_for_posts'"));
  assert.ok(starterPhp.includes('_ensure_front_page_active'));
  assert.ok(starterPhp.includes("'page-contact-us.php'"));
  assert.ok(starterPhp.includes('Primary Navigation'));
  assert.ok(starterPhp.includes('_get_page_url'));

  const headerPhp = byPath.get('header.php')!;
  assert.ok(headerPhp.includes('_get_page_url'));

  const homePhp = byPath.get('home.php')!;
  assert.ok(homePhp.includes('pf-blog-filters'));
  assert.ok(homePhp.includes('get_categories'));
  assert.ok(homePhp.includes('the_posts_pagination'));

  const contactPhp = byPath.get('page-contact-us.php')!;
  assert.ok(contactPhp.includes('Template Name: Contact Us'));
  assert.ok(contactPhp.includes('pf-contact-grid'));
  assert.ok(contactPhp.includes('pf-contact-details'));
  assert.ok(contactPhp.includes('pf-contact-form-panel'));
  assert.ok(contactPhp.includes('shortcode_exists'));
  assert.ok(contactPhp.includes('pf-native-form'));

  // When Gutenberg FSE is explicitly enabled, emits templates/front-page.html, home.html, page-contact-us.html
  const fseFiles = generateWordPressThemeFiles({
    ...DEFAULT_THEME_BLUEPRINT,
    ecosystem: {
      ...DEFAULT_THEME_BLUEPRINT.ecosystem,
      themeSystems: {
        ...DEFAULT_THEME_BLUEPRINT.ecosystem.themeSystems,
        gutenbergFse: true,
      },
    },
  });
  const fseByPath = new Map(fseFiles.map((f) => [f.path, f.content]));
  assert.ok(fseByPath.has('templates/front-page.html'));
  assert.ok(fseByPath.has('templates/home.html'));
  assert.ok(fseByPath.has('templates/page-contact-us.html'));
  assert.equal(fseByPath.has('templates/page-hero.html'), false);

  const frontPageHtml = fseByPath.get('templates/front-page.html')!;
  assert.ok(frontPageHtml.includes('pf-front-hero-fullwidth'));
  assert.ok(frontPageHtml.includes('alignfull'));
  const homeHtml = fseByPath.get('templates/home.html')!;
  assert.ok(homeHtml.includes('wp:query'));
  assert.ok(homeHtml.includes('wp:query-pagination'));
  const contactHtml = fseByPath.get('templates/page-contact-us.html')!;
  assert.ok(contactHtml.includes('wp:columns'));
  assert.ok(contactHtml.includes('<strong>Email:</strong>'));
  assert.ok(contactHtml.includes('<strong>Region:</strong>'));
});

test('previewRenderer renders interactive Blog and Contact Us views with active navigation and category filters', () => {
  const blogHtml = buildPreviewSrcDoc(DEFAULT_THEME_BLUEPRINT, {
    page: 'blog',
    interactiveBridgeToken: 'bridgeToken12345',
  });
  assert.ok(blogHtml.includes('data-pf-page="blog"'));
  assert.ok(blogHtml.includes('Blog &amp; Editorial Index'));
  assert.ok(blogHtml.includes('data-pf-action="filter-blog-cat"'));
  assert.ok(blogHtml.includes('All Posts'));
  assert.ok(blogHtml.includes('pf-blog-card'));
  assert.ok(blogHtml.includes('pf-blog-pagination'));
  assert.ok(blogHtml.includes('<span>Blog</span>'));
  assert.ok(blogHtml.includes('data-pf-nav-page="blog" class="pf-nav-link is-active" aria-current="page"'));

  const contactHtml = buildPreviewSrcDoc(DEFAULT_THEME_BLUEPRINT, {
    page: 'contact',
    interactiveBridgeToken: 'bridgeToken12345',
  });
  assert.ok(contactHtml.includes('data-pf-page="contact"'));
  assert.ok(contactHtml.includes('pf-contact-grid'));
  assert.ok(contactHtml.includes('Studio Details'));
  assert.ok(contactHtml.includes(`hello@${DEFAULT_THEME_BLUEPRINT.slug}.com`));
  assert.ok(contactHtml.includes('data-pf-action="submit-formaforge"'));
  assert.ok(contactHtml.includes('<span>Contact Us</span>'));
  assert.ok(contactHtml.includes('data-pf-nav-page="contact" class="pf-nav-link is-active" aria-current="page"'));

  const dirtyBp = {
    ...DEFAULT_THEME_BLUEPRINT,
    recentPostsHeading: 'Blog <script>alert(1)</script>',
    formaForgeSection: {
      ...DEFAULT_THEME_BLUEPRINT.formaForgeSection,
      heading: 'Contact <script>evil()</script>',
    },
  };
  const safeBlog = buildPreviewSrcDoc(dirtyBp, { page: 'blog' });
  const safeContact = buildPreviewSrcDoc(dirtyBp, { page: 'contact' });
  assert.equal(safeBlog.includes('<script>'), false);
  assert.equal(safeContact.includes('<script>'), false);
});

test('Standard WordPress front-page.php renders full-width homepage-hero widget area + SlideStudio fallback and keeps standard pages clean', () => {
  const files = generateWordPressThemeFiles(DEFAULT_THEME_BLUEPRINT);
  const byPath = new Map(files.map((f) => [f.path, f.content]));

  // Custom Hero Page templates & shortcuts from v1.9.3 are removed
  assert.equal(byPath.has('page-templates/template-hero-page.php'), false);
  assert.equal(byPath.has('template-parts/hero-slider-slot.php'), false);
  assert.equal(byPath.has('templates/page-hero.html'), false);
  assert.equal(byPath.has('templates/index.html'), false);

  // Unified Page Title Band is preserved for Standard Pages
  assert.ok(byPath.has('template-parts/page-title-band.php'));

  // functions.php registers the homepage-hero widget area
  const functionsPhp = byPath.get('functions.php')!;
  assert.ok(functionsPhp.includes("'id'            => 'homepage-hero'"));
  assert.ok(functionsPhp.includes('Homepage Full-Width Hero Slider'));

  // front-page.php renders full-width homepage-hero widget area first, then SlideStudio Pro fallback
  const frontPagePhp = byPath.get('front-page.php')!;
  assert.ok(frontPagePhp.includes('pf-front-hero-fullwidth'));
  assert.ok(frontPagePhp.includes("is_active_sidebar( 'homepage-hero' )"));
  assert.ok(frontPagePhp.includes("dynamic_sidebar( 'homepage-hero' )"));
  assert.ok(frontPagePhp.includes("get_template_part( 'template-parts/hero', 'slidestudio' )"));
  assert.ok(frontPagePhp.includes('_front_page_before_hero'));
  assert.ok(frontPagePhp.includes('_front_page_after_hero'));

  // Standard Pages render unified Page Title Band and NEVER include homepage-hero or hero-slidestudio
  for (const standardTemplate of ['page.php', 'home.php', 'page-contact-us.php']) {
    const content = byPath.get(standardTemplate)!;
    assert.ok(content.includes("'template-parts/page-title'"), `${standardTemplate} should use page-title-band`);
    assert.equal(content.includes('homepage-hero'), false, `${standardTemplate} must not render homepage-hero`);
    assert.equal(content.includes('hero-slidestudio'), false, `${standardTemplate} must not render hero-slidestudio`);
  }

  // meta.php and starter-setup.php do not contain removed custom Hero Page metabox or shortcuts
  const metaPhp = byPath.get('inc/components/meta.php')!;
  assert.equal(metaPhp.includes('_kad_hero_slider_shortcode'), false);

  const starterPhp = byPath.get('inc/components/starter-setup.php')!;
  assert.equal(starterPhp.includes('Add New Hero Page'), false);
  assert.equal(starterPhp.includes('template-hero-page.php'), false);
  assert.ok(starterPhp.includes('get_post_status'));
  assert.ok(starterPhp.includes("update_option( 'show_on_front', 'page' )"));
});

test('previewRenderer restricts full-width Homepage Hero to front-page (home) and renders Page Title Band on standard pages', () => {
  const homeHtml = buildPreviewSrcDoc(DEFAULT_THEME_BLUEPRINT, { page: 'home' });
  assert.ok(homeHtml.includes('data-pf-front-hero="true"'));
  assert.ok(homeHtml.includes('pf-front-hero-fullwidth'));
  assert.equal(homeHtml.includes('<header class="pf-page-title-band"'), false);

  for (const stdPage of ['blog', 'contact', 'shop', 'course'] as const) {
    const html = buildPreviewSrcDoc(DEFAULT_THEME_BLUEPRINT, { page: stdPage });
    assert.ok(html.includes('<header class="pf-page-title-band"'), `${stdPage} must render unified Page Title Band`);
    assert.equal(html.includes('data-pf-front-hero="true"'), false, `${stdPage} must NOT render front-page hero`);
  }
});

test('fixed header height sanitizer clamps desktop/mobile/shrink heights and validates scroll hide options', () => {
  const defaults = resolveHeaderHeightConfig(DEFAULT_THEME_BLUEPRINT.chrome);
  assert.equal(defaults.desktopHeightPx, 80);
  assert.equal(defaults.mobileHeightPx, 64);
  assert.equal(defaults.scrollBehavior, 'none');
  assert.equal(defaults.shrinkHeightPx, 56);
  assert.equal(defaults.mobileShrinkHeightPx, 52);

  const clamped = sanitizeChromeConfig(
    {
      headerHeightDesktopPx: 40,
      headerHeightMobilePx: 220,
      headerScrollBehavior: 'shrink',
      headerShrinkHeightPx: 90,
      headerHideOnScroll: {
        announcementBar: true,
        secondaryRows: false,
        utilities: true,
        logo: true,
      },
    },
    DEFAULT_THEME_BLUEPRINT.chrome,
  );
  assert.equal(clamped.headerHeightDesktopPx, 56, 'Desktop height clamped to min 56px');
  assert.equal(clamped.headerHeightMobilePx, 96, 'Mobile height clamped to max 96px');
  assert.equal(clamped.headerScrollBehavior, 'shrink');
  assert.equal(
    clamped.headerShrinkHeightPx,
    56,
    'Shrink height automatically clamped to never exceed desktop height',
  );
  assert.deepEqual(clamped.headerHideOnScroll, {
    announcementBar: true,
    secondaryRows: false,
    utilities: true,
    logo: true,
  });
});

test('WordPress theme generator and previewRenderer emit fixed header heights, scroll shrink/hide CSS, Customizer controls, and rAF JS', () => {
  const scrollBp = {
    ...DEFAULT_THEME_BLUEPRINT,
    chrome: {
      ...DEFAULT_THEME_BLUEPRINT.chrome,
      headerBehavior: 'sticky' as const,
      headerHeightDesktopPx: 96,
      headerHeightMobilePx: 70,
      headerScrollBehavior: 'shrink' as const,
      headerShrinkHeightPx: 60,
      headerHideOnScroll: {
        announcementBar: true,
        secondaryRows: true,
        utilities: true,
        logo: false,
      },
      showAnnouncementBar: true,
    },
  };

  const files = generateWordPressThemeFiles(scrollBp);
  const byPath = new Map(files.map((f) => [f.path, f.content]));

  const styleCss = byPath.get('style.css') ?? '';
  assert.ok(styleCss.includes('--wp-header-height: 96px;'));
  assert.ok(styleCss.includes('--wp-header-height-mobile: 70px;'));
  assert.ok(styleCss.includes('--wp-header-shrink-height: 60px;'));
  assert.ok(styleCss.includes('.site-header.is-scrolled[data-scroll-behavior="shrink"] .site-header__inner'));
  assert.ok(styleCss.includes('.site-header.is-header-hidden:not(:focus-within):not(.is-menu-open)'));
  assert.ok(styleCss.includes('[data-hide-utilities="true"] [data-pf-header-utility="true"]'));

  const headerPhp = byPath.get('header.php') ?? '';
  assert.ok(headerPhp.includes('data-scroll-behavior="<?php echo esc_attr( $pf_scroll_behavior ); ?>"'));
  assert.ok(headerPhp.includes('data-hide-announcement="true"'));
  assert.ok(headerPhp.includes('data-hide-rows="true"'));
  assert.ok(headerPhp.includes('data-hide-utilities="true"'));
  assert.ok(headerPhp.includes('data-hide-logo="false"'));
  assert.ok(headerPhp.includes('data-pf-header-logo="true"'));
  assert.ok(headerPhp.includes('data-pf-header-utility="true"'));

  const functionsPhp = byPath.get('functions.php') ?? '';
  assert.ok(functionsPhp.includes('_header_height_desktop'));
  assert.ok(functionsPhp.includes('_header_height_mobile'));
  assert.ok(functionsPhp.includes('_header_scroll_behavior'));
  assert.ok(functionsPhp.includes('_header_shrink_height'));
  assert.ok(functionsPhp.includes('_sanitize_header_scroll_behavior'));

  const stylesPhp = byPath.get('inc/components/styles.php') ?? '';
  assert.ok(stylesPhp.includes('--wp-header-height'));
  assert.ok(stylesPhp.includes('--wp-header-height-mobile'));
  assert.ok(stylesPhp.includes('--wp-header-shrink-height'));

  const themeJs = byPath.get('assets/js/theme.js') ?? '';
  assert.ok(themeJs.includes("header.getAttribute('data-scroll-behavior')"));
  assert.ok(themeJs.includes('is-header-hidden'));
  assert.ok(themeJs.includes('requestAnimationFrame(updateHeaderScroll)'));

  const previewHtml = buildPreviewSrcDoc(scrollBp, {
    page: 'home',
    interactiveBridgeToken: 'testtoken123456',
  });
  assert.ok(previewHtml.includes('--wp-header-height: 96px;'));
  assert.ok(previewHtml.includes('--wp-header-height-mobile: 70px;'));
  assert.ok(previewHtml.includes('--wp-header-shrink-height: 60px;'));
  assert.ok(previewHtml.includes('data-scroll-behavior="shrink"'));
  assert.ok(previewHtml.includes('data-hide-utilities="true"'));
  assert.ok(previewHtml.includes('syncHeaderScrollState'));

  const patch = buildPreviewStylePatch(scrollBp, 'light');
  assert.equal(patch.headerHeightDesktopPx, 96);
  assert.equal(patch.headerHeightMobilePx, 70);
  assert.equal(patch.headerShrinkHeightPx, 60);
});

test('Plugin Installer URL normalization validates HTTPS, normalizes GitHub repos/branches/tags, and blocks unsafe hosts', () => {
  // GitHub root repo normalizes to main branch zip archive
  const repo = normalizePluginPackageUrl('https://github.com/acme-wp/slidestudio-pro');
  assert.equal(repo.error, undefined);
  assert.equal(
    repo.normalizedUrl,
    'https://github.com/acme-wp/slidestudio-pro/archive/refs/heads/main.zip',
  );

  // GitHub branch URL normalizes to refs/heads/<branch>.zip
  const branch = normalizePluginPackageUrl('https://github.com/acme-wp/custom-helper/tree/release-2');
  assert.equal(branch.error, undefined);
  assert.equal(
    branch.normalizedUrl,
    'https://github.com/acme-wp/custom-helper/archive/refs/heads/release-2.zip',
  );

  // GitHub tag URL normalizes to refs/tags/<tag>.zip
  const tag = normalizePluginPackageUrl('https://github.com/acme-wp/formaforge/releases/tag/v1.4.0');
  assert.equal(tag.error, undefined);
  assert.equal(
    tag.normalizedUrl,
    'https://github.com/acme-wp/formaforge/archive/refs/tags/v1.4.0.zip',
  );

  // Direct HTTPS .zip URL passes through untouched
  const directZip = normalizePluginPackageUrl('https://releases.example.com/downloads/formaforge-1.4.zip');
  assert.equal(directZip.error, undefined);
  assert.equal(directZip.normalizedUrl, 'https://releases.example.com/downloads/formaforge-1.4.zip');

  // Non-HTTPS, loopback, and private network addresses are rejected
  assert.ok(normalizePluginPackageUrl('http://example.com/plugin.zip').error);
  assert.ok(normalizePluginPackageUrl('https://localhost/plugin.zip').error);
  assert.ok(normalizePluginPackageUrl('https://127.0.0.1/plugin.zip').error);
  assert.ok(normalizePluginPackageUrl('https://192.168.1.20/plugin.zip').error);
  assert.ok(normalizePluginPackageUrl('https://10.0.0.5/plugin.zip').error);
  assert.ok(normalizePluginPackageUrl('https://169.254.169.254/latest.zip').error);
  assert.ok(normalizePluginPackageUrl('javascript:alert(1)').error);
});

test('One-Click Plugin Installer emits secure inc/plugin-installer.php (embedded in Theme Setup), bundles local ZIPs, and omits when disabled', async () => {
  // Default blueprint pre-populates SlideStudio Pro, FormaForge, and Blockcraft Pro (WP BulkCraft removed)
  const defaultInstaller = resolvePluginInstallerConfig(DEFAULT_THEME_BLUEPRINT.plugins);
  assert.equal(defaultInstaller.enabled, true);
  assert.deepEqual(
    defaultInstaller.plugins.map((p) => p.slug),
    ['slidestudio-pro', 'formaforge', 'blockcraft-pro'],
  );
  const defaultBlockcraft = defaultInstaller.plugins[2];
  assert.equal(defaultBlockcraft.name, 'Blockcraft Pro');
  assert.equal(defaultBlockcraft.pluginFile, 'blockcraft-pro/blockcraft-pro.php');
  assert.equal(defaultBlockcraft.sourceUrl, '');
  assert.equal(defaultBlockcraft.required, false);
  assert.equal(defaultBlockcraft.enabled, true);
  assert.equal(defaultBlockcraft.isCoreSuite, true);

  // Create a genuine in-memory WordPress plugin ZIP for FormaForge
  const pluginZip = new JSZip();
  pluginZip.file(
    'formaforge/formaforge.php',
    `<?php\n/**\n * Plugin Name: FormaForge Pro\n * Version: 2.1.0\n */\n`,
  );
  const pluginBuffer = await pluginZip.generateAsync({ type: 'arraybuffer' });
  const zipFile = new File([pluginBuffer], 'formaforge-2.1.0.zip', { type: 'application/zip' });
  const inspected = await inspectUploadedPluginZip(zipFile, 'formaforge', 'formaforge');
  assert.equal(inspected.detectedName, 'FormaForge Pro');
  assert.equal(inspected.detectedSlug, 'formaforge');
  assert.equal(inspected.detectedPluginFile, 'formaforge/formaforge.php');
  assert.equal(inspected.asset.slug, 'formaforge');

  const customBp = {
    ...DEFAULT_THEME_BLUEPRINT,
    plugins: {
      ...DEFAULT_THEME_BLUEPRINT.plugins,
      installer: {
        enabled: true,
        plugins: [
          {
            ...defaultInstaller.plugins[0],
            sourceType: 'url' as const,
            sourceUrl: 'https://github.com/acme-wp/slidestudio-pro',
          },
          {
            ...defaultInstaller.plugins[1],
            sourceType: 'bundled' as const,
            sourceUrl: '',
            bundledFileName: 'formaforge-2.1.0.zip',
          },
          {
            id: 'custom-analytics',
            name: 'My Custom Analytics',
            slug: 'my-custom-analytics',
            pluginFile: 'my-custom-analytics/my-custom-analytics.php',
            description: 'Privacy-first site analytics.',
            required: false,
            enabled: true,
            sourceType: 'url' as const,
            sourceUrl: 'https://github.com/acme-wp/my-custom-analytics/tree/main',
            isCoreSuite: false,
          },
        ],
      },
    },
  };

  const bundledMap = { [inspected.asset.pluginId]: inspected.asset };
  const files = generateWordPressThemeFiles(customBp, { bundledPluginAssets: bundledMap });
  const byPath = new Map(files.map((f) => [f.path, f.content]));

  assert.ok(byPath.has('inc/plugin-installer.php'));
  assert.ok(byPath.has('inc/theme-setup.php'));
  const installerPhp = byPath.get('inc/plugin-installer.php')!;
  const themeSetupPhp = byPath.get('inc/theme-setup.php')!;
  const functionsPhp = byPath.get('functions.php')!;

  // Wired into functions.php and guarded securely
  assert.ok(functionsPhp.includes('/inc/plugin-installer.php'));
  assert.ok(functionsPhp.includes('/inc/theme-setup.php'));
  assert.ok(installerPhp.includes('check_ajax_referer('));
  assert.ok(installerPhp.includes("current_user_can( 'install_plugins' )"));
  assert.ok(installerPhp.includes("current_user_can( 'activate_plugins' )"));
  assert.ok(installerPhp.includes("realpath( get_template_directory() . '/inc/plugins' )"));
  assert.ok(installerPhp.includes('upgrader_source_selection'));
  assert.ok(installerPhp.includes('admin_notices'));
  assert.ok(themeSetupPhp.includes('add_theme_page('));

  // Contains normalized GitHub URLs, bundled relative path, and custom plugin
  assert.ok(installerPhp.includes('https://github.com/acme-wp/slidestudio-pro/archive/refs/heads/main.zip'));
  assert.ok(installerPhp.includes('inc/plugins/formaforge.zip'));
  assert.ok(installerPhp.includes('https://github.com/acme-wp/my-custom-analytics/archive/refs/heads/main.zip'));
  assert.ok(installerPhp.includes('My Custom Analytics'));
  assert.ok(installerPhp.includes('Blockcraft Pro'));
  assert.ok(installerPhp.includes('blockcraft-pro/blockcraft-pro.php'));

  // Legacy saved blueprint missing Blockcraft Pro gets it safely appended without overwriting existing URLs
  const legacyResolved = resolvePluginInstallerConfig({
    ...DEFAULT_THEME_BLUEPRINT.plugins,
    installer: {
      enabled: true,
      plugins: [
        {
          ...defaultInstaller.plugins[0],
          sourceUrl: 'https://github.com/acme-wp/slidestudio-pro',
        },
        defaultInstaller.plugins[1],
      ],
    },
  });
  assert.deepEqual(
    legacyResolved.plugins.map((p) => p.slug),
    ['slidestudio-pro', 'formaforge', 'blockcraft-pro'],
  );
  assert.equal(legacyResolved.plugins[0].sourceUrl, 'https://github.com/acme-wp/slidestudio-pro');
  assert.equal(legacyResolved.plugins[2].sourceUrl, '');
  assert.equal(legacyResolved.plugins[2].required, false);

  // Saved blueprint with customized Blockcraft Pro preserves user settings without duplication
  const customizedResolved = resolvePluginInstallerConfig({
    ...DEFAULT_THEME_BLUEPRINT.plugins,
    installer: {
      enabled: true,
      plugins: [
        {
          ...defaultBlockcraft,
          sourceUrl: 'https://github.com/acme-wp/blockcraft-pro',
          required: true,
          enabled: false,
        },
      ],
    },
  });
  assert.equal(
    customizedResolved.plugins.filter((p) => p.slug === 'blockcraft-pro').length,
    1,
  );
  assert.equal(customizedResolved.plugins[0].sourceUrl, 'https://github.com/acme-wp/blockcraft-pro');
  assert.equal(customizedResolved.plugins[0].required, true);
  assert.equal(customizedResolved.plugins[0].enabled, false);

  // Exported theme ZIP packages the bundled plugin ZIP at <theme-slug>/inc/plugins/formaforge.zip
  const themeZipResult = await createWordPressThemeZip(customBp, {
    bundledPluginAssets: bundledMap,
  });
  const parsedThemeZip = await JSZip.loadAsync(themeZipResult.bytes);
  const expectedBundledPath = `${customBp.slug}/${getBundledPluginZipRelativePath('formaforge')}`;
  assert.ok(parsedThemeZip.file(expectedBundledPath), `Expected bundled plugin ZIP at ${expectedBundledPath}`);
  assert.ok(parsedThemeZip.file(`${customBp.slug}/inc/plugin-installer.php`));
  assert.ok(parsedThemeZip.file(`${customBp.slug}/inc/theme-setup.php`));

  // Disabling the installer omits inc/plugin-installer.php and its require_once
  const disabledFiles = generateWordPressThemeFiles({
    ...customBp,
    plugins: {
      ...customBp.plugins,
      installer: {
        ...customBp.plugins.installer,
        enabled: false,
      },
    },
  });
  const disabledPaths = new Set(disabledFiles.map((f) => f.path));
  assert.ok(!disabledPaths.has('inc/plugin-installer.php'));
  assert.ok(!disabledFiles.find((f) => f.path === 'functions.php')!.content.includes('plugin-installer.php'));
});

test('v1.9.7 legacy migration converts bulkCraft blueprints to Native Recent Posts and removes WP BulkCraft completely', () => {
  const legacyMigrated = normalizeBlueprint(
    {
      bulkCraftHeading: 'Legacy Journal Heading',
      bulkCraftSubheading: 'Legacy journal subtitle.',
      bulkCraftItems: [
        {
          category: 'Notes',
          title: 'Migrated Article',
          excerpt: 'Migrated cleanly from legacy blueprint.',
          meta: '4 min read',
          imageIndex: 0,
        },
        {
          category: 'Design',
          title: 'Second Migrated Article',
          excerpt: 'Second card verifying legacy migration array.',
          meta: '5 min read',
          imageIndex: 1,
        },
      ],
      plugins: {
        slideStudioPro: DEFAULT_THEME_BLUEPRINT.plugins.slideStudioPro,
        formaForge: DEFAULT_THEME_BLUEPRINT.plugins.formaForge,
        wpBulkCraft: {
          enabled: true,
          gridColumns: 4,
          cardDensity: 'airy',
          cssPrefix: 'bulkcraft',
        },
      },
    } as unknown as Partial<typeof DEFAULT_THEME_BLUEPRINT>,
    DEFAULT_THEME_BLUEPRINT,
  );

  assert.equal(legacyMigrated.recentPostsHeading, 'Legacy Journal Heading');
  assert.equal(legacyMigrated.recentPostsSubheading, 'Legacy journal subtitle.');
  assert.equal(legacyMigrated.recentPostsItems[0].title, 'Migrated Article');
  assert.equal(resolveRecentPostsConfig(legacyMigrated.recentPostsConfig).columns, 4);
  assert.equal(resolveRecentPostsConfig(legacyMigrated.recentPostsConfig).cardDensity, 'airy');

  const files = generateWordPressThemeFiles(legacyMigrated);
  const allCode = files.map((f) => f.content).join('\n');
  assert.equal(allCode.toLowerCase().includes('bulkcraft'), false);
  const frontPagePhp = files.find((f) => f.path === 'front-page.php')!.content;
  assert.ok(frontPagePhp.includes('new WP_Query'));
  assert.ok(frontPagePhp.includes('pf-recent-posts-grid'));
  assert.ok(frontPagePhp.includes("get_template_part( 'template-parts/content', 'post-card' )"));
});

test('v1.9.7 Unified Appearance -> Theme Setup, Starter Widget Seeder, and Consolidated Theme Options Customizer panel', () => {
  const files = generateWordPressThemeFiles(DEFAULT_THEME_BLUEPRINT);
  const byPath = new Map(files.map((f) => [f.path, f.content]));

  const themeSetupPhp = byPath.get('inc/theme-setup.php')!;
  assert.ok(themeSetupPhp.includes('Appearance') || themeSetupPhp.includes('add_theme_page('));
  assert.ok(themeSetupPhp.includes('check_ajax_referer('));
  assert.ok(themeSetupPhp.includes("current_user_can( 'edit_theme_options' )"));
  assert.ok(themeSetupPhp.includes('65536'));
  assert.ok(themeSetupPhp.includes('_logo_display_mode'));
  assert.ok(themeSetupPhp.includes('_show_site_tagline'));

  const starterPhp = byPath.get('inc/components/starter-setup.php')!;
  assert.ok(starterPhp.includes('_seed_starter_widgets'));
  assert.ok(starterPhp.includes('_seed_starter_posts'));
  assert.ok(starterPhp.includes('_run_full_starter_setup'));
  assert.ok(starterPhp.includes('_get_starter_setup_status'));
  assert.ok(starterPhp.includes("'homepage-hero'"));

  const functionsPhp = byPath.get('functions.php')!;
  assert.ok(functionsPhp.includes("add_panel(\n\t\t'atelier_nord_theme_options'"));
  assert.ok(functionsPhp.includes("'panel'    => 'atelier_nord_theme_options'"));
  assert.ok(functionsPhp.includes('_logo_display_mode'));
  assert.ok(functionsPhp.includes('_show_site_tagline'));
});

test('v1.9.7 Monogram Logo Placeholder and Text-Only Fallback work consistently in Studio preview and WordPress header.php', () => {
  assert.equal(deriveBrandMonogram('Atelier Nord'), 'AN');
  assert.equal(deriveBrandMonogram('PressForge'), 'PR');
  assert.equal(deriveBrandMonogram('A'), 'A');
  assert.equal(deriveBrandMonogram('   ***   '), 'S');

  const logoDefaults = resolveBrandLogoConfig(DEFAULT_THEME_BLUEPRINT.chrome);
  assert.equal(logoDefaults.logoDisplayMode, 'logo-or-placeholder');
  assert.equal(logoDefaults.showSiteTagline, false);

  // Default preview without uploaded logo shows monogram placeholder + site title
  const monogramPreview = buildPreviewSrcDoc(DEFAULT_THEME_BLUEPRINT, { page: 'home' });
  assert.ok(monogramPreview.includes('data-pf-brand-mode="monogram-placeholder"'));
  assert.ok(monogramPreview.includes('class="pf-brand-monogram"'));
  assert.ok(monogramPreview.includes('>AN<'));
  assert.equal(monogramPreview.includes('class="pf-brand-tagline"'), false);

  // Text-only mode with tagline hides monogram and shows styled site title + tagline
  const textOnlyBp = {
    ...DEFAULT_THEME_BLUEPRINT,
    chrome: {
      ...DEFAULT_THEME_BLUEPRINT.chrome,
      logoDisplayMode: 'text-only' as const,
      showSiteTagline: true,
    },
  };
  const textOnlyPreview = buildPreviewSrcDoc(textOnlyBp, { page: 'home' });
  assert.ok(textOnlyPreview.includes('data-pf-brand-mode="text-only"'));
  assert.equal(textOnlyPreview.includes('class="pf-brand-monogram"'), false);
  assert.ok(textOnlyPreview.includes('class="pf-brand-tagline"'));

  // WordPress header.php + functions.php + style.css emit monogram helper and 3-branch cascade
  const files = generateWordPressThemeFiles(textOnlyBp);
  const byPath = new Map(files.map((f) => [f.path, f.content]));
  const headerPhp = byPath.get('header.php')!;
  const functionsPhp = byPath.get('functions.php')!;
  const styleCss = byPath.get('style.css')!;

  assert.ok(functionsPhp.includes('function atelier_nord_get_brand_monogram'));
  assert.ok(headerPhp.includes("get_theme_mod( 'atelier_nord_logo_display_mode', 'text-only' )"));
  assert.ok(headerPhp.includes('site-branding__monogram'));
  assert.ok(headerPhp.includes('site-branding__tagline'));
  assert.ok(styleCss.includes('.site-branding__monogram'));
  assert.ok(styleCss.includes('.site-branding__tagline'));

  // Structural key must invalidate when logoDisplayMode or showSiteTagline changes so iframe switches live
  const defaultStructKey = buildPreviewStructuralKey(DEFAULT_THEME_BLUEPRINT, { page: 'home' });
  const textOnlyStructKey = buildPreviewStructuralKey(textOnlyBp, { page: 'home' });
  assert.notEqual(textOnlyStructKey, defaultStructKey);
  const taglineOnlyStructKey = buildPreviewStructuralKey(
    {
      ...DEFAULT_THEME_BLUEPRINT,
      chrome: { ...DEFAULT_THEME_BLUEPRINT.chrome, showSiteTagline: true },
    },
    { page: 'home' },
  );
  assert.notEqual(taglineOnlyStructKey, defaultStructKey);
  assert.equal(buildPreviewTextMap({ ...DEFAULT_THEME_BLUEPRINT, themeName: 'Coastal Oak' }).__brandMonogram, 'CO');
});

test('v1.9.7 My Default Stack extracts, sanitizes, and reapplies plugin URLs, header chrome, logo mode, and Recent Posts defaults', () => {
  const configuredBp = {
    ...DEFAULT_THEME_BLUEPRINT,
    chrome: {
      ...DEFAULT_THEME_BLUEPRINT.chrome,
      headerHeightDesktopPx: 92,
      headerScrollBehavior: 'shrink' as const,
      logoDisplayMode: 'text-only' as const,
      showSiteTagline: true,
    },
    recentPostsConfig: {
      enabled: true,
      columns: 4 as const,
      cardDensity: 'airy' as const,
      postCount: 6,
      showCategory: true,
      showExcerpt: true,
    },
  };

  const stack = extractDefaultStackFromBlueprint(configuredBp);
  const sanitized = sanitizeStudioDefaultStack(stack, DEFAULT_THEME_BLUEPRINT);
  assert.ok(sanitized);
  assert.equal(sanitized.chromeDefaults.headerHeightDesktopPx, 92);
  assert.equal(sanitized.chromeDefaults.logoDisplayMode, 'text-only');
  assert.equal(sanitized.chromeDefaults.showSiteTagline, true);
  assert.equal(sanitized.recentPostsConfig.columns, 4);
  assert.equal(sanitized.recentPostsConfig.postCount, 6);

  const freshTarget = applyDefaultStackToBlueprint(DEFAULT_THEME_BLUEPRINT, sanitized);
  assert.equal(freshTarget.chrome.headerHeightDesktopPx, 92);
  assert.equal(freshTarget.chrome.headerScrollBehavior, 'shrink');
  assert.equal(freshTarget.chrome.logoDisplayMode, 'text-only');
  assert.equal(freshTarget.chrome.showSiteTagline, true);
  assert.equal(freshTarget.recentPostsConfig?.columns, 4);
  assert.equal(freshTarget.recentPostsConfig?.postCount, 6);
  // Preserves target site's unique brand name and colors
  assert.equal(freshTarget.themeName, DEFAULT_THEME_BLUEPRINT.themeName);
  assert.deepEqual(freshTarget.colors, DEFAULT_THEME_BLUEPRINT.colors);
});

test('v1.9.8 Mega Menu auto-enables and populates current site pages with nested columns, promo cards, and widgets', () => {
  const mega = buildDefaultMegaMenuFromBlueprint(DEFAULT_THEME_BLUEPRINT);
  assert.equal(mega.enabled, true);
  assert.equal(mega.triggerMode, 'hover-click');

  const topItems = mega.items.filter((i) => i.parentId === null);
  const topLabels = topItems.map((i) => i.label);
  assert.deepEqual(topLabels, ['Home', 'Blog', 'Shop', 'Courses', 'Contact Us']);

  // Shop, Courses, and Blog are automatically configured as rich Mega Menus
  const shopItem = topItems.find((i) => i.pageKey === 'shop');
  assert.ok(shopItem);
  assert.equal(shopItem.isMegaMenu, true);
  assert.ok(shopItem.promoCard?.enabled, 'Shop Mega Menu should include a featured promo card');

  const blogItem = topItems.find((i) => i.pageKey === 'blog');
  assert.ok(blogItem);
  assert.equal(blogItem.isMegaMenu, true);

  // Embedded widgets (Recent Posts / Search / Newsletter) are pre-wired inside columns
  assert.ok(
    mega.items.some((i) => i.widgetType === 'recent-posts'),
    'Default Mega Menu should include a live Recent Posts widget',
  );
  assert.ok(
    mega.items.some((i) => i.widgetType && i.widgetType !== 'none'),
    'Default Mega Menu should include embedded Mega Menu widgets',
  );

  // Syncing pages restores any missing active pages cleanly without duplicating existing ones
  const pruned = {
    ...mega,
    items: mega.items.filter((i) => i.pageKey !== 'contact'),
  };
  const synced = syncMegaMenuWithCurrentPages(pruned, DEFAULT_THEME_BLUEPRINT);
  assert.ok(synced.items.some((i) => i.parentId === null && i.pageKey === 'contact'));
  assert.equal(
    synced.items.filter((i) => i.parentId === null && i.pageKey === 'home').length,
    1,
    'Sync must not duplicate existing Home page item',
  );

  // extractTopLevelNavLabels stays bounded to 1..5 for Firestore rules compatibility
  const labels = extractTopLevelNavLabels(synced.items, DEFAULT_THEME_BLUEPRINT.navItems);
  assert.ok(labels.length >= 1 && labels.length <= 5);
});

test('v1.9.8 WordPress-style nested tree operations: indent, outdent, move, drag reorder, add widget/link/page, remove subtree', () => {
  const base = resolveEffectiveMegaMenu(DEFAULT_THEME_BLUEPRINT);

  // Add a custom link at top level, then indent it under Contact Us (depth 0 -> depth 1)
  const withLink = addMegaMenuCustomLink(base.items, 'FAQ', '/faq', null);
  const faq = withLink.find((i) => i.label === 'FAQ')!;
  assert.ok(faq);
  assert.equal(getMegaMenuItemDepth(withLink, faq.id), 0);
  assert.equal(canIndentMegaMenuItem(withLink, faq.id), true);

  const indented = indentMegaMenuItem(withLink, faq.id);
  assert.equal(getMegaMenuItemDepth(indented, faq.id), 1);
  assert.equal(canOutdentMegaMenuItem(indented, faq.id), true);

  const outdented = outdentMegaMenuItem(indented, faq.id);
  assert.equal(getMegaMenuItemDepth(outdented, faq.id), 0);

  // Add an embedded widget inside Shop column
  const shopRoot = outdented.find((t) => t.parentId === null && t.pageKey === 'shop')!;
  const shopCol = outdented.find((i) => i.parentId === shopRoot.id)!;
  const withWidget = addMegaMenuWidgetItem(outdented, 'newsletter', shopCol.id);
  const addedWidget = withWidget.find((i) => i.widgetType === 'newsletter' && i.parentId === shopCol.id);
  assert.ok(addedWidget);
  assert.equal(addedWidget.parentId, shopCol.id);
  assert.ok(addedWidget.widgetAreaSlot);

  // Move and drag reorder keep tree valid
  const moved = moveMegaMenuItem(withWidget, faq.id, 'up');
  assert.equal(moved.length, withWidget.length);
  const firstId = moved[0].id;
  const dragged = reorderMegaMenuItemDrag(moved, faq.id, firstId, 'before');
  assert.equal(dragged[0].id, faq.id);

  // Add page items & remove parent cascades subtree removal cleanly
  const withPages = addMegaMenuPageItems(
    dragged,
    [
      {
        label: 'About',
        url: '/about',
        pageKey: 'contact',
        description: 'About our studio',
        icon: 'compass',
      },
    ],
    null,
  );
  assert.ok(withPages.some((i) => i.label === 'About'));
  const shopRootId = withPages.find((i) => i.parentId === null && i.pageKey === 'shop')!.id;
  const withoutShop = removeMegaMenuItem(withPages, shopRootId);
  assert.equal(
    withoutShop.some((i) => i.id === shopRootId || i.parentId === shopRootId),
    false,
  );

  // Presets rebuild cleanly
  const editorial = applyMegaMenuPreset('editorial-hub', DEFAULT_THEME_BLUEPRINT);
  assert.equal(editorial.enabled, true);
  assert.ok(editorial.items.some((i) => i.isMegaMenu));
});

test('v1.9.8 Live Preview renders interactive Mega Menu panels, widgets, badges, promo cards & updates structural key', () => {
  const html = buildPreviewSrcDoc(DEFAULT_THEME_BLUEPRINT, {
    page: 'home',
    colorMode: 'light',
    showPluginRegions: false,
  });

  assert.ok(html.includes('pf-mega-panel'), 'Live preview should render Mega Menu panels out of the box');
  assert.ok(html.includes('data-pf-mega-item'), 'Live preview should bind interactive Mega Menu parent items');
  assert.ok(html.includes('pf-mega-promo'), 'Live preview should render optional promo cards');
  assert.ok(html.includes('pf-mega-widget'), 'Live preview should render live embedded Mega Menu widgets');
  assert.ok(html.includes('pf-mega-badge'), 'Live preview should render item badges');

  const keyBefore = buildPreviewStructuralKey(DEFAULT_THEME_BLUEPRINT, { page: 'home' });
  const toggledOff = {
    ...DEFAULT_THEME_BLUEPRINT,
    megaMenu: {
      ...resolveEffectiveMegaMenu(DEFAULT_THEME_BLUEPRINT),
      enabled: false,
    },
  };
  const keyAfter = buildPreviewStructuralKey(toggledOff, { page: 'home' });
  assert.notEqual(keyBefore, keyAfter, 'Structural key must invalidate when Mega Menu configuration changes');
});

test('v1.9.8 WordPress theme export emits inc/mega-menu.php, Appearance -> Menus fields, mega-menu-1..4 widget areas, starter auto-seed, and Customizer controls', () => {
  const files = generateWordPressThemeFiles(DEFAULT_THEME_BLUEPRINT);
  const byPath = new Map(files.map((f) => [f.path, f.content]));

  assert.ok(byPath.has('inc/mega-menu.php'), 'Should emit inc/mega-menu.php');
  const megaPhp = byPath.get('inc/mega-menu.php')!;
  const functionsPhp = byPath.get('functions.php')!;
  const headerPhp = byPath.get('header.php')!;
  const styleCss = byPath.get('style.css')!;
  const themeJs = byPath.get('assets/js/theme.js')!;
  const starterPhp = byPath.get('inc/components/starter-setup.php')!;
  const themeSetupPhp = byPath.get('inc/theme-setup.php')!;
  const readmeTxt = byPath.get('README.txt')!;

  // inc/mega-menu.php hooks, security, walker, and 4 widget areas
  assert.ok(megaPhp.includes("add_action( 'wp_nav_menu_item_custom_fields'"));
  assert.ok(megaPhp.includes("add_action( 'wp_update_nav_menu_item'"));
  assert.ok(megaPhp.includes('wp_verify_nonce'));
  assert.ok(megaPhp.includes("current_user_can( 'edit_theme_options' )"));
  assert.ok(megaPhp.includes('extends Walker_Nav_Menu'));
  assert.ok(megaPhp.includes("'mega-menu-1'"));
  assert.ok(megaPhp.includes("'mega-menu-4'"));
  assert.ok(megaPhp.includes('dynamic_sidebar( $widget_area )'));
  assert.ok(megaPhp.includes("add_filter( 'wp_nav_menu_args'"));

  // functions.php requires inc/mega-menu.php and adds Customizer Mega Menu controls under Theme Options
  assert.ok(functionsPhp.includes("'/inc/mega-menu.php'"));
  assert.ok(functionsPhp.includes('_mega_menu_section'));
  assert.ok(functionsPhp.includes('_mega_menu_enabled'));
  assert.ok(functionsPhp.includes('_mega_menu_trigger'));

  // header.php allows depth=3 for Top -> Column -> Links
  assert.ok(headerPhp.includes("'depth'          => 3"));

  // style.css & assets/js/theme.js include Mega Menu styling and accessible vanilla JS controller
  assert.ok(styleCss.includes('.pf-mega-panel'));
  assert.ok(styleCss.includes('.pf-mega-widget-slot'));
  assert.ok(themeJs.includes('.pf-nav-item--has-mega'));
  assert.ok(themeJs.includes('is-mega-open'));

  // starter-setup.php auto-builds Primary Mega Menu from current published pages & seeds mega-menu-1..4
  assert.ok(starterPhp.includes('_seed_primary_mega_menu'));
  assert.ok(starterPhp.includes('_seed_mega_menu_widget_areas'));
  assert.ok(starterPhp.includes("'_pf_mega_enabled' => '1'"));
  assert.ok(starterPhp.includes('get_pages('));

  // theme-setup.php JSON export/import allowlist includes Mega Menu settings
  assert.ok(themeSetupPhp.includes('_mega_menu_enabled'));
  assert.ok(themeSetupPhp.includes('_mega_menu_trigger'));
  assert.ok(readmeTxt.includes('inc/mega-menu.php'));
});

test('v1.9.9 Responsive Mobile Mega Menu config defaults, breakpoint clamping (600-1280px), and per-item hideOnMobile sanitization', () => {
  const defaultMega = buildDefaultMegaMenuFromBlueprint(DEFAULT_THEME_BLUEPRINT);
  const resolvedDefaults = resolveMegaMenuMobileSettings(defaultMega);
  assert.equal(resolvedDefaults.mobileBreakpointPx, 1024);
  assert.equal(resolvedDefaults.showWidgetsOnMobile, true);
  assert.equal(resolvedDefaults.showPromoCardsOnMobile, true);

  assert.equal(clampMegaMenuMobileBreakpoint(320), 600);
  assert.equal(clampMegaMenuMobileBreakpoint(2000), 1280);
  assert.equal(clampMegaMenuMobileBreakpoint(768), 768);
  assert.equal(clampMegaMenuMobileBreakpoint(undefined), 1024);

  const sanitized = sanitizeMegaMenuConfig(
    {
      ...defaultMega,
      mobileBreakpointPx: 480,
      showWidgetsOnMobile: false,
      showPromoCardsOnMobile: false,
      items: defaultMega.items.map((item, idx) =>
        idx === 0 ? { ...item, hideOnMobile: true } : item,
      ),
    },
    DEFAULT_THEME_BLUEPRINT,
  );
  assert.equal(sanitized.mobileBreakpointPx, 600);
  assert.equal(sanitized.showWidgetsOnMobile, false);
  assert.equal(sanitized.showPromoCardsOnMobile, false);
  assert.equal(sanitized.items[0].hideOnMobile, true);
  assert.equal(sanitized.items[1].hideOnMobile, undefined);
});

test('v1.9.9 Live Preview emits full-screen mobile overlay, dynamic breakpoint CSS, hover-capable guard, and hide toggles', () => {
  const defaultHtml = buildPreviewSrcDoc(DEFAULT_THEME_BLUEPRINT, {
    page: 'home',
    colorMode: 'light',
    showPluginRegions: false,
  });

  assert.ok(defaultHtml.includes('pf-mobile-menu-toggle'), 'Preview should render 44px hamburger trigger');
  assert.ok(defaultHtml.includes('id="pf-primary-mobile-nav"'), 'Preview should render single shared nav overlay');
  assert.ok(defaultHtml.includes('pf-mobile-overlay-header'), 'Preview should include sticky overlay header');
  assert.ok(defaultHtml.includes('pf-mobile-menu-close'), 'Preview should include overlay close button');
  assert.ok(
    defaultHtml.includes('@media (min-width: 1024px) and (hover: hover) and (pointer: fine)'),
    'Desktop hover mega menu must be guarded for fine-pointer devices above breakpoint',
  );
  assert.ok(
    defaultHtml.includes('@media (max-width: 1023px)'),
    'Default mobile overlay media query should trigger below 1024px',
  );
  assert.ok(defaultHtml.includes('data-pf-mobile-breakpoint="1024"'));
  const defaultBodyTag = defaultHtml.match(/<body[^>]*>/)?.[0] ?? '';
  assert.equal(defaultBodyTag.includes('pf-mobile-hide-widgets'), false);
  assert.equal(defaultBodyTag.includes('pf-mobile-hide-promos'), false);

  const baseMega = resolveEffectiveMegaMenu(DEFAULT_THEME_BLUEPRINT);
  const customMobileBp = {
    ...DEFAULT_THEME_BLUEPRINT,
    megaMenu: {
      ...baseMega,
      mobileBreakpointPx: 768,
      showWidgetsOnMobile: false,
      showPromoCardsOnMobile: false,
      items: baseMega.items.map((item) =>
        item.pageKey === 'contact' ? { ...item, hideOnMobile: true } : item,
      ),
    },
  };

  const customHtml = buildPreviewSrcDoc(customMobileBp, { page: 'home' });
  const customBodyTag = customHtml.match(/<body[^>]*>/)?.[0] ?? '';
  assert.ok(customHtml.includes('@media (max-width: 767px)'), 'Custom 768px breakpoint should update preview media query');
  assert.ok(customHtml.includes('data-pf-mobile-breakpoint="768"'));
  assert.ok(customBodyTag.includes('pf-mobile-hide-widgets'));
  assert.ok(customBodyTag.includes('pf-mobile-hide-promos'));
  assert.ok(customHtml.includes('pf-hide-mobile'));

  assert.notEqual(
    buildPreviewStructuralKey(DEFAULT_THEME_BLUEPRINT, { page: 'home' }),
    buildPreviewStructuralKey(customMobileBp, { page: 'home' }),
    'Structural preview key must invalidate when mobile menu settings change',
  );
});

test('v1.9.9 WordPress export emits full-screen mobile overlay, Customizer breakpoint/visibility controls, dynamic inline CSS, and per-item hide-on-mobile', () => {
  const baseMega = resolveEffectiveMegaMenu(DEFAULT_THEME_BLUEPRINT);
  const customBp = {
    ...DEFAULT_THEME_BLUEPRINT,
    megaMenu: {
      ...baseMega,
      mobileBreakpointPx: 900,
      showWidgetsOnMobile: false,
      showPromoCardsOnMobile: true,
      items: baseMega.items.map((item) =>
        item.pageKey === 'contact' ? { ...item, hideOnMobile: true } : item,
      ),
    },
  };

  const files = generateWordPressThemeFiles(customBp);
  const byPath = new Map(files.map((f) => [f.path, f.content]));

  const headerPhp = byPath.get('header.php')!;
  const functionsPhp = byPath.get('functions.php')!;
  const megaPhp = byPath.get('inc/mega-menu.php')!;
  const themeJs = byPath.get('assets/js/theme.js')!;
  const starterPhp = byPath.get('inc/components/starter-setup.php')!;
  const themeSetupPhp = byPath.get('inc/theme-setup.php')!;

  // header.php full-screen overlay structure, footer actions & dynamic breakpoint attribute
  assert.ok(headerPhp.includes('pf-mobile-menu-toggle'));
  assert.ok(headerPhp.includes('data-mobile-breakpoint='));
  assert.ok(headerPhp.includes('pf-mobile-overlay-header'));
  assert.ok(headerPhp.includes('pf-mobile-menu-close'));
  assert.ok(headerPhp.includes('pf-mobile-overlay-body'));
  assert.ok(headerPhp.includes('pf-mobile-overlay-footer'));
  assert.ok(headerPhp.includes('pf-mobile-overlay-action'));

  // functions.php Customizer mobile breakpoint & widget/promo visibility controls
  assert.ok(functionsPhp.includes('_mega_mobile_breakpoint'));
  assert.ok(functionsPhp.includes('_mega_mobile_widgets'));
  assert.ok(functionsPhp.includes('_mega_mobile_promos'));
  assert.ok(functionsPhp.includes('_sanitize_mega_mobile_breakpoint'));

  // inc/mega-menu.php dynamic responsive CSS, touch targets, reduced-motion, body_class toggles, and Appearance -> Menus per-item checkbox
  assert.ok(megaPhp.includes('_get_mega_menu_mobile_breakpoint'));
  assert.ok(megaPhp.includes('_show_mega_widgets_on_mobile'));
  assert.ok(megaPhp.includes('_show_mega_promos_on_mobile'));
  assert.ok(megaPhp.includes('_enqueue_mega_menu_responsive_css'));
  assert.ok(megaPhp.includes('wp_add_inline_style'));
  assert.ok(megaPhp.includes('_pf_mega_hide_mobile'));
  assert.ok(megaPhp.includes('pf-hide-mobile'));
  assert.ok(megaPhp.includes('pf-mobile-hide-widgets'));
  assert.ok(megaPhp.includes('pf-mobile-hide-promos'));
  assert.ok(megaPhp.includes('pf-mobile-menu-open'));
  assert.ok(megaPhp.includes('@media (hover: none), (pointer: coarse)'));
  assert.ok(megaPhp.includes('@media (prefers-reduced-motion: reduce)'));

  // assets/js/theme.js full-screen overlay controller (scroll lock, close button, focus trap, synced dark toggles, resize cleanup)
  assert.ok(themeJs.includes('pf-mobile-menu-open'));
  assert.ok(themeJs.includes('pf-mobile-menu-close'));
  assert.ok(themeJs.includes('data-mobile-breakpoint'));
  assert.ok(themeJs.includes("event.key === 'Tab'"));
  assert.ok(themeJs.includes("document.querySelectorAll('.pf-theme-toggle')"));

  // starter-setup.php persists per-item hide-on-mobile meta and theme-setup.php exports mobile theme_mods
  assert.ok(starterPhp.includes("'_pf_mega_hide_mobile' => '1'"));
  assert.ok(themeSetupPhp.includes('_mega_mobile_breakpoint'));
  assert.ok(themeSetupPhp.includes('_mega_mobile_widgets'));
  assert.ok(themeSetupPhp.includes('_mega_mobile_promos'));
  assert.ok((byPath.get('README.txt') ?? '').includes('900px'));
});

test('v1.9.10 Mega Menu overlay fixes vertical stacking, desktop .pf-nav-list spacing, 2-col tablet / 1-col phone grid, and edge-to-edge padding', () => {
  const previewHtml = buildPreviewSrcDoc(DEFAULT_THEME_BLUEPRINT, { page: 'home' });

  // Desktop .pf-nav-list horizontal flex gap
  assert.match(
    previewHtml,
    /\.pf-nav-list\s*\{\s*display:\s*flex;\s*align-items:\s*center;\s*gap:\s*1\.25rem;/,
    'Desktop .pf-nav-list must maintain horizontal flex layout with gap',
  );
  // Mobile/tablet overlay stacks .pf-nav-item vertically (fixes 50/50 split bug)
  assert.match(
    previewHtml,
    /\.pf-nav-item,\s*\.pf-nav-item--has-mega,\s*\.pf-nav-item--has-dropdown\s*\{\s*position:\s*static;\s*display:\s*flex;\s*flex-direction:\s*column;\s*align-items:\s*stretch;/,
    'Overlay nav items must explicitly switch to flex-direction: column so panels stack below triggers',
  );
  // Tablet 2-column grid with odd last-child full-width span & edge-to-edge padding
  assert.ok(previewHtml.includes('grid-template-columns: repeat(2, minmax(0, 1fr));'));
  assert.ok(previewHtml.includes('.pf-mega-panel-inner > .pf-mega-col:last-child:nth-child(odd)'));
  assert.ok(previewHtml.includes('grid-column: 1 / -1;'));
  assert.ok(previewHtml.includes('padding: 0.5rem 1.75rem 2rem;'));
  // Phone < 640px collapses to 1-column stack with compact padding
  assert.ok(previewHtml.includes('@media (max-width: 639px)'));
  assert.ok(previewHtml.includes('grid-template-columns: minmax(0, 1fr);'));
  // Stale 520px .pf-nav gap removed
  assert.equal(
    previewHtml.includes('.pf-nav { gap: 0.85rem; }'),
    false,
    'Stale @media (max-width: 520px) .pf-nav gap should be removed',
  );

  // WordPress exported inc/mega-menu.php matches exact responsive behavior
  const files = generateWordPressThemeFiles(DEFAULT_THEME_BLUEPRINT);
  const megaPhp = files.find((f) => f.path === 'inc/mega-menu.php')!.content;
  assert.match(
    megaPhp,
    /\.primary-navigation li\.menu-item,\s*\.primary-navigation > \.pf-mobile-overlay-body > ul > li\s*\{\s*display:\s*flex;\s*flex-direction:\s*column;\s*align-items:\s*stretch;/,
  );
  assert.ok(megaPhp.includes('grid-template-columns: repeat(2, minmax(0, 1fr));'));
  assert.ok(megaPhp.includes('.pf-mega-grid > li:last-child:nth-child(odd)'));
  assert.ok(megaPhp.includes('@media (max-width: %3$dpx)'));
  assert.ok(megaPhp.includes('min( 639, max( 320, $max_px ) )'));
});

test('v1.9.10 Theme Updater URL normalizers validate GitHub repos, Google Drive folders, and HTTPS JSON manifests safely', () => {
  // GitHub URL normalization
  const ghMain = normalizeGitHubThemeRepoUrl('https://github.com/atelier-studio/nord-theme.git');
  assert.equal(ghMain.valid, true);
  assert.equal(ghMain.canonicalUrl, 'https://github.com/atelier-studio/nord-theme');
  assert.equal(ghMain.owner, 'atelier-studio');
  assert.equal(ghMain.repo, 'nord-theme');

  const ghBranch = normalizeGitHubThemeRepoUrl('https://github.com/atelier-studio/nord-theme/tree/release-2');
  assert.equal(ghBranch.valid, true);
  assert.equal(ghBranch.detectedBranch, 'release-2');

  assert.equal(normalizeGitHubThemeRepoUrl('http://github.com/atelier-studio/nord-theme').valid, false);
  assert.equal(normalizeGitHubThemeRepoUrl('https://gitlab.com/atelier-studio/nord-theme').valid, false);

  // Google Drive shared folder URL normalization
  const gd1 = normalizeGoogleDriveFolderUrl('https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz?usp=sharing');
  assert.equal(gd1.valid, true);
  assert.equal(gd1.folderId, '1AbCdEfGhIjKlMnOpQrStUvWxYz');
  assert.equal(gd1.canonicalUrl, 'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz');

  const gd2 = normalizeGoogleDriveFolderUrl('https://drive.google.com/drive/u/0/folders/9ZyXwVuTsRqPoNmLkJiHgFeDcBa');
  assert.equal(gd2.valid, true);
  assert.equal(gd2.folderId, '9ZyXwVuTsRqPoNmLkJiHgFeDcBa');

  const gd3 = normalizeGoogleDriveFolderUrl('https://drive.google.com/open?id=AbCdEf1234567890_xyz');
  assert.equal(gd3.valid, true);
  assert.equal(gd3.folderId, 'AbCdEf1234567890_xyz');

  assert.equal(normalizeGoogleDriveFolderUrl('http://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp').valid, false);
  assert.equal(normalizeGoogleDriveFolderUrl('https://drive.google.com/file/d/short/view').valid, false);

  // Custom HTTPS JSON manifest normalization + private host blocking
  const mfOk = normalizeThemeUpdateManifestUrl('https://updates.example.com/themes/nord/theme-update.json');
  assert.equal(mfOk.valid, true);
  assert.equal(normalizeThemeUpdateManifestUrl('http://updates.example.com/update.json').valid, false);
  assert.equal(normalizeThemeUpdateManifestUrl('https://localhost/update.json').valid, false);
  assert.equal(normalizeThemeUpdateManifestUrl('https://192.168.1.10/update.json').valid, false);
  assert.equal(normalizeThemeUpdateManifestUrl('https://10.0.0.5/update.json').valid, false);
});

test('v1.9.10 Native WordPress Theme Self-Updater exports inc/theme-updater.php, Update URI, Drive & GitHub fetchers, and Default Stack persistence', () => {
  // Disabled by default: omits inc/theme-updater.php and Update URI header
  const defaultFiles = generateWordPressThemeFiles(DEFAULT_THEME_BLUEPRINT);
  const defaultByPath = new Map(defaultFiles.map((f) => [f.path, f.content]));
  assert.equal(defaultByPath.has('inc/theme-updater.php'), false);
  assert.equal(defaultByPath.has('theme-update.json'), false);
  assert.equal(defaultByPath.get('style.css')!.includes('Update URI:'), false);
  assert.equal(defaultByPath.get('functions.php')!.includes('inc/theme-updater.php'), false);

  // Dual GitHub + Google Drive Folder enabled
  const updaterBp = {
    ...DEFAULT_THEME_BLUEPRINT,
    themeUpdater: resolveThemeUpdaterConfig({
      enabled: true,
      sourceMode: 'github-and-drive',
      primarySource: 'google-drive',
      githubRepoUrl: 'https://github.com/atelier-nord/wp-theme',
      githubBranch: 'main',
      googleDriveFolderUrl: 'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz?usp=sharing',
    }),
  };

  const files = generateWordPressThemeFiles(updaterBp);
  const byPath = new Map(files.map((f) => [f.path, f.content]));

  const styleCss = byPath.get('style.css')!;
  const functionsPhp = byPath.get('functions.php')!;
  const updaterPhp = byPath.get('inc/theme-updater.php')!;
  const setupPhp = byPath.get('inc/theme-setup.php')!;
  const sampleManifest = byPath.get('theme-update.json')!;
  const themeJson = JSON.parse(byPath.get('theme.json')!);

  // style.css Update URI uses primary source (Google Drive canonical URL)
  assert.ok(
    styleCss.includes('Update URI: https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz'),
    'style.css must emit Update URI header to prevent wp.org slug collisions',
  );
  assert.ok(functionsPhp.includes("require_once get_template_directory() . '/inc/theme-updater.php';"));
  assert.equal(themeJson.settings.custom.pluginSupport.themeUpdater, true);

  // inc/theme-updater.php core WP hooks, GitHub & Google Drive handlers, ZIP folder normalizer, and security guards
  assert.ok(updaterPhp.includes("add_filter( 'pre_set_site_transient_update_themes'"));
  assert.ok(updaterPhp.includes("add_filter( 'upgrader_source_selection'"));
  assert.ok(updaterPhp.includes("add_action( 'upgrader_process_complete'"));
  assert.ok(updaterPhp.includes("add_filter( 'http_request_args'"));
  assert.ok(updaterPhp.includes('https://api.github.com/repos/'));
  assert.ok(updaterPhp.includes('https://raw.githubusercontent.com/'));
  assert.ok(updaterPhp.includes('https://www.googleapis.com/drive/v3/files'));
  assert.ok(updaterPhp.includes('https://drive.google.com/embeddedfolderview?id='));
  assert.ok(updaterPhp.includes('https://drive.usercontent.google.com/download?id='));
  assert.ok(updaterPhp.includes("current_user_can( 'update_themes' )"));
  assert.ok(updaterPhp.includes('check_admin_referer'));
  assert.ok(updaterPhp.includes('_GITHUB_TOKEN'));
  assert.ok(updaterPhp.includes('_GDRIVE_API_KEY'));
  assert.ok(setupPhp.includes('_render_theme_updater_card'));

  // Sample theme-update.json template included for Google Drive / JSON manifest modes
  const parsedManifest = JSON.parse(sampleManifest);
  assert.equal(parsedManifest.theme, updaterBp.slug);
  assert.equal(parsedManifest.version, updaterBp.version);

  // My Default Stack round-trip preserves themeUpdater without adding extra top-level stack keys (Firestore compatible)
  const stack = extractDefaultStackFromBlueprint(updaterBp, 'Agency Stack');
  assert.deepEqual(Object.keys(stack).sort(), [
    'chromeDefaults',
    'formaForge',
    'id',
    'kadence',
    'label',
    'learnDash',
    'pluginsInstaller',
    'recentPostsConfig',
    'slideStudioPro',
    'themeSystems',
    'updatedAt',
    'woocommerce',
  ]);
  const restored = applyDefaultStackToBlueprint(DEFAULT_THEME_BLUEPRINT, stack);
  assert.equal(restored.themeUpdater?.enabled, true);
  assert.equal(restored.themeUpdater?.sourceMode, 'github-and-drive');
  assert.equal(restored.themeUpdater?.primarySource, 'google-drive');
  assert.equal(restored.themeUpdater?.githubRepoUrl, 'https://github.com/atelier-nord/wp-theme');
  assert.equal(
    restored.themeUpdater?.googleDriveFolderUrl,
    'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz',
  );
});

test('Google Drive publish helpers bump versions, preserve GitHub in dual mode, and align -v ZIP manifest filenames', () => {
  // bumpSemver
  assert.equal(bumpSemver('1.0.0', 'patch'), '1.0.1');
  assert.equal(bumpSemver('1.0.0', 'minor'), '1.1.0');
  assert.equal(bumpSemver('1.2', 'patch'), '1.2.1');
  assert.equal(bumpSemver('2.3.9', 'minor'), '2.4.0');

  const folderId = '1ZyXwVuTsRqPoNmLkJiHgFeDcBa';
  const expectedUrl = getCanonicalDriveFolderUrl(folderId);
  assert.equal(expectedUrl, `https://drive.google.com/drive/folders/${folderId}`);

  // Standalone Google Drive mode when no GitHub repo is configured
  const baseNoGitHub = normalizeBlueprint(
    {
      ...DEFAULT_THEME_BLUEPRINT,
      slug: 'studio-nord',
      version: '1.0.0',
      themeUpdater: {
        enabled: false,
        sourceMode: 'github',
        githubRepoUrl: '',
        githubBranch: 'main',
        googleDriveFolderUrl: '',
        manifestUrl: '',
        primarySource: 'github',
      },
    },
    DEFAULT_THEME_BLUEPRINT,
  );
  const driveOnly = buildBlueprintWithDriveUpdater(baseNoGitHub, folderId, '1.0.1');
  assert.equal(driveOnly.version, '1.0.1');
  assert.equal(driveOnly.themeUpdater?.enabled, true);
  assert.equal(driveOnly.themeUpdater?.sourceMode, 'google-drive');
  assert.equal(driveOnly.themeUpdater?.primarySource, 'google-drive');
  assert.equal(driveOnly.themeUpdater?.googleDriveFolderUrl, expectedUrl);

  // Upgrades to dual github-and-drive mode while preserving existing GitHub repo & primary source
  const baseWithGitHub = normalizeBlueprint(
    {
      ...DEFAULT_THEME_BLUEPRINT,
      slug: 'studio-nord',
      version: '1.2.0',
      themeUpdater: {
        enabled: true,
        sourceMode: 'github',
        githubRepoUrl: 'https://github.com/studio-nord/theme',
        githubBranch: 'main',
        googleDriveFolderUrl: '',
        manifestUrl: '',
        primarySource: 'github',
      },
    },
    DEFAULT_THEME_BLUEPRINT,
  );
  const dualMode = buildBlueprintWithDriveUpdater(baseWithGitHub, folderId, '1.3.0');
  assert.equal(dualMode.version, '1.3.0');
  assert.equal(dualMode.themeUpdater?.enabled, true);
  assert.equal(dualMode.themeUpdater?.sourceMode, 'github-and-drive');
  assert.equal(dualMode.themeUpdater?.primarySource, 'github');
  assert.equal(dualMode.themeUpdater?.githubRepoUrl, 'https://github.com/studio-nord/theme');
  assert.equal(dualMode.themeUpdater?.googleDriveFolderUrl, expectedUrl);

  // Published manifest matches zipExporter.ts (${slug}-v${version}.zip)
  const zipFilename = `${dualMode.slug}-v${dualMode.version}.zip`;
  const manifest = JSON.parse(buildDriveReleaseManifestJson(dualMode, zipFilename, folderId));
  assert.equal(manifest.theme, 'studio-nord');
  assert.equal(manifest.version, '1.3.0');
  assert.equal(manifest.package, 'studio-nord-v1.3.0.zip');
  assert.equal(manifest.url, expectedUrl);

  // Sample manifest bundled inside exported ZIP also matches -v${version}.zip
  const sampleManifest = JSON.parse(buildSampleThemeUpdateManifestJson(dualMode));
  assert.equal(sampleManifest.package, 'studio-nord-v1.3.0.zip');

  // Invalid folder IDs are rejected cleanly
  assert.throws(() => getCanonicalDriveFolderUrl('bad id!'));
});

test('v1.10.1 Mega Menu hover stability adds invisible bridges, 260ms close delay, and mobile safeguards in preview and WP export', () => {
  const previewHtml = buildPreviewSrcDoc(DEFAULT_THEME_BLUEPRINT, {
    page: 'home',
    interactiveBridgeToken: 'abcdef1234567890abcdef12',
  });

  // Live Preview CSS bridges + .is-mega-hover state
  assert.ok(previewHtml.includes('.pf-nav-trigger-wrap::after'));
  assert.ok(previewHtml.includes('.pf-mega-panel::before'));
  assert.ok(previewHtml.includes('.pf-dropdown-panel::before'));
  assert.ok(previewHtml.includes('.pf-nav-item--has-mega.is-mega-hover .pf-mega-panel'));
  assert.ok(previewHtml.includes('.pf-nav-item--has-dropdown.is-mega-hover .pf-dropdown-panel'));
  // Live Preview JS hover-intent timer & guards
  assert.ok(previewHtml.includes('var MEGA_HOVER_CLOSE_DELAY_MS = 260;'));
  assert.ok(previewHtml.includes('function bindMegaHoverIntent()'));
  assert.ok(previewHtml.includes('function canUseMegaHover(item)'));
  assert.ok(previewHtml.includes("item.addEventListener('mouseenter'"));
  assert.ok(previewHtml.includes("item.addEventListener('mouseleave'"));
  // Disabled inside mobile overlay
  assert.match(
    previewHtml,
    /\.pf-nav-trigger-wrap::after,\s*\.pf-mega-panel::before,\s*\.pf-dropdown-panel::before\s*\{\s*display:\s*none;\s*\}/,
  );

  // WordPress exported theme CSS & JS parity
  const files = generateWordPressThemeFiles(DEFAULT_THEME_BLUEPRINT);
  const byPath = new Map(files.map((f) => [f.path, f.content]));
  const megaPhp = byPath.get('inc/mega-menu.php')!;
  const styleCss = byPath.get('style.css')!;
  const themeJs = byPath.get('assets/js/theme.js')!;

  assert.ok(styleCss.includes('.pf-nav-item__bar::after'));
  assert.ok(styleCss.includes('.pf-mega-panel::before'));
  assert.ok(styleCss.includes('.pf-nav-dropdown::before'));
  assert.ok(styleCss.includes('.pf-nav-item--has-mega.is-mega-hover > .pf-mega-panel'));
  assert.ok(styleCss.includes('.pf-nav-item--has-dropdown.is-mega-hover > .pf-nav-dropdown'));
  assert.ok(megaPhp.includes('.pf-nav-item--has-mega.is-mega-hover > .pf-nav-item__bar::after'));
  assert.match(
    megaPhp,
    /\.pf-nav-item__bar::after,\s*\.pf-mega-panel::before,\s*\.pf-nav-dropdown::before\s*\{\s*display:\s*none;\s*\}/,
  );
  assert.ok(themeJs.includes('var MEGA_HOVER_CLOSE_DELAY_MS = 260;'));
  assert.ok(themeJs.includes('var megaHoverTimers = new Map();'));
  assert.ok(themeJs.includes("item.addEventListener('mouseenter'"));
  assert.ok(themeJs.includes("item.addEventListener('mouseleave'"));
  assert.ok(themeJs.includes("document.body.classList.contains('pf-mega-trigger-hover-click')"));
});

test('v1.10.4 inc/mega-menu.php Walker properly escapes PHP double-quoted strings, tabs, and newlines', () => {
  const files = generateWordPressThemeFiles(DEFAULT_THEME_BLUEPRINT);
  const megaPhp = files.find((f) => f.path === 'inc/mega-menu.php')!.content;

  assert.ok(
    megaPhp.includes(
      `$output .= "\\n{$indent}<div class=\\"pf-mega-panel pf-mega-panel--" . esc_attr( $width ) . "\\" data-mega-cols=\\"" . esc_attr( $cols ) . "\\">\\n";`,
    ),
    'start_lvl must emit escaped double quotes and literal \\n escapes',
  );
  assert.ok(megaPhp.includes('$indent = str_repeat( "\\t", $depth );'));
  assert.ok(megaPhp.includes('$output .= "</li>\\n";'));
  assert.equal(megaPhp.includes('<div class="pf-mega-panel pf-mega-panel--" . esc_attr'), false);
  assert.equal(megaPhp.includes('str_repeat( "\t"'), false);

  // Guard all generated PHP files against broken unescaped double-quote template interpolations
  for (const file of files) {
    if (!file.path.endsWith('.php')) continue;
    const lines = file.content.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      assert.equal(
        /(?:echo|return|\.=|\s=)\s*"[^"]*="[a-zA-Z0-9_{]/.test(line),
        false,
        `Potential unescaped PHP double quote in ${file.path}:${i + 1}: ${line.trim()}`,
      );
      assert.equal(
        /\$[a-z_]+\s*\.=\s*"$/.test(line),
        false,
        `Potential raw newline inside PHP double-quoted string in ${file.path}:${i + 1}: ${line.trim()}`,
      );
      assert.notEqual(
        line.trim(),
        '";',
        `Orphan closing double quote in ${file.path}:${i + 1}`,
      );
    }
  }
});

test('v1.10.5 fixes header wrapping/overflow, sticky override, hero collapse, dark-mode styles.php parity, hero fallback scrim, and footer tag balance across all archetypes', () => {
  for (const archetype of WIZARD_SITE_ARCHETYPES) {
    const bp = applyWizardSiteArchetype(DEFAULT_THEME_BLUEPRINT, archetype.id);
    const files = generateWordPressThemeFiles(bp);
    const byPath = new Map(files.map((f) => [f.path, f.content]));

    const styleCss = byPath.get('style.css')!;
    const stylesPhp = byPath.get('inc/components/styles.php')!;
    const footerPhp = byPath.get('footer.php')!;
    const frontPagePhp = byPath.get('front-page.php')!;
    const heroSlidePhp = byPath.get('template-parts/hero-slidestudio.php')!;
    const megaPhp = byPath.get('inc/mega-menu.php')!;

    // 1. Header uses auto/1fr/auto grid, nowrap zones & buttons, and min-height instead of rigid height
    assert.ok(styleCss.includes('grid-template-columns: auto minmax(0, 1fr) auto;'));
    assert.match(styleCss, /\.site-header__inner\s*\{[^}]*height:\s*auto;[^}]*min-height:\s*var\(--wp-header-height\);/s);
    assert.match(styleCss, /\.site-header__zone\s*\{[^}]*flex-wrap:\s*nowrap;/s);
    assert.match(styleCss, /\.site-header__icon-btn\s*\{[^}]*white-space:\s*nowrap;/s);
    assert.match(megaPhp, /\.site-header__inner--zones3\s*\{[^}]*height:\s*auto;/s);

    // 2. Mega Menu CSS no longer clobbers sticky header position
    assert.equal(
      styleCss.includes('/* === Native WordPress Multi-Column Mega Menu === */\n.site-header {\n  position: relative;\n}'),
      false,
      `${archetype.id}: Mega Menu CSS must not reset .site-header to position: relative`,
    );

    // 3. Hero split grid collapses cleanly at 1024px for Customizer & narrow desktop widths
    assert.match(
      styleCss,
      /@media\s*\(max-width:\s*1024px\)\s*\{\s*\.pf-hero-grid\s*\{\s*grid-template-columns:\s*1fr;\s*\}\s*\}/,
    );

    // 4. inc/components/styles.php maintains full --wp-* dark-mode parity and prefers-color-scheme: dark
    assert.ok(stylesPhp.includes(":root[data-theme=\"dark\"]"), `${archetype.id}: styles.php dark selector`);
    assert.ok(stylesPhp.includes('@media (prefers-color-scheme: dark)'), `${archetype.id}: styles.php OS dark media query`);
    assert.ok(stylesPhp.includes("'--wp-ink'"), `${archetype.id}: styles.php dark --wp-ink override`);
    assert.ok(stylesPhp.includes("'--wp-bg'"), `${archetype.id}: styles.php dark --wp-bg override`);
    assert.ok(stylesPhp.includes("'--wp-border'"), `${archetype.id}: styles.php dark --wp-border override`);

    // 5. Fallback hero gradients never use var(--wp-ink) (which flips bright white in dark mode)
    assert.equal(
      heroSlidePhp.includes('linear-gradient(135deg, var(--wp-primary), var(--wp-ink))'),
      false,
      `${archetype.id}: hero-slidestudio.php must not gradient to --wp-ink`,
    );
    assert.equal(
      frontPagePhp.includes('linear-gradient(135deg, var(--wp-primary), var(--wp-ink))'),
      false,
      `${archetype.id}: front-page.php must not gradient to --wp-ink`,
    );
    assert.ok(heroSlidePhp.includes('#0f172a 100%'));
    assert.ok(frontPagePhp.includes('#0f172a 100%'));

    // 6. footer.php has balanced <div> tags and closes bottom-row conditional BEFORE </footer>
    const divOpens = (footerPhp.match(/<div\b/g) || []).length;
    const divCloses = (footerPhp.match(/<\/div>/g) || []).length;
    assert.equal(divOpens, divCloses, `${archetype.id}: footer.php div balance ${divOpens}/${divCloses}`);
    assert.ok(
      footerPhp.indexOf('<?php endif; ?>\n</footer>') !== -1,
      `${archetype.id}: footer.php bottom-row endif must appear before </footer>`,
    );
  }

  // Dark mode strategy variants in inc/components/styles.php
  const defaultDarkBp = {
    ...DEFAULT_THEME_BLUEPRINT,
    darkMode: { ...DEFAULT_THEME_BLUEPRINT.darkMode, strategy: 'default-dark' as const },
  };
  const ddStyles = generateWordPressThemeFiles(defaultDarkBp).find(
    (f) => f.path === 'inc/components/styles.php',
  )!.content;
  assert.ok(ddStyles.includes(':root:not([data-theme="light"]), :root[data-theme="dark"]'));

  const lightOnlyBp = {
    ...DEFAULT_THEME_BLUEPRINT,
    darkMode: { ...DEFAULT_THEME_BLUEPRINT.darkMode, strategy: 'off' as const },
  };
  const loStyles = generateWordPressThemeFiles(lightOnlyBp).find(
    (f) => f.path === 'inc/components/styles.php',
  )!.content;
  assert.equal(loStyles.includes('prefers-color-scheme: dark'), false);
  assert.equal(loStyles.includes('[data-theme="dark"]'), false);
});
