import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  ImagePlus,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import type {
  AllowedReferenceImageMime,
  BrandLogoState,
  BundledPluginZipAsset,
  DarkModeStrategy,
  HeaderBehavior,
  HeaderLayout,
  LayoutStyle,
  LogoDisplayMode,
  PreviewColorMode,
  PreviewPage,
  StudioDefaultStack,
  WizardSiteType,
  WordPressThemeBlueprint,
} from '../types/theme';
import { TypographyPairingPicker } from './TypographyPairingPicker';
import { ChromeWidgetBuilder } from './ChromeWidgetBuilder';
import { HeaderHeightScrollControls } from './HeaderHeightScrollControls';
import { KadenceArchitectureControls } from './KadenceArchitectureControls';
import { PluginInstallerControls } from './PluginInstallerControls';
import { ThemeUpdaterControls } from './ThemeUpdaterControls';
import { DefaultStackBar } from './DefaultStackBar';
import { updateChromeWithWidgetSync } from '../utils/chromeWidgets';
import {
  applyWizardPalette,
  applyWizardSiteArchetype,
  detectMatchingPaletteId,
  getWizardArchetype,
  syncNavItemsForModules,
  WIZARD_PALETTES,
  WIZARD_SITE_ARCHETYPES,
} from '../utils/wizardPresets';
import { auditPaletteContrast, autoFixPaletteContrast } from '../utils/contrast';
import {
  deriveBrandMonogram,
  resolveBrandLogoConfig,
  resolveRecentPostsConfig,
  sanitizeSlug,
} from '../utils/sanitizers';
import { isAllowedReferenceImageMime, MAX_BRAND_LOGO_BYTES } from '../utils/imageValidation';

interface ThemeWizardPanelProps {
  blueprint: WordPressThemeBlueprint;
  siteType: WizardSiteType;
  currentStep: number;
  onSiteTypeChange: (next: WizardSiteType) => void;
  onStepChange: (step: number) => void;
  onUpdateBlueprint: (updater: (prev: WordPressThemeBlueprint) => WordPressThemeBlueprint) => void;
  onPreviewPageChange: (page: PreviewPage) => void;
  onPreviewColorModeChange: (mode: PreviewColorMode) => void;
  brandLogo: BrandLogoState | null;
  onBrandLogoChange: (next: BrandLogoState | null) => void;
  onLogoError: (message: string) => void;
  onExportZip: () => void;
  isExporting: boolean;
  onSaveTheme: () => void;
  onOpenCssTokens: () => void;
  onSwitchToAdvancedAi: () => void;
  totalFilesCount: number;
  savedThemes: WordPressThemeBlueprint[];
  onSelectSavedTheme: (theme: WordPressThemeBlueprint) => void;
  onDeleteSavedTheme: (id: string) => void;
  isSignedIn: boolean;
  bundledPluginAssets: Record<string, BundledPluginZipAsset>;
  onAttachPluginZip: (pluginId: string, asset: BundledPluginZipAsset) => void;
  onRemovePluginZip: (pluginId: string) => void;
  savedDefaultStack: StudioDefaultStack | null;
  isCloudStackSynced: boolean;
  onSaveDefaultStack: () => Promise<void> | void;
  onApplyDefaultStack: () => void;
  onClearDefaultStack: () => Promise<void> | void;
  onOpenSaveToDrive?: () => void;
  onOpenThemesLibrary?: () => void;
}

const WIZARD_STEPS = [
  { id: 'site-type', shortLabel: 'Site Type', title: 'What kind of WordPress site are you building?' },
  { id: 'brand', shortLabel: 'Brand & Copy', title: 'Set your brand identity and hero message' },
  { id: 'style', shortLabel: 'Colors & Type', title: 'Choose your palette, dark mode, and fonts' },
  { id: 'layout', shortLabel: 'Layout & Chrome', title: 'Shape your page layout, header, and footer' },
  { id: 'modules', shortLabel: 'Modules & Plugins', title: 'Enable the features your site needs' },
  { id: 'review', shortLabel: 'Review & Export', title: 'Review accessibility and export your theme' },
] as const;

const LAYOUT_OPTIONS: Array<{ value: LayoutStyle; label: string; desc: string }> = [
  {
    value: 'full-width-hero-slider',
    label: 'Full-Width Hero Slider (Default)',
    desc: 'Edge-to-edge SlideStudio Pro homepage placeholder stage',
  },
  { value: 'asymmetric-split', label: 'Asymmetric Split', desc: 'Headline left, featured showcase right' },
  { value: 'editorial-grid', label: 'Editorial Grid', desc: 'Centered intro over wide visual showcase' },
  { value: 'minimal-studio', label: 'Minimal Studio', desc: 'Generous negative space and quiet rules' },
  { value: 'magazine-hub', label: 'Magazine Hub', desc: 'Masthead header and dense story archive' },
];

const RADIUS_PRESETS = [
  { label: 'Sharp', detail: '2px', value: 2 },
  { label: 'Balanced', detail: '8px', value: 8 },
  { label: 'Soft', detail: '16px', value: 16 },
] as const;

const CONTAINER_PRESETS = [
  { label: 'Compact', detail: '1080px', value: 1080 },
  { label: 'Standard', detail: '1200px', value: 1200 },
  { label: 'Wide', detail: '1320px', value: 1320 },
] as const;

