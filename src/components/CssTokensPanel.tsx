import { useMemo, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Columns2,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type {
  MegaMenuConfig,
  PreviewColorMode,
  ThemeColors,
  WordPressThemeBlueprint,
} from '../types/theme';
import { DEFAULT_THEME_BLUEPRINT } from '../utils/themePresets';
import { sanitizeHexColor } from '../utils/sanitizers';
import {
  auditPaletteContrast,
  autoFixPaletteContrast,
  deriveDarkPaletteFromLight,
} from '../utils/contrast';
import { TypographyPairingPicker } from './TypographyPairingPicker';
import { ChromeWidgetBuilder } from './ChromeWidgetBuilder';
import { MegaMenuBuilder } from './MegaMenuBuilder';

interface CssTokensPanelProps {
  blueprint: WordPressThemeBlueprint;
  onUpdateBlueprint: (updater: (prev: WordPressThemeBlueprint) => WordPressThemeBlueprint) => void;
  onUpdateMegaMenu?: (next: MegaMenuConfig) => void;
  pinnedMegaMenuId?: string | null;
  onPinMegaMenu?: (itemId: string | null) => void;
  splitPreviewOpen?: boolean;
  onToggleSplitPreview?: () => void;
  onPaletteModeChange?: (mode: PreviewColorMode) => void;
  previewNode?: ReactNode;
}

const COLOR_FIELDS: Array<{ key: keyof ThemeColors; label: string; hint: string }> = [
  { key: 'background', label: 'Canvas Background', hint: 'Main page background' },
  { key: 'surface', label: 'Surface', hint: 'Cards, forms & footer' },
  { key: 'ink', label: 'Primary Ink', hint: 'Headlines & body copy' },
  { key: 'muted', label: 'Muted Ink', hint: 'Metadata & captions' },
  { key: 'primary', label: 'Primary Brand', hint: 'Buttons & active links' },
  { key: 'accent', label: 'Editorial Accent', hint: 'Eyebrows & highlights' },
  { key: 'border', label: 'Hairline Border', hint: 'Dividers & inputs' },
];

export function CssTokensPanel({
  blueprint,
  onUpdateBlueprint,
  onUpdateMegaMenu,
  pinnedMegaMenuId = null,
  onPinMegaMenu,
  splitPreviewOpen = false,
  onToggleSplitPreview,
  onPaletteModeChange,
  previewNode,
}: CssTokensPanelProps) {
  const darkEnabled = blueprint.darkMode.strategy !== 'off';
  const [editingPalette, setEditingPalette] = useState<PreviewColorMode>('light');
  const effectivePalette: PreviewColorMode = darkEnabled ? editingPalette : 'light';

  const activeColors: ThemeColors =
    effectivePalette === 'dark' ? blueprint.darkMode.colors : blueprint.colors;

  const contrastResults = useMemo(() => auditPaletteContrast(activeColors), [activeColors]);
  const failingCount = contrastResults.filter((r) => r.status !== 'pass').length;

  const handleSelectPaletteMode = (mode: PreviewColorMode) => {
    setEditingPalette(mode);
    onPaletteModeChange?.(mode);
  };

  const handleColorChange = (key: keyof ThemeColors, nextHex: string) => {
    const val = sanitizeHexColor(nextHex, activeColors[key]);
    if (effectivePalette === 'dark') {
      onUpdateBlueprint((prev) => ({
        ...prev,
        darkMode: {
          ...prev.darkMode,
          colors: { ...prev.darkMode.colors, [key]: val },
        },
      }));
    } else {
      onUpdateBlueprint((prev) => ({
        ...prev,
        colors: { ...prev.colors, [key]: val },
      }));
    }
  };

  const handleAutoFixContrast = () => {
    const fixed = autoFixPaletteContrast(activeColors);
    if (effectivePalette === 'dark') {
      onUpdateBlueprint((prev) => ({
        ...prev,
        darkMode: {
          ...prev.darkMode,
          colors: fixed,
        },
      }));
    } else {
      onUpdateBlueprint((prev) => ({
        ...prev,
        colors: fixed,
      }));
    }
  };

  const handleSyncDarkFromLight = () => {
    onUpdateBlueprint((prev) => ({
      ...prev,
      darkMode: {
        ...prev.darkMode,
        colors: deriveDarkPaletteFromLight(prev.colors),
      },
    }));
  };

  const isSplitActive = Boolean(splitPreviewOpen && previewNode);

  return (
    <div
      className={`flex-1 min-h-0 flex flex-col ${isSplitActive ? 'xl:grid xl:grid-cols-[minmax(380px,0.95fr)_minmax(440px,1.05fr)]' : ''}`}
    >
      {/* Left / Primary Editor Column */}
      <div
        className={`flex-1 overflow-auto ${isSplitActive ? 'p-4 sm:p-5 lg:p-6 xl:border-r xl:border-slate-200' : 'p-5 sm:p-6 lg:p-8'} bg-[#F8F9FA]`}
      >
        <div className={`${isSplitActive ? 'max-w-3xl' : 'max-w-4xl'} mx-auto space-y-8`}>
          {/* Color Palette Tokens */}
          <section aria-labelledby="color-tokens-heading">
            <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
              <div>
                <h2
                  id="color-tokens-heading"
                  className="font-display text-lg font-semibold text-slate-900"
                >
                  Theme Color Tokens
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  Synchronized live across preview,{' '}
                  <code className="font-mono text-xs">style.css</code>, and{' '}
                  <code className="font-mono text-xs">theme.json</code>.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {darkEnabled && (
                  <>
                    <div
                      role="group"
                      aria-label="Color palette mode"
                      className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg"
                    >
                      <button
                        type="button"
                        aria-pressed={effectivePalette === 'light'}
                        onClick={() => handleSelectPaletteMode('light')}
                        className={`min-h-[32px] px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          effectivePalette === 'light'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Light Palette
                      </button>
                      <button
                        type="button"
                        aria-pressed={effectivePalette === 'dark'}
                        onClick={() => handleSelectPaletteMode('dark')}
                        className={`min-h-[32px] px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          effectivePalette === 'dark'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Dark Palette
                      </button>
                    </div>

                    {effectivePalette === 'dark' && (
                      <button
                        type="button"
                        onClick={handleSyncDarkFromLight}
                        className="min-h-[36px] px-2.5 py-1 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Sync from Light</span>
                      </button>
                    )}
                  </>
                )}

                {onToggleSplitPreview && (
                  <button
                    type="button"
                    onClick={onToggleSplitPreview}
                    aria-pressed={splitPreviewOpen}
                    className={`hidden xl:inline-flex min-h-[36px] px-3 py-1 items-center gap-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      splitPreviewOpen
                        ? 'border-blue-600 bg-blue-50 text-blue-800'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{splitPreviewOpen ? 'Split Preview On' : 'Split Preview'}</span>
                  </button>
                )}
              </div>
            </div>

            <div
              className={`grid grid-cols-1 ${isSplitActive ? '2xl:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'} gap-3`}
            >
              {COLOR_FIELDS.map(({ key, label, hint }) => (
                <div
                  key={key}
                  className="bg-white border border-slate-200 rounded-lg p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <label
                      htmlFor={`color-${effectivePalette}-${key}`}
                      className="block text-sm font-medium text-slate-900 truncate"
                    >
                      {label}
                    </label>
                    <p className="text-xs text-slate-500 truncate">{hint}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      id={`color-${effectivePalette}-${key}`}
                      type="color"
                      value={activeColors[key]}
                      onChange={(e) => handleColorChange(key, e.target.value)}
                      aria-label={`${effectivePalette} ${label} color picker`}
                      className="w-9 h-9 rounded border border-slate-300 bg-white p-0.5 cursor-pointer"
                    />
                    <span className="font-mono text-xs text-slate-700 tabular-nums w-[66px]">
                      {activeColors[key]}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Live WCAG AA Contrast Guard */}
          <section
            aria-labelledby="wcag-contrast-heading"
            className="pt-6 border-t border-slate-200 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2
                  id="wcag-contrast-heading"
                  className="font-display text-lg font-semibold text-slate-900"
                >
                  WCAG AA Contrast Guard ({effectivePalette === 'dark' ? 'Dark' : 'Light'} Palette)
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  Live luminance check against WCAG 2.1 AA normal text threshold (4.5:1).
                </p>
              </div>

              <button
                type="button"
                onClick={handleAutoFixContrast}
                disabled={failingCount === 0}
                className="min-h-[38px] px-3.5 py-1.5 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-45 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {failingCount === 0 ? 'All Pairs Pass AA' : `Auto-Fix Contrast (${failingCount})`}
                </span>
              </button>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200 overflow-hidden">
              {contrastResults.map((item) => {
                const statusLabel =
                  item.status === 'pass'
                    ? 'AA Pass'
                    : item.status === 'large'
                      ? 'AA Large Only'
                      : 'Low Contrast';
                const statusColor =
                  item.status === 'pass'
                    ? 'text-emerald-700'
                    : item.status === 'large'
                      ? 'text-amber-700'
                      : 'text-red-700';

                return (
                  <div
                    key={item.id}
                    className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-8 h-8 rounded border border-slate-300 flex items-center justify-center text-xs font-bold shrink-0"
                        style={{
                          backgroundColor: item.background,
                          color: item.foreground,
                        }}
                      >
                        Aa
                      </span>
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 truncate">{item.label}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {item.foreground} on {item.background}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-xs font-semibold text-slate-800 tabular-nums">
                        {item.ratio.toFixed(2)}:1
                      </span>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${statusColor}`}
                      >
                        {item.status === 'pass' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{statusLabel}</span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Typography Pairing Studio */}
          <section
            aria-labelledby="typography-studio-heading"
            className="pt-6 border-t border-slate-200 space-y-4"
          >
            <div>
              <h2
                id="typography-studio-heading"
                className="font-display text-lg font-semibold text-slate-900"
              >
                Typography Pairing Studio
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Compare 24 curated Google Font pairings rendered live, test custom headlines, or mix
                any Display and Body family independently.
              </p>
            </div>

            <TypographyPairingPicker
              variant="studio"
              displayFont={blueprint.typography.displayFont}
              bodyFont={blueprint.typography.bodyFont}
              headingWeight={blueprint.typography.headingWeight}
              colors={activeColors}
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
            />
          </section>

          {/* WordPress-Style Visual Mega Menu Builder Studio */}
          <section
            aria-labelledby="mega-menu-studio-heading"
            className="pt-6 border-t border-slate-200 space-y-4"
          >
            <div>
              <h2
                id="mega-menu-studio-heading"
                className="font-display text-lg font-semibold text-slate-900"
              >
                WordPress Mega Menu Builder
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Build your Primary Navigation exactly like WordPress{' '}
                <code className="font-mono text-xs">Appearance → Menus</code>—automatically enabled
                and populated from your current pages, with drag-and-indent columns, icons, badges,
                featured cards, and embedded widgets.
              </p>
            </div>

            <MegaMenuBuilder
              variant="studio"
              blueprint={blueprint}
              pinnedMegaMenuId={pinnedMegaMenuId}
              onPinMegaMenu={onPinMegaMenu}
              onChangeMegaMenu={(next) => {
                if (onUpdateMegaMenu) {
                  onUpdateMegaMenu(next);
                } else {
                  onUpdateBlueprint((prev) => ({ ...prev, megaMenu: next }));
                }
              }}
            />
          </section>

          {/* Navigation & Footer Widget Builder Studio */}
          <section
            aria-labelledby="chrome-widgets-studio-heading"
            className="pt-6 border-t border-slate-200 space-y-4"
          >
            <div>
              <h2
                id="chrome-widgets-studio-heading"
                className="font-display text-lg font-semibold text-slate-900"
              >
                Navigation &amp; Footer Widget Builder
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Build your WordPress header zones (<code className="font-mono text-xs">header-left</code>,{' '}
                <code className="font-mono text-xs">header-center</code>,{' '}
                <code className="font-mono text-xs">header-right</code>) and footer columns (
                <code className="font-mono text-xs">footer-1..{blueprint.chrome.footerColumns}</code>)
                using modular widgets with instant live preview and WordPress sidebar export.
              </p>
            </div>

            <ChromeWidgetBuilder
              variant="studio"
              chrome={blueprint.chrome}
              navItems={blueprint.navItems}
              darkModeEnabled={blueprint.darkMode.strategy !== 'off'}
              onChangeChrome={(updater) =>
                onUpdateBlueprint((prev) => ({
                  ...prev,
                  chrome: updater(prev.chrome),
                }))
              }
            />
          </section>

          {/* Scale & Geometry */}
          <section aria-labelledby="geometry-heading" className="pt-6 border-t border-slate-200">
            <h2
              id="geometry-heading"
              className="font-display text-lg font-semibold text-slate-900 mb-4"
            >
              Geometry &amp; Type Scale
            </h2>
            <div
              className={`grid grid-cols-1 ${isSplitActive ? 'sm:grid-cols-2' : 'sm:grid-cols-3'} gap-4 bg-white border border-slate-200 rounded-lg p-5`}
            >
              <div>
                <div className="flex justify-between text-xs font-medium text-slate-700 mb-1.5">
                  <label htmlFor="base-size-range">Base Font Size</label>
                  <span className="font-mono tabular-nums">{blueprint.typography.baseSizePx}px</span>
                </div>
                <input
                  id="base-size-range"
                  type="range"
                  min={14}
                  max={19}
                  value={blueprint.typography.baseSizePx}
                  onChange={(e) =>
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      typography: { ...prev.typography, baseSizePx: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-blue-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-medium text-slate-700 mb-1.5">
                  <label htmlFor="radius-range">Corner Radius</label>
                  <span className="font-mono tabular-nums">{blueprint.typography.radiusPx}px</span>
                </div>
                <input
                  id="radius-range"
                  type="range"
                  min={0}
                  max={20}
                  value={blueprint.typography.radiusPx}
                  onChange={(e) =>
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      typography: { ...prev.typography, radiusPx: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-blue-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-medium text-slate-700 mb-1.5">
                  <label htmlFor="container-range">Max Container Width</label>
                  <span className="font-mono tabular-nums">
                    {blueprint.typography.containerMaxPx}px
                  </span>
                </div>
                <input
                  id="container-range"
                  type="range"
                  min={960}
                  max={1360}
                  step={20}
                  value={blueprint.typography.containerMaxPx}
                  onChange={(e) =>
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      typography: { ...prev.typography, containerMaxPx: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-blue-600"
                />
              </div>
            </div>
          </section>

          {/* Custom CSS Editor */}
          <section aria-labelledby="custom-css-heading" className="pt-6 border-t border-slate-200">
            <div className="flex items-center justify-between gap-4 mb-3">
              <div>
                <h2
                  id="custom-css-heading"
                  className="font-display text-lg font-semibold text-slate-900"
                >
                  Custom CSS Overrides
                </h2>
                <p className="text-sm text-slate-600">
                  Appended directly to <code className="font-mono text-xs">style.css</code> and
                  applied live without reloading the preview.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateBlueprint((prev) => ({
                    ...prev,
                    customCss: DEFAULT_THEME_BLUEPRINT.customCss,
                  }))
                }
                className="min-h-[38px] px-3 py-1.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset CSS</span>
              </button>
            </div>

            <label htmlFor="custom-css-editor" className="sr-only">
              Custom CSS editor
            </label>
            <textarea
              id="custom-css-editor"
              rows={isSplitActive ? 10 : 12}
              spellCheck={false}
              value={blueprint.customCss}
              onChange={(e) =>
                onUpdateBlueprint((prev) => ({ ...prev, customCss: e.target.value }))
              }
              className="w-full rounded-lg border border-slate-300 bg-slate-950 text-slate-100 p-4 font-mono text-xs leading-relaxed focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </section>
        </div>
      </div>

      {/* Right Side-by-Side Live Preview Pane (Desktop >= xl) */}
      {isSplitActive && (
        <div
          aria-label="Side-by-side real-time theme preview"
          className="hidden xl:flex flex-col min-h-0 bg-[#F1F5F9]"
        >
          {previewNode}
        </div>
      )}
    </div>
  );
}