export function ThemeWizardPanel({
  blueprint,
  siteType,
  currentStep,
  onSiteTypeChange,
  onStepChange,
  onUpdateBlueprint,
  onPreviewPageChange,
  onPreviewColorModeChange,
  brandLogo,
  onBrandLogoChange,
  onLogoError,
  onExportZip,
  isExporting,
  onSaveTheme,
  onOpenCssTokens,
  onSwitchToAdvancedAi,
  totalFilesCount,
  savedThemes,
  onSelectSavedTheme,
  onDeleteSavedTheme,
  isSignedIn,
  bundledPluginAssets,
  onAttachPluginZip,
  onRemovePluginZip,
  savedDefaultStack,
  isCloudStackSynced,
  onSaveDefaultStack,
  onApplyDefaultStack,
  onClearDefaultStack,
  onOpenSaveToDrive,
  onOpenThemesLibrary,
}: ThemeWizardPanelProps) {
  const [hasCustomCopy, setHasCustomCopy] = useState(false);
  const [preserveCopyOnSwitch, setPreserveCopyOnSwitch] = useState(false);
  const [stepValidationError, setStepValidationError] = useState<string | null>(null);
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const bodyScrollRef = useRef<HTMLDivElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const safeStep = Math.max(0, Math.min(WIZARD_STEPS.length - 1, currentStep));
  const stepMeta = WIZARD_STEPS[safeStep];
  const activeArchetype = getWizardArchetype(siteType);
  const matchingPaletteId = useMemo(
    () => detectMatchingPaletteId(blueprint.colors),
    [blueprint.colors],
  );

  const lightAudit = useMemo(() => auditPaletteContrast(blueprint.colors), [blueprint.colors]);
  const darkAudit = useMemo(
    () =>
      blueprint.darkMode.strategy === 'off'
        ? []
        : auditPaletteContrast(blueprint.darkMode.colors),
    [blueprint.darkMode.colors, blueprint.darkMode.strategy],
  );
  const failingContrastCount = useMemo(
    () =>
      lightAudit.filter((c) => c.status !== 'pass').length +
      darkAudit.filter((c) => c.status !== 'pass').length,
    [lightAudit, darkAudit],
  );

  const scrollWizardToTop = () => {
    if (bodyScrollRef.current) {
      bodyScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const goToStep = (nextStep: number) => {
    const clamped = Math.max(0, Math.min(WIZARD_STEPS.length - 1, nextStep));
    if (safeStep === 1 && clamped > 1 && blueprint.themeName.trim().length < 2) {
      setStepValidationError('Please enter a Theme Name (at least 2 characters) before continuing.');
      return;
    }
    setStepValidationError(null);
    onStepChange(clamped);
    scrollWizardToTop();
    if (clamped === 1 || clamped === 2 || clamped === 3) {
      onPreviewPageChange('home');
    }
  };

  const handleSelectArchetype = (nextType: WizardSiteType) => {
    onSiteTypeChange(nextType);
    const keepCopy = hasCustomCopy && preserveCopyOnSwitch;
    onUpdateBlueprint((prev) =>
      applyWizardSiteArchetype(prev, nextType, { preserveCustomCopy: keepCopy }),
    );
    const arch = getWizardArchetype(nextType);
    onPreviewPageChange(arch.defaultPreviewPage);
    setStepValidationError(null);
  };

  const handleSelectPalette = (paletteId: string) => {
    onUpdateBlueprint((prev) => applyWizardPalette(prev, paletteId));
  };

  const handleSelectDarkStrategy = (strategy: DarkModeStrategy) => {
    onUpdateBlueprint((prev) => ({
      ...prev,
      darkMode: {
        ...prev.darkMode,
        strategy,
      },
    }));
    if (strategy === 'default-dark') {
      onPreviewColorModeChange('dark');
    } else if (strategy === 'off') {
      onPreviewColorModeChange('light');
    }
  };

  const handleBrandLogoInput = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!isAllowedReferenceImageMime(file.type)) {
      onLogoError('Brand logo must be a PNG, JPG, or WebP image.');
      return;
    }
    if (file.size > MAX_BRAND_LOGO_BYTES) {
      onLogoError('Brand logo must be 2 MB or smaller.');
      return;
    }

    const mimeType = file.type as AllowedReferenceImageMime;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = dataUrl.indexOf(',');
      if (!dataUrl || commaIdx === -1) {
        onLogoError('Could not read the selected logo file.');
        return;
      }
      const base64Data = dataUrl.slice(commaIdx + 1);
      const img = new Image();
      img.onload = () => {
        onBrandLogoChange({
          dataUrl,
          base64Data,
          mimeType,
          fileName: file.name.slice(0, 80),
          sizeBytes: file.size,
          width: img.naturalWidth || 240,
          height: img.naturalHeight || 80,
          maxHeightPx: brandLogo?.maxHeightPx ?? 40,
        });
      };
      img.onerror = () => {
        onLogoError('The selected logo file could not be decoded as a valid image.');
      };
      img.src = dataUrl;
    };
    reader.onerror = () => onLogoError('Failed to read the selected logo file.');
    reader.readAsDataURL(file);
  };

  const handleToggleWooCommerce = (enabled: boolean) => {
    onUpdateBlueprint((prev) => ({
      ...prev,
      navItems: syncNavItemsForModules(prev.navItems, enabled, prev.ecosystem.learnDash.enabled),
      chrome: {
        ...prev.chrome,
        showHeaderCart: enabled,
      },
      ecosystem: {
        ...prev.ecosystem,
        woocommerce: {
          ...prev.ecosystem.woocommerce,
          enabled,
        },
      },
    }));
    onPreviewPageChange(enabled ? 'shop' : 'home');
  };

  const handleToggleLearnDash = (enabled: boolean) => {
    onUpdateBlueprint((prev) => ({
      ...prev,
      navItems: syncNavItemsForModules(prev.navItems, prev.ecosystem.woocommerce.enabled, enabled),
      ecosystem: {
        ...prev.ecosystem,
        learnDash: {
          ...prev.ecosystem.learnDash,
          enabled,
        },
      },
    }));
    onPreviewPageChange(enabled ? 'course' : 'home');
  };

  const handleAutoFixAllContrast = () => {
    onUpdateBlueprint((prev) => ({
      ...prev,
      colors: autoFixPaletteContrast(prev.colors),
      darkMode:
        prev.darkMode.strategy === 'off'
          ? prev.darkMode
          : {
              ...prev.darkMode,
              colors: autoFixPaletteContrast(prev.darkMode.colors),
            },
    }));
  };

  const handleStartOver = () => {
    setHasCustomCopy(false);
    setPreserveCopyOnSwitch(false);
    setStepValidationError(null);
    onUpdateBlueprint((prev) => applyWizardSiteArchetype(prev, siteType, { preserveCustomCopy: false }));
    onStepChange(0);
    onPreviewPageChange('home');
    scrollWizardToTop();
  };

  const recentPostsCfg = resolveRecentPostsConfig(blueprint.recentPostsConfig);
  const logoCfg = resolveBrandLogoConfig(blueprint.chrome);
  const brandMonogram = deriveBrandMonogram(blueprint.themeName);

  const enabledPluginLabels = useMemo(() => {
    const items: string[] = [];
    if (blueprint.plugins.slideStudioPro.enabled) items.push('SlideStudio Pro');
    if (recentPostsCfg.enabled) items.push('Recent Posts Grid');
    if (blueprint.plugins.formaForge.enabled) items.push('FormaForge');
    if (blueprint.ecosystem.woocommerce.enabled) items.push('WooCommerce');
    if (blueprint.ecosystem.learnDash.enabled) items.push('LearnDash 3.0');
    return items;
  }, [blueprint.plugins, blueprint.ecosystem, recentPostsCfg.enabled]);

  const progressPct = Math.round(((safeStep + 1) / WIZARD_STEPS.length) * 100);

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Compact Progress Header */}
      <div className="px-5 pt-4 pb-3.5 border-b border-slate-200 bg-white">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="font-mono text-xs font-medium text-slate-500 tabular-nums">
            Step {safeStep + 1} / {WIZARD_STEPS.length} · {stepMeta.shortLabel}
          </span>
          <span className="font-mono text-xs text-slate-400 tabular-nums">{progressPct}%</span>
        </div>

        <div
          className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden mb-3"
          role="progressbar"
          aria-valuenow={safeStep + 1}
          aria-valuemin={1}
          aria-valuemax={WIZARD_STEPS.length}
          aria-label="Theme wizard progress"
        >
          <div
            className="h-full bg-blue-600 transition-transform duration-200 origin-left"
            style={{ transform: `scaleX(${(safeStep + 1) / WIZARD_STEPS.length})` }}
          />
        </div>

        {/* Clickable Step Index Dots */}
        <nav aria-label="Wizard steps" className="grid grid-cols-6 gap-1">
          {WIZARD_STEPS.map((step, idx) => {
            const isActive = idx === safeStep;
            const isCompleted = idx < safeStep;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => goToStep(idx)}
                aria-current={isActive ? 'step' : undefined}
                title={`${idx + 1}. ${step.shortLabel}`}
                className={`min-h-[32px] px-1 rounded-md text-[11px] font-medium font-mono tabular-nums transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                  isActive
                    ? 'bg-blue-600 text-white'
                    : isCompleted
                      ? 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                      : 'bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-700'
                }`}
              >
                {isCompleted ? (
                  <Check className="w-3 h-3 text-emerald-600 shrink-0" aria-hidden="true" />
                ) : (
                  <span>{idx + 1}</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Scrollable Step Question Body */}
      <div ref={bodyScrollRef} className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 leading-snug">
            {stepMeta.title}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {safeStep === 0 &&
              'Choose your primary WordPress site type. We tailor layout, starter content, and follow-up questions to match—no AI required.'}
            {safeStep === 1 &&
              'Every change updates the live WordPress preview on the right in real time.'}
            {safeStep === 2 &&
              'Every curated palette passes WCAG AA readability and automatically derives an accessible dark theme.'}
            {safeStep === 3 &&
              'Configure navigation chrome, sticky behavior, announcements, and footer structure.'}
            {safeStep === 4 &&
              'Toggle only the plugins and builders you use. Relevant follow-up options appear automatically.'}
            {safeStep === 5 &&
              'Verify contrast health, save your theme, or download the complete WordPress 6.7+ ZIP package.'}
          </p>
        </div>

        {stepValidationError && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{stepValidationError}</span>
          </div>
        )}

        {/* STEP 1: SITE TYPE */}
        {safeStep === 0 && (
          <div className="space-y-3">
            {hasCustomCopy && (
              <label className="flex items-center gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={preserveCopyOnSwitch}
                  onChange={(e) => setPreserveCopyOnSwitch(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Keep my custom brand name &amp; hero copy when switching site type</span>
              </label>
            )}

            <div role="radiogroup" aria-label="WordPress site type" className="space-y-2.5">
              {WIZARD_SITE_ARCHETYPES.map((arch) => {
                const selected = siteType === arch.id;
                const moduleSummary = [
                  arch.recommendedModules.woocommerce ? 'WooCommerce' : null,
                  arch.recommendedModules.learnDash ? 'LearnDash' : null,
                  arch.recommendedModules.slideStudioPro ? 'Hero Slider' : null,
                  arch.recommendedModules.recentPosts ? 'Recent Posts' : null,
                  arch.recommendedModules.formaForge ? 'Forms' : null,
                ]
                  .filter(Boolean)
                  .slice(0, 4)
                  .join(' · ');

                return (
                  <button
                    key={arch.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => handleSelectArchetype(arch.id)}
                    className={`w-full text-left p-3.5 rounded-lg border transition-colors cursor-pointer min-h-[44px] ${
                      selected
                        ? 'border-blue-600 bg-blue-50/70'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900">{arch.label}</div>
                        <p className="text-xs text-slate-600 mt-0.5">{arch.shortDesc}</p>
                        <p className="text-[11px] text-slate-500 mt-1.5">{moduleSummary}</p>
                      </div>
                      <span
                        aria-hidden="true"
                        className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center shrink-0 ${
                          selected ? 'border-blue-600 bg-blue-600' : 'border-slate-300 bg-white'
                        }`}
                      >
                        {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 2: BRAND IDENTITY & HERO COPY */}
        {safeStep === 1 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="wizard-theme-name" className="text-xs font-semibold text-slate-700">
                  Theme / Brand Name
                </label>
                <span className="font-mono text-[11px] text-slate-400 truncate max-w-[160px]">
                  /{blueprint.slug}
                </span>
              </div>
              <input
                id="wizard-theme-name"
                type="text"
                value={blueprint.themeName}
                onChange={(e) => {
                  const nextName = e.target.value;
                  setHasCustomCopy(true);
                  setStepValidationError(null);
                  onUpdateBlueprint((prev) => ({
                    ...prev,
                    themeName: nextName,
                    slug: sanitizeSlug(nextName, prev.slug),
                  }));
                }}
                placeholder="e.g. Northline Studio"
                className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="wizard-author" className="text-xs font-semibold text-slate-700">
                  Author
                </label>
                <input
                  id="wizard-author"
                  type="text"
                  value={blueprint.author}
                  onChange={(e) => {
                    const nextAuthor = e.target.value;
                    onUpdateBlueprint((prev) => ({ ...prev, author: nextAuthor }));
                  }}
                  className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="wizard-eyebrow" className="text-xs font-semibold text-slate-700">
                  Hero Kicker
                </label>
                <input
                  id="wizard-eyebrow"
                  type="text"
                  value={blueprint.hero.eyebrow}
                  onChange={(e) => {
                    const nextEyebrow = e.target.value;
                    setHasCustomCopy(true);
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      hero: { ...prev.hero, eyebrow: nextEyebrow },
                    }));
                  }}
                  className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            {/* Brand Logo, Monogram Placeholder & Text Fallback */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">
                  Header Logo &amp; Branding
                </span>
                {brandLogo && (
                  <button
                    type="button"
                    onClick={() => onBrandLogoChange(null)}
                    className="text-xs text-slate-500 hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Remove Logo</span>
                  </button>
                )}
              </div>

              {/* Logo / Monogram vs Text-Only Mode Toggle */}
              <div
                role="radiogroup"
                aria-label="Header logo display mode"
                className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100"
              >
                {(
                  [
                    { value: 'logo-or-placeholder', label: 'Logo / Monogram' },
                    { value: 'text-only', label: 'Text Only' },
                  ] as Array<{ value: LogoDisplayMode; label: string }>
                ).map((opt) => {
                  const active = logoCfg.logoDisplayMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() =>
                        onUpdateBlueprint((prev) => ({
                          ...prev,
                          chrome: {
                            ...prev.chrome,
                            logoDisplayMode: opt.value,
                          },
                        }))
                      }
                      className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleBrandLogoInput}
                className="sr-only"
                aria-label="Upload brand logo"
              />

              {logoCfg.logoDisplayMode === 'text-only' ? (
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1">
                  <div className="text-xs font-semibold text-slate-900 truncate">
                    {blueprint.themeName || 'Site Title'}
                  </div>
                  {logoCfg.showSiteTagline && (
                    <div className="text-[11px] text-slate-500 truncate">
                      {blueprint.footerTagline || blueprint.description}
                    </div>
                  )}
                  <p className="text-[11px] text-slate-500 pt-1">
                    Logo disabled — displaying styled site title text
                    {logoCfg.showSiteTagline ? ' with tagline' : ''} in both preview and WordPress.
                  </p>
                </div>
              ) : brandLogo ? (
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 space-y-2.5">
                  <div className="flex items-center gap-3">
                    <img
                      src={brandLogo.dataUrl}
                      alt="Uploaded brand logo preview"
                      className="h-9 max-w-[110px] object-contain rounded bg-white p-1 border border-slate-200"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-slate-800 truncate">
                        {brandLogo.fileName}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {brandLogo.width}×{brandLogo.height}px
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor="wizard-logo-height"
                      className="text-[11px] font-medium text-slate-600"
                    >
                      Header logo height
                    </label>
                    <span className="font-mono text-[11px] text-slate-700 tabular-nums">
                      {brandLogo.maxHeightPx}px
                    </span>
                  </div>
                  <input
                    id="wizard-logo-height"
                    type="range"
                    min={24}
                    max={72}
                    step={2}
                    value={brandLogo.maxHeightPx}
                    onChange={(e) =>
                      onBrandLogoChange({
                        ...brandLogo,
                        maxHeightPx: Number(e.target.value),
                      })
                    }
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 bg-slate-50/70">
                    <span
                      aria-hidden="true"
                      className="w-8 h-8 rounded-md text-white font-display font-bold text-xs inline-flex items-center justify-center shrink-0"
                      style={{ backgroundColor: blueprint.colors.primary }}
                    >
                      {brandMonogram}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {blueprint.themeName || 'Site Title'}
                      </div>
                      <p className="text-[11px] text-slate-500 leading-snug">
                        Monogram placeholder active until a logo is uploaded.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-dashed border-slate-300 bg-white hover:bg-slate-50 text-xs text-slate-700 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                    <span className="font-medium">Upload Brand Logo</span>
                    <span className="text-slate-400">· PNG/JPG/WebP ≤ 2 MB</span>
                  </button>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-0.5">
                <input
                  type="checkbox"
                  checked={logoCfg.showSiteTagline}
                  onChange={(e) =>
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      chrome: {
                        ...prev.chrome,
                        showSiteTagline: e.target.checked,
                      },
                    }))
                  }
                  className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Show site tagline under site title</span>
              </label>
            </div>

            <div className="space-y-1.5 pt-1 border-t border-slate-100">
              <label htmlFor="wizard-headline" className="text-xs font-semibold text-slate-700">
                Hero Headline
              </label>
              <textarea
                id="wizard-headline"
                rows={2}
                value={blueprint.hero.headline}
                onChange={(e) => {
                  const nextHeadline = e.target.value;
                  setHasCustomCopy(true);
                  onUpdateBlueprint((prev) => ({
                    ...prev,
                    hero: { ...prev.hero, headline: nextHeadline },
                  }));
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="wizard-subheadline" className="text-xs font-semibold text-slate-700">
                Hero Description
              </label>
              <textarea
                id="wizard-subheadline"
                rows={3}
                value={blueprint.hero.subheadline}
                onChange={(e) => {
                  const nextSub = e.target.value;
                  setHasCustomCopy(true);
                  onUpdateBlueprint((prev) => ({
                    ...prev,
                    hero: { ...prev.hero, subheadline: nextSub },
                  }));
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="wizard-primary-cta" className="text-xs font-semibold text-slate-700">
                  Primary Button
                </label>
                <input
                  id="wizard-primary-cta"
                  type="text"
                  value={blueprint.hero.primaryCta}
                  onChange={(e) => {
                    const nextCta = e.target.value;
                    setHasCustomCopy(true);
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      hero: { ...prev.hero, primaryCta: nextCta },
                    }));
                  }}
                  className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="wizard-secondary-cta"
                  className="text-xs font-semibold text-slate-700"
                >
                  Secondary Button
                </label>
                <input
                  id="wizard-secondary-cta"
                  type="text"
                  value={blueprint.hero.secondaryCta}
                  onChange={(e) => {
                    const nextCta = e.target.value;
                    setHasCustomCopy(true);
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      hero: { ...prev.hero, secondaryCta: nextCta },
                    }));
                  }}
                  className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: VISUAL STYLE, PALETTE & TYPOGRAPHY */}
        {safeStep === 2 && (
          <div className="space-y-5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">Curated Color Palette</span>
                <button
                  type="button"
                  onClick={onOpenCssTokens}
                  className="text-xs font-medium text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Custom hex</span>
                </button>
              </div>

              {matchingPaletteId === 'custom' && (
                <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                  Custom color tokens active. Pick a preset below to replace them, or edit individual
                  colors in CSS &amp; Tokens.
                </p>
              )}

              <div role="radiogroup" aria-label="Curated color palettes" className="space-y-2">
                {WIZARD_PALETTES.map((palette) => {
                  const selected = matchingPaletteId === palette.id;
                  return (
                    <button
                      key={palette.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => handleSelectPalette(palette.id)}
                      className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer min-h-[44px] flex items-center justify-between gap-3 ${
                        selected
                          ? 'border-blue-600 bg-blue-50/70'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900">{palette.name}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{palette.mood}</div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
                        {[
                          palette.colors.background,
                          palette.colors.primary,
                          palette.colors.accent,
                          palette.colors.ink,
                        ].map((hex, i) => (
                          <span
                            key={`${palette.id}-${i}`}
                            className="w-5 h-5 rounded border border-slate-300/80"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-200">
              <label htmlFor="wizard-dark-mode" className="text-xs font-semibold text-slate-700">
                Dark Mode Support
              </label>
              <select
                id="wizard-dark-mode"
                value={blueprint.darkMode.strategy}
                onChange={(e) => handleSelectDarkStrategy(e.target.value as DarkModeStrategy)}
                className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
              >
                <option value="auto">Auto + Header Light/Dark Toggle</option>
                <option value="default-dark">Default Dark + Header Toggle</option>
                <option value="off">Off (Light Palette Only)</option>
              </select>
            </div>

            <div className="pt-3 border-t border-slate-200">
              <TypographyPairingPicker
                variant="compact"
                displayFont={blueprint.typography.displayFont}
                bodyFont={blueprint.typography.bodyFont}
                headingWeight={blueprint.typography.headingWeight}
                colors={
                  blueprint.darkMode.strategy === 'default-dark'
                    ? blueprint.darkMode.colors
                    : blueprint.colors
                }
                themeHeadline={blueprint.hero.headline}
                themeSubheadline={blueprint.hero.subheadline}
                onChangePairing={({ displayFont, bodyFont }) =>
                  onUpdateBlueprint((prev) => ({
                    ...prev,
                    typography: {
                      ...prev.typography,
                      displayFont,
                      bodyFont,
                    },
                  }))
                }
                onChangeHeadingWeight={(headingWeight) =>
                  onUpdateBlueprint((prev) => ({
                    ...prev,
                    typography: {
                      ...prev.typography,
                      headingWeight,
                    },
                  }))
                }
                onOpenStudio={onOpenCssTokens}
              />
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-700 block">Corner Style</span>
              <div className="grid grid-cols-3 gap-2">
                {RADIUS_PRESETS.map((preset) => {
                  const active = blueprint.typography.radiusPx === preset.value;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        onUpdateBlueprint((prev) => ({
                          ...prev,
                          typography: { ...prev.typography, radiusPx: preset.value },
                        }))
                      }
                      className={`min-h-[44px] px-2 py-2 rounded-lg border text-center transition-colors cursor-pointer ${
                        active
                          ? 'border-blue-600 bg-blue-50 text-blue-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-xs font-semibold">{preset.label}</div>
                      <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {preset.detail}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-700 block">Page Container Width</span>
              <div className="grid grid-cols-3 gap-2">
                {CONTAINER_PRESETS.map((preset) => {
                  const active = blueprint.typography.containerMaxPx === preset.value;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        onUpdateBlueprint((prev) => ({
                          ...prev,
                          typography: { ...prev.typography, containerMaxPx: preset.value },
                        }))
                      }
                      className={`min-h-[44px] px-2 py-2 rounded-lg border text-center transition-colors cursor-pointer ${
                        active
                          ? 'border-blue-600 bg-blue-50 text-blue-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-xs font-semibold">{preset.label}</div>
                      <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {preset.detail}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: LAYOUT, HEADER & FOOTER */}
        {safeStep === 3 && (
          <div className="space-y-5">
            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-700 block">Layout Architecture</span>
              <div role="radiogroup" aria-label="Layout architecture" className="grid grid-cols-1 gap-2">
                {LAYOUT_OPTIONS.map((opt) => {
                  const selected = blueprint.layoutStyle === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() =>
                        onUpdateBlueprint((prev) => ({ ...prev, layoutStyle: opt.value }))
                      }
                      className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer min-h-[44px] ${
                        selected
                          ? 'border-blue-600 bg-blue-50/70'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="text-sm font-semibold text-slate-900">{opt.label}</div>
                      <div className="text-xs text-slate-500">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200">
              <div className="space-y-1.5">
                <label htmlFor="wizard-header-layout" className="text-xs font-semibold text-slate-700">
                  Header Layout
                </label>
                <select
                  id="wizard-header-layout"
                  value={blueprint.chrome.headerLayout}
                  onChange={(e) =>
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      chrome: {
                        ...prev.chrome,
                        headerLayout: e.target.value as HeaderLayout,
                      },
                    }))
                  }
                  className="w-full min-h-[40px] px-2.5 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                >
                  <option value="left">Left Brand</option>
                  <option value="center">Centered Stack</option>
                  <option value="split">Split Nav + Center</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="wizard-header-behavior"
                  className="text-xs font-semibold text-slate-700"
                >
                  Header Behavior
                </label>
                <select
                  id="wizard-header-behavior"
                  value={blueprint.chrome.headerBehavior}
                  onChange={(e) =>
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      chrome: {
                        ...prev.chrome,
                        headerBehavior: e.target.value as HeaderBehavior,
                      },
                    }))
                  }
                  className="w-full min-h-[40px] px-2.5 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                >
                  <option value="sticky">Sticky Blur</option>
                  <option value="standard">Standard Top</option>
                  <option value="transparent">Transparent</option>
                </select>
              </div>
            </div>

            <HeaderHeightScrollControls
              chrome={blueprint.chrome}
              idPrefix="wizard"
              onChangeChrome={(updater) =>
                onUpdateBlueprint((prev) => ({
                  ...prev,
                  chrome: updater(prev.chrome),
                }))
              }
            />

            <div className="space-y-2.5 pt-1">
              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer min-h-[32px]">
                <input
                  type="checkbox"
                  checked={blueprint.chrome.showAnnouncementBar}
                  onChange={(e) =>
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      chrome: { ...prev.chrome, showAnnouncementBar: e.target.checked },
                    }))
                  }
                  className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="font-medium">Show top announcement bar</span>
              </label>

              {blueprint.chrome.showAnnouncementBar && (
                <div className="space-y-1 pl-6">
                  <label
                    htmlFor="wizard-announcement-text"
                    className="text-[11px] font-medium text-slate-600"
                  >
                    Announcement message
                  </label>
                  <input
                    id="wizard-announcement-text"
                    type="text"
                    value={blueprint.chrome.announcementText}
                    onChange={(e) =>
                      onUpdateBlueprint((prev) => ({
                        ...prev,
                        chrome: { ...prev.chrome, announcementText: e.target.value },
                      }))
                    }
                    className="w-full min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer min-h-[34px]">
                  <input
                    type="checkbox"
                    checked={blueprint.chrome.showHeaderSearch}
                    onChange={(e) =>
                      onUpdateBlueprint((prev) => ({
                        ...prev,
                        chrome: updateChromeWithWidgetSync(
                          prev.chrome,
                          { showHeaderSearch: e.target.checked },
                          prev.navItems,
                        ),
                      }))
                    }
                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Header Search</span>
                </label>

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer min-h-[34px]">
                  <input
                    type="checkbox"
                    checked={blueprint.chrome.showHeaderCart}
                    onChange={(e) =>
                      onUpdateBlueprint((prev) => ({
                        ...prev,
                        chrome: updateChromeWithWidgetSync(
                          prev.chrome,
                          { showHeaderCart: e.target.checked },
                          prev.navItems,
                        ),
                      }))
                    }
                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Woo Cart Link</span>
                </label>

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer min-h-[34px] col-span-2">
                  <input
                    type="checkbox"
                    checked={Boolean(blueprint.chrome.showHeaderDarkToggle)}
                    onChange={(e) =>
                      onUpdateBlueprint((prev) => ({
                        ...prev,
                        chrome: updateChromeWithWidgetSync(
                          prev.chrome,
                          { showHeaderDarkToggle: e.target.checked },
                          prev.navItems,
                        ),
                      }))
                    }
                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Header Dark Mode Button</span>
                </label>
              </div>
            </div>

            <div className="space-y-3 pt-3 border-t border-slate-200">
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 block">Footer Columns</span>
                <div className="grid grid-cols-3 gap-2">
                  {([2, 3, 4] as const).map((cols) => {
                    const active = blueprint.chrome.footerColumns === cols;
                    return (
                      <button
                        key={cols}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          onUpdateBlueprint((prev) => ({
                            ...prev,
                            chrome: updateChromeWithWidgetSync(
                              prev.chrome,
                              { footerColumns: cols },
                              prev.navItems,
                            ),
                          }))
                        }
                        className={`min-h-[38px] rounded-lg border text-xs font-semibold font-mono tabular-nums cursor-pointer transition-colors ${
                          active
                            ? 'border-blue-600 bg-blue-50 text-blue-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        {cols} Cols
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer min-h-[32px]">
                <input
                  type="checkbox"
                  checked={blueprint.chrome.showFooterNewsletter}
                  onChange={(e) =>
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      chrome: updateChromeWithWidgetSync(
                        prev.chrome,
                        { showFooterNewsletter: e.target.checked },
                        prev.navItems,
                      ),
                    }))
                  }
                  className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="font-medium">Show footer newsletter signup bar</span>
              </label>
            </div>

            {/* Interactive Navigation & Footer Widget Builder */}
            <div className="pt-3 border-t border-slate-200">
              <ChromeWidgetBuilder
                variant="compact"
                chrome={blueprint.chrome}
                navItems={blueprint.navItems}
                siteName={blueprint.themeName}
                darkModeEnabled={blueprint.darkMode.strategy !== 'off'}
                onChangeChrome={(updater) =>
                  onUpdateBlueprint((prev) => ({
                    ...prev,
                    chrome: updater(prev.chrome),
                  }))
                }
                onOpenFullBuilder={onOpenCssTokens}
              />
            </div>
          </div>
        )}

        {/* STEP 5: TAILORED MODULES & PLUGINS (SMART BRANCHING) */}
        {safeStep === 4 && (
          <div className="space-y-3">
            <p className="text-[11px] text-slate-500">
              Tailored for <span className="font-semibold text-slate-700">{activeArchetype.label}</span> ·
              Configure one-click installation for your plugins and enable any storefront or builder modules.
            </p>

            {/* Reusable My Default Stack Preset (Local + Cloud Sync) */}
            <DefaultStackBar
              savedStack={savedDefaultStack}
              isSignedIn={isSignedIn}
              isCloudSynced={isCloudStackSynced}
              onSaveCurrentStack={onSaveDefaultStack}
              onApplySavedStack={onApplyDefaultStack}
              onClearSavedStack={onClearDefaultStack}
            />

            {/* My Plugins One-Click WP Admin Installer */}
            <PluginInstallerControls
              blueprint={blueprint}
              onUpdateBlueprint={onUpdateBlueprint}
              bundledPluginAssets={bundledPluginAssets}
              onAttachPluginZip={onAttachPluginZip}
              onRemovePluginZip={onRemovePluginZip}
              idPrefix="wizard"
            />

            {/* Native WordPress Theme Auto-Updater (GitHub / Google Drive / JSON) */}
            <ThemeUpdaterControls
              blueprint={blueprint}
              onUpdateBlueprint={onUpdateBlueprint}
              idPrefix="wizard"
              onOpenSaveToDrive={onOpenSaveToDrive}
            />

            {/* WooCommerce Branch */}
            <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <label className="flex items-start gap-2.5 cursor-pointer flex-1">
                  <input
                    type="checkbox"
                    checked={blueprint.ecosystem.woocommerce.enabled}
                    onChange={(e) => handleToggleWooCommerce(e.target.checked)}
                    className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      WooCommerce Storefront
                      {activeArchetype.recommendedModules.woocommerce && (
                        <span className="text-[11px] font-normal text-blue-700 ml-1.5">
                          · Recommended
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      Product catalog grids, gallery zoom, and checkout styling.
                    </p>
                  </div>
                </label>
                {blueprint.ecosystem.woocommerce.enabled && (
                  <button
                    type="button"
                    onClick={() => onPreviewPageChange('shop')}
                    className="text-[11px] font-medium text-blue-600 hover:underline shrink-0 cursor-pointer"
                  >
                    View Shop
                  </button>
                )}
              </div>

              {blueprint.ecosystem.woocommerce.enabled && (
                <div className="pt-2.5 border-t border-slate-100 space-y-2.5 pl-6">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="wizard-woo-cols"
                      className="text-xs font-medium text-slate-700"
                    >
                      Products per row
                    </label>
                    <select
                      id="wizard-woo-cols"
                      value={blueprint.ecosystem.woocommerce.shopColumns}
                      onChange={(e) =>
                        onUpdateBlueprint((prev) => ({
                          ...prev,
                          ecosystem: {
                            ...prev.ecosystem,
                            woocommerce: {
                              ...prev.ecosystem.woocommerce,
                              shopColumns: Number(e.target.value) as 2 | 3 | 4,
                            },
                          },
                        }))
                      }
                      className="min-h-[34px] px-2.5 py-1 text-xs rounded-md border border-slate-300 bg-white text-slate-900"
                    >
                      <option value={2}>2 columns</option>
                      <option value={3}>3 columns</option>
                      <option value={4}>4 columns</option>
                    </select>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-600">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={blueprint.ecosystem.woocommerce.enableGalleryZoom}
                        onChange={(e) =>
                          onUpdateBlueprint((prev) => ({
                            ...prev,
                            ecosystem: {
                              ...prev.ecosystem,
                              woocommerce: {
                                ...prev.ecosystem.woocommerce,
                                enableGalleryZoom: e.target.checked,
                              },
                            },
                          }))
                        }
                        className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
                      />
                      <span>Zoom</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={blueprint.ecosystem.woocommerce.enableGalleryLightbox}
                        onChange={(e) =>
                          onUpdateBlueprint((prev) => ({
                            ...prev,
                            ecosystem: {
                              ...prev.ecosystem,
                              woocommerce: {
                                ...prev.ecosystem.woocommerce,
                                enableGalleryLightbox: e.target.checked,
                              },
                            },
                          }))
                        }
                        className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
                      />
                      <span>Lightbox</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={blueprint.ecosystem.woocommerce.enableGallerySlider}
                        onChange={(e) =>
                          onUpdateBlueprint((prev) => ({
                            ...prev,
                            ecosystem: {
                              ...prev.ecosystem,
                              woocommerce: {
                                ...prev.ecosystem.woocommerce,
                                enableGallerySlider: e.target.checked,
                              },
                            },
                          }))
                        }
                        className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
                      />
                      <span>Slider</span>
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* LearnDash Branch */}
            <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <label className="flex items-start gap-2.5 cursor-pointer flex-1">
                  <input
                    type="checkbox"
                    checked={blueprint.ecosystem.learnDash.enabled}
                    onChange={(e) => handleToggleLearnDash(e.target.checked)}
                    className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      LearnDash 3.0 Courses
                      {activeArchetype.recommendedModules.learnDash && (
                        <span className="text-[11px] font-normal text-blue-700 ml-1.5">
                          · Recommended
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      LD30 course grids, focus wrappers, and student progress bars.
                    </p>
                  </div>
                </label>
                {blueprint.ecosystem.learnDash.enabled && (
                  <button
                    type="button"
                    onClick={() => onPreviewPageChange('course')}
                    className="text-[11px] font-medium text-blue-600 hover:underline shrink-0 cursor-pointer"
                  >
                    View Courses
                  </button>
                )}
              </div>

              {blueprint.ecosystem.learnDash.enabled && (
                <div className="pt-2.5 border-t border-slate-100 space-y-2.5 pl-6">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="wizard-ld-cols"
                      className="text-xs font-medium text-slate-700"
                    >
                      Course grid columns
                    </label>
                    <select
                      id="wizard-ld-cols"
                      value={blueprint.ecosystem.learnDash.courseColumns}
                      onChange={(e) =>
                        onUpdateBlueprint((prev) => ({
                          ...prev,
                          ecosystem: {
                            ...prev.ecosystem,
                            learnDash: {
                              ...prev.ecosystem.learnDash,
                              courseColumns: Number(e.target.value) as 2 | 3,
                            },
                          },
                        }))
                      }
                      className="min-h-[34px] px-2.5 py-1 text-xs rounded-md border border-slate-300 bg-white text-slate-900"
                    >
                      <option value={2}>2 columns</option>
                      <option value={3}>3 columns</option>
                    </select>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={blueprint.ecosystem.learnDash.showProgressBars}
                      onChange={(e) =>
                        onUpdateBlueprint((prev) => ({
                          ...prev,
                          ecosystem: {
                            ...prev.ecosystem,
                            learnDash: {
                              ...prev.ecosystem.learnDash,
                              showProgressBars: e.target.checked,
                            },
                          },
                        }))
                      }
                      className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
                    />
                    <span>Show lesson progress bars on course cards</span>
                  </label>
                </div>
              )}
            </div>

            {/* SlideStudio Pro Branch */}
            <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={blueprint.plugins.slideStudioPro.enabled}
                  onChange={(e) => {
                    const enabled = e.target.checked;
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      plugins: {
                        ...prev.plugins,
                        slideStudioPro: { ...prev.plugins.slideStudioPro, enabled },
                      },
                    }));
                    if (enabled) onPreviewPageChange('home');
                  }}
                  className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    SlideStudio Pro Hero Slider
                  </div>
                  <p className="text-xs text-slate-500">
                    Responsive showcase carousel in the homepage hero.
                  </p>
                </div>
              </label>

              {blueprint.plugins.slideStudioPro.enabled && (
                <div className="pt-2.5 border-t border-slate-100 grid grid-cols-2 gap-2.5 pl-6">
                  <div>
                    <label
                      htmlFor="wizard-slide-ratio"
                      className="text-[11px] font-medium text-slate-600 block mb-1"
                    >
                      Aspect Ratio
                    </label>
                    <select
                      id="wizard-slide-ratio"
                      value={blueprint.plugins.slideStudioPro.aspectRatio}
                      onChange={(e) =>
                        onUpdateBlueprint((prev) => ({
                          ...prev,
                          plugins: {
                            ...prev.plugins,
                            slideStudioPro: {
                              ...prev.plugins.slideStudioPro,
                              aspectRatio: e.target.value as '16/9' | '21/9' | '4/3',
                            },
                          },
                        }))
                      }
                      className="w-full min-h-[34px] px-2 py-1 text-xs rounded-md border border-slate-300 bg-white text-slate-900"
                    >
                      <option value="16/9">16:9 Widescreen</option>
                      <option value="21/9">21:9 Cinema</option>
                      <option value="4/3">4:3 Editorial</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="wizard-slide-frame"
                      className="text-[11px] font-medium text-slate-600 block mb-1"
                    >
                      Frame Style
                    </label>
                    <select
                      id="wizard-slide-frame"
                      value={blueprint.plugins.slideStudioPro.heroHeightMode}
                      onChange={(e) =>
                        onUpdateBlueprint((prev) => ({
                          ...prev,
                          plugins: {
                            ...prev.plugins,
                            slideStudioPro: {
                              ...prev.plugins.slideStudioPro,
                              heroHeightMode: e.target.value as 'framed' | 'full-bleed',
                            },
                          },
                        }))
                      }
                      className="w-full min-h-[34px] px-2 py-1 text-xs rounded-md border border-slate-300 bg-white text-slate-900"
                    >
                      <option value="framed">Framed Card</option>
                      <option value="full-bleed">Full Bleed</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* Native WordPress Recent Posts Grid */}
            <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <label className="flex items-start gap-2.5 cursor-pointer flex-1">
                  <input
                    type="checkbox"
                    checked={recentPostsCfg.enabled}
                    onChange={(e) => {
                      const enabled = e.target.checked;
                      onUpdateBlueprint((prev) => ({
                        ...prev,
                        recentPostsConfig: {
                          ...resolveRecentPostsConfig(prev.recentPostsConfig),
                          enabled,
                        },
                      }));
                      if (enabled) onPreviewPageChange('home');
                    }}
                    className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      Homepage Recent Posts Grid
                    </div>
                    <p className="text-xs text-slate-500">
                      Native WordPress WP_Query post cards on the front page and blog archive.
                    </p>
                  </div>
                </label>
                {recentPostsCfg.enabled && (
                  <button
                    type="button"
                    onClick={() => onPreviewPageChange('blog')}
                    className="text-[11px] font-medium text-blue-600 hover:underline shrink-0 cursor-pointer"
                  >
                    View Blog
                  </button>
                )}
              </div>

              {recentPostsCfg.enabled && (
                <div className="pt-2.5 border-t border-slate-100 grid grid-cols-3 gap-2 pl-6">
                  <div>
                    <label
                      htmlFor="wizard-rp-cols"
                      className="text-[11px] font-medium text-slate-600 block mb-1"
                    >
                      Columns
                    </label>
                    <select
                      id="wizard-rp-cols"
                      value={recentPostsCfg.columns}
                      onChange={(e) =>
                        onUpdateBlueprint((prev) => ({
                          ...prev,
                          recentPostsConfig: {
                            ...resolveRecentPostsConfig(prev.recentPostsConfig),
                            columns: Number(e.target.value) as 2 | 3 | 4,
                          },
                        }))
                      }
                      className="w-full min-h-[34px] px-2 py-1 text-xs rounded-md border border-slate-300 bg-white text-slate-900"
                    >
                      <option value={2}>2 Cols</option>
                      <option value={3}>3 Cols</option>
                      <option value={4}>4 Cols</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="wizard-rp-density"
                      className="text-[11px] font-medium text-slate-600 block mb-1"
                    >
                      Spacing
                    </label>
                    <select
                      id="wizard-rp-density"
                      value={recentPostsCfg.cardDensity}
                      onChange={(e) =>
                        onUpdateBlueprint((prev) => ({
                          ...prev,
                          recentPostsConfig: {
                            ...resolveRecentPostsConfig(prev.recentPostsConfig),
                            cardDensity: e.target.value as 'airy' | 'balanced' | 'compact',
                          },
                        }))
                      }
                      className="w-full min-h-[34px] px-2 py-1 text-xs rounded-md border border-slate-300 bg-white text-slate-900"
                    >
                      <option value="airy">Airy</option>
                      <option value="balanced">Balanced</option>
                      <option value="compact">Compact</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="wizard-rp-count"
                      className="text-[11px] font-medium text-slate-600 block mb-1"
                    >
                      Posts
                    </label>
                    <select
                      id="wizard-rp-count"
                      value={recentPostsCfg.postCount}
                      onChange={(e) =>
                        onUpdateBlueprint((prev) => ({
                          ...prev,
                          recentPostsConfig: {
                            ...resolveRecentPostsConfig(prev.recentPostsConfig),
                            postCount: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full min-h-[34px] px-2 py-1 text-xs rounded-md border border-slate-300 bg-white text-slate-900"
                    >
                      <option value={3}>3 Posts</option>
                      <option value={4}>4 Posts</option>
                      <option value={6}>6 Posts</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* FormaForge Branch */}
            <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={blueprint.plugins.formaForge.enabled}
                  onChange={(e) => {
                    const enabled = e.target.checked;
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      plugins: {
                        ...prev.plugins,
                        formaForge: { ...prev.plugins.formaForge, enabled },
                      },
                    }));
                    if (enabled) onPreviewPageChange('home');
                  }}
                  className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    FormaForge Lead &amp; Inquiry Forms
                  </div>
                  <p className="text-xs text-slate-500">
                    Theme-matched inputs, validation, and multi-step indicators.
                  </p>
                </div>
              </label>

              {blueprint.plugins.formaForge.enabled && (
                <div className="pt-2.5 border-t border-slate-100 space-y-2.5 pl-6">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="wizard-form-style"
                      className="text-xs font-medium text-slate-700"
                    >
                      Field Style
                    </label>
                    <select
                      id="wizard-form-style"
                      value={blueprint.plugins.formaForge.formStyle}
                      onChange={(e) =>
                        onUpdateBlueprint((prev) => ({
                          ...prev,
                          plugins: {
                            ...prev.plugins,
                            formaForge: {
                              ...prev.plugins.formaForge,
                              formStyle: e.target.value as 'outlined' | 'filled' | 'underline',
                            },
                          },
                        }))
                      }
                      className="min-h-[34px] px-2.5 py-1 text-xs rounded-md border border-slate-300 bg-white text-slate-900"
                    >
                      <option value="outlined">Outlined</option>
                      <option value="filled">Filled Surface</option>
                      <option value="underline">Minimal Underline</option>
                    </select>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={blueprint.plugins.formaForge.enableMultiStepStyles}
                      onChange={(e) =>
                        onUpdateBlueprint((prev) => ({
                          ...prev,
                          plugins: {
                            ...prev.plugins,
                            formaForge: {
                              ...prev.plugins.formaForge,
                              enableMultiStepStyles: e.target.checked,
                            },
                          },
                        }))
                      }
                      className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
                    />
                    <span>Include multi-step form styling</span>
                  </label>
                </div>
              )}
            </div>

            {/* WordPress Builders & Theme Systems */}
            <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2">
              <div className="text-xs font-semibold text-slate-800">
                WordPress Editors &amp; Page Builders
              </div>
              <div className="space-y-1.5 text-xs text-slate-700">
                <label className="flex items-center gap-2 cursor-pointer min-h-[28px]">
                  <input
                    type="checkbox"
                    checked={blueprint.ecosystem.themeSystems.gutenbergFse}
                    onChange={(e) =>
                      onUpdateBlueprint((prev) => ({
                        ...prev,
                        ecosystem: {
                          ...prev.ecosystem,
                          themeSystems: {
                            ...prev.ecosystem.themeSystems,
                            gutenbergFse: e.target.checked,
                          },
                        },
                      }))
                    }
                    className="w-4 h-4 rounded border-slate-300 text-blue-600"
                  />
                  <span>Gutenberg FSE Block Templates (off keeps front-page.php active)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer min-h-[28px]">
                  <input
                    type="checkbox"
                    checked={blueprint.ecosystem.themeSystems.elementorThemeBuilder}
                    onChange={(e) =>
                      onUpdateBlueprint((prev) => ({
                        ...prev,
                        ecosystem: {
                          ...prev.ecosystem,
                          themeSystems: {
                            ...prev.ecosystem.themeSystems,
                            elementorThemeBuilder: e.target.checked,
                          },
                        },
                      }))
                    }
                    className="w-4 h-4 rounded border-slate-300 text-blue-600"
                  />
                  <span>Elementor &amp; Elementor Pro Locations</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer min-h-[28px]">
                  <input
                    type="checkbox"
                    checked={blueprint.ecosystem.themeSystems.pageBuilderCanvas}
                    onChange={(e) =>
                      onUpdateBlueprint((prev) => ({
                        ...prev,
                        ecosystem: {
                          ...prev.ecosystem,
                          themeSystems: {
                            ...prev.ecosystem.themeSystems,
                            pageBuilderCanvas: e.target.checked,
                          },
                        },
                      }))
                    }
                    className="w-4 h-4 rounded border-slate-300 text-blue-600"
                  />
                  <span>Bricks, Beaver Builder &amp; Divi Canvas</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer min-h-[28px]">
                  <input
                    type="checkbox"
                    checked={blueprint.ecosystem.themeSystems.themeHookBridge}
                    onChange={(e) =>
                      onUpdateBlueprint((prev) => ({
                        ...prev,
                        ecosystem: {
                          ...prev.ecosystem,
                          themeSystems: {
                            ...prev.ecosystem.themeSystems,
                            themeHookBridge: e.target.checked,
                          },
                        },
                      }))
                    }
                    className="w-4 h-4 rounded border-slate-300 text-blue-600"
                  />
                  <span>Kadence, GeneratePress &amp; Astra Hooks</span>
                </label>
              </div>
            </div>

            {/* Kadence Standalone Architecture & Popular Plugins */}
            <KadenceArchitectureControls
              blueprint={blueprint}
              onUpdateBlueprint={onUpdateBlueprint}
              idPrefix="wizard"
            />
          </div>
        )}

        {/* STEP 6: REVIEW, CONTRAST CHECK & EXPORT */}
        {safeStep === 5 && (
          <div className="space-y-4">
            {/* WCAG Contrast Health Check */}
            <div
              className={`rounded-lg border p-3.5 ${
                failingContrastCount === 0
                  ? 'border-emerald-200 bg-emerald-50/70'
                  : 'border-amber-200 bg-amber-50/80'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2">
                  {failingContrastCount === 0 ? (
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertCircle
                      className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <div
                      className={`text-xs font-semibold ${
                        failingContrastCount === 0 ? 'text-emerald-900' : 'text-amber-900'
                      }`}
                    >
                      {failingContrastCount === 0
                        ? 'WCAG AA Contrast Verified'
                        : `${failingContrastCount} contrast pair${failingContrastCount === 1 ? '' : 's'} below 4.5:1`}
                    </div>
                    <p
                      className={`text-[11px] mt-0.5 ${
                        failingContrastCount === 0 ? 'text-emerald-800' : 'text-amber-800'
                      }`}
                    >
                      {failingContrastCount === 0
                        ? 'All primary text, surface, and button pairs meet accessibility thresholds.'
                        : 'Click Auto-Fix to adjust failing colors automatically.'}
                    </p>
                  </div>
                </div>

                {failingContrastCount > 0 && (
                  <button
                    type="button"
                    onClick={handleAutoFixAllContrast}
                    className="min-h-[32px] px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Auto-Fix</span>
                  </button>
                )}
              </div>
            </div>

            {/* Structured Review Summary */}
            <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 text-xs">
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-slate-500">Site Type</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{activeArchetype.label}</div>
                </div>
                <button
                  type="button"
                  onClick={() => goToStep(0)}
                  className="text-blue-600 hover:underline font-medium cursor-pointer"
                >
                  Edit
                </button>
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-slate-500">Theme &amp; Slug</div>
                  <div className="font-semibold text-slate-900 mt-0.5 truncate">
                    {blueprint.themeName}{' '}
                    <span className="font-mono font-normal text-slate-500">({blueprint.slug})</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="text-blue-600 hover:underline font-medium shrink-0 cursor-pointer"
                >
                  Edit
                </button>
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-slate-500">Typography &amp; Dark Mode</div>
                  <div className="font-semibold text-slate-900 mt-0.5 truncate">
                    {blueprint.typography.displayFont} + {blueprint.typography.bodyFont}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Dark mode: {blueprint.darkMode.strategy} · Radius {blueprint.typography.radiusPx}px
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => goToStep(2)}
                  className="text-blue-600 hover:underline font-medium shrink-0 cursor-pointer"
                >
                  Edit
                </button>
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-slate-500">Layout &amp; Chrome</div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    {LAYOUT_OPTIONS.find((l) => l.value === blueprint.layoutStyle)?.label}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {blueprint.chrome.headerLayout} header · {blueprint.chrome.footerColumns}-col footer
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => goToStep(3)}
                  className="text-blue-600 hover:underline font-medium shrink-0 cursor-pointer"
                >
                  Edit
                </button>
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-slate-500">Enabled Modules</div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    {enabledPluginLabels.length > 0
                      ? enabledPluginLabels.join(' · ')
                      : 'Core WordPress 6.7+ Theme Only'}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                    {totalFilesCount} files ready for WordPress upload
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => goToStep(4)}
                  className="text-blue-600 hover:underline font-medium shrink-0 cursor-pointer"
                >
                  Edit
                </button>
              </div>
            </div>

            {/* Primary & Secondary Completion Actions */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={onExportZip}
                disabled={isExporting}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>{isExporting ? 'Packaging Theme ZIP...' : 'Export WordPress Theme ZIP'}</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onSaveTheme}
                  className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                  <span>{isSignedIn ? 'Save to Cloud' : 'Save Locally'}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenCssTokens}
                  className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Sliders className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                  <span>Fine-Tune CSS</span>
                </button>
              </div>

              <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={onSwitchToAdvancedAi}
                  className="text-slate-600 hover:text-blue-700 inline-flex items-center gap-1.5 font-medium cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Optional: Polish with Advanced AI</span>
                </button>
                <button
                  type="button"
                  onClick={handleStartOver}
                  className="text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Quiet Collapsible Saved Themes Library */}
        <div className="pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={() => setShowSavedDrawer((prev) => !prev)}
            aria-expanded={showSavedDrawer}
            className="w-full flex items-center justify-between text-xs text-slate-600 hover:text-slate-900 py-1 cursor-pointer"
          >
            <span className="font-semibold">
              {isSignedIn ? 'Cloud Theme Library' : 'Saved Themes'}
            </span>
            <span className="font-mono tabular-nums text-slate-500">
              {savedThemes.length} saved · {showSavedDrawer ? 'Hide' : 'Show'}
            </span>
          </button>

          {showSavedDrawer && (
            <div className="mt-2 space-y-2">
              <ul className="space-y-1.5">
                {savedThemes.map((item) => {
                  const isCurrent = item.id === blueprint.id;
                  const hasDrive = Boolean(item.themeUpdater?.googleDriveFolderUrl);
                  const hasGitHub = Boolean(item.themeUpdater?.githubRepoUrl);
                  return (
                    <li key={item.id} className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectSavedTheme(item)}
                        className={`flex-1 min-w-0 text-left px-2.5 py-2 rounded-md border text-xs transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          isCurrent
                            ? 'border-blue-600 bg-blue-50/70 text-blue-950 font-semibold'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span className="truncate">{item.themeName}</span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          {hasDrive && (
                            <span className="text-[10px] font-medium text-blue-700" title="Google Drive folder saved">
                              Drive
                            </span>
                          )}
                          {hasGitHub && (
                            <span className="text-[10px] font-medium text-slate-600" title="GitHub repository saved">
                              GH
                            </span>
                          )}
                          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                            v{item.version}
                          </span>
                        </span>
                      </button>
                      {savedThemes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteSavedTheme(item.id)}
                          aria-label={`Delete ${item.themeName}`}
                          className="p-2 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
              {onOpenThemesLibrary && (
                <button
                  type="button"
                  onClick={onOpenThemesLibrary}
                  className="w-full min-h-[32px] px-2.5 py-1.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-blue-700 cursor-pointer"
                >
                  Manage All Themes &amp; Update Sources →
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Sticky Bottom Step Navigation Bar */}
      <div className="px-5 py-3 bg-white border-t border-slate-200 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => goToStep(safeStep - 1)}
          disabled={safeStep === 0}
          className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back</span>
        </button>

        {safeStep < WIZARD_STEPS.length - 1 ? (
          <button
            type="button"
            onClick={() => goToStep(safeStep + 1)}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Next: {WIZARD_STEPS[safeStep + 1].shortLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onExportZip}
            disabled={isExporting}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isExporting ? 'Exporting...' : 'Export ZIP'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
