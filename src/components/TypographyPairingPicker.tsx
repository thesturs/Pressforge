import { useEffect, useMemo, useState } from 'react';
import { Check, ExternalLink, Search, Shuffle, SlidersHorizontal, Type, X } from 'lucide-react';
import type { ThemeColors } from '../types/theme';
import {
  BODY_FONT_OPTIONS,
  DISPLAY_FONT_OPTIONS,
  TYPOGRAPHY_CATEGORIES,
  TYPOGRAPHY_PAIRINGS,
  ensureGoogleFontsLoaded,
  filterTypographyPairings,
  findMatchingPairing,
  getFontFallbackStack,
  type TypographyCategory,
} from '../utils/typographyPairings';

interface TypographyPairingPickerProps {
  displayFont: string;
  bodyFont: string;
  headingWeight: number;
  colors: ThemeColors;
  themeHeadline?: string;
  themeSubheadline?: string;
  variant?: 'compact' | 'studio';
  onChangePairing: (next: { displayFont: string; bodyFont: string }) => void;
  onChangeHeadingWeight?: (weight: number) => void;
  onOpenStudio?: () => void;
}

type SpecimenPreset = 'theme' | 'editorial' | 'storefront' | 'pangram';

const SPECIMEN_SAMPLES: Record<
  Exclude<SpecimenPreset, 'theme'>,
  { label: string; eyebrow: string; headline: string; body: string; cta: string }
> = {
  editorial: {
    label: 'Editorial',
    eyebrow: 'Feature Essay · Issue 14',
    headline: 'Crafted spaces shaped by natural daylight',
    body: 'Clear typographic contrast guides the reader effortlessly from headline cadence into calm, structured longform prose.',
    cta: 'Read Feature',
  },
  storefront: {
    label: 'Storefront',
    eyebrow: 'New Arrival · Limited Edition',
    headline: 'Honed Stoneware Table Vessel — $195',
    body: 'Small-batch studio ceramics designed for daily use, paired with crisp WooCommerce product descriptions and pricing.',
    cta: 'Add to Cart',
  },
  pangram: {
    label: 'Pangram',
    eyebrow: 'Character Specimen · 0123456789',
    headline: 'Sphinx of black quartz, judge my vow',
    body: 'The quick brown fox jumps over the lazy dog. Pack my box with five dozen liquor jugs — $1,248.90 (48.5%).',
    cta: 'Inspect Scale',
  },
};

const HEADING_WEIGHTS = [
  { value: 500, label: '500 Medium' },
  { value: 600, label: '600 SemiBold' },
  { value: 700, label: '700 Bold' },
] as const;

export function TypographyPairingPicker({
  displayFont,
  bodyFont,
  headingWeight,
  colors,
  themeHeadline,
  themeSubheadline,
  variant = 'compact',
  onChangePairing,
  onChangeHeadingWeight,
  onOpenStudio,
}: TypographyPairingPickerProps) {
  const isStudio = variant === 'studio';
  const [pickerMode, setPickerMode] = useState<'curated' | 'custom'>('curated');
  const [category, setCategory] = useState<TypographyCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [specimenPreset, setSpecimenPreset] = useState<SpecimenPreset>('theme');
  const [customPreviewHeadline, setCustomPreviewHeadline] = useState('');

  const matchedPairing = useMemo(
    () => findMatchingPairing(displayFont, bodyFont),
    [displayFont, bodyFont],
  );

  const filteredPairings = useMemo(
    () => filterTypographyPairings(category, searchQuery),
    [category, searchQuery],
  );

  // Load the active pairing immediately and lazily load visible curated pairings in batches
  useEffect(() => {
    const familiesToLoad: string[] = [displayFont, bodyFont];
    if (pickerMode === 'curated') {
      for (const pair of filteredPairings) {
        familiesToLoad.push(pair.displayFont, pair.bodyFont);
      }
    } else {
      for (const font of DISPLAY_FONT_OPTIONS) familiesToLoad.push(font.family);
      for (const font of BODY_FONT_OPTIONS) familiesToLoad.push(font.family);
    }
    ensureGoogleFontsLoaded(familiesToLoad);
  }, [displayFont, bodyFont, pickerMode, filteredPairings]);

  const activeSpecimen = useMemo(() => {
    if (customPreviewHeadline.trim()) {
      return {
        eyebrow: matchedPairing ? matchedPairing.mood : 'Custom Typography Mix',
        headline: customPreviewHeadline.trim(),
        body:
          themeSubheadline?.trim() ||
          matchedPairing?.sampleBody ||
          SPECIMEN_SAMPLES.editorial.body,
        cta: 'Explore Collection',
      };
    }
    if (specimenPreset === 'theme' && themeHeadline?.trim()) {
      return {
        eyebrow: matchedPairing ? matchedPairing.mood : 'Custom Typography Mix',
        headline: themeHeadline.trim(),
        body:
          themeSubheadline?.trim() ||
          matchedPairing?.sampleBody ||
          SPECIMEN_SAMPLES.editorial.body,
        cta: 'Primary Action',
      };
    }
    const fallbackKey: Exclude<SpecimenPreset, 'theme'> =
      specimenPreset === 'theme' ? 'editorial' : specimenPreset;
    return SPECIMEN_SAMPLES[fallbackKey];
  }, [customPreviewHeadline, specimenPreset, themeHeadline, themeSubheadline, matchedPairing]);

  const handleRandomizeCustom = () => {
    const randomDisplay =
      DISPLAY_FONT_OPTIONS[Math.floor(Math.random() * DISPLAY_FONT_OPTIONS.length)];
    const randomBody = BODY_FONT_OPTIONS[Math.floor(Math.random() * BODY_FONT_OPTIONS.length)];
    onChangePairing({
      displayFont: randomDisplay.family,
      bodyFont: randomBody.family,
    });
  };

  const displayStack = getFontFallbackStack(displayFont);
  const bodyStack = getFontFallbackStack(bodyFont);

  return (
    <div className="space-y-3">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
            <Type className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
            <span>Typography Pairing</span>
            <span className="text-slate-400 font-normal" aria-hidden="true">
              ·
            </span>
            <span className="font-mono text-[11px] font-normal text-slate-500 tabular-nums">
              {TYPOGRAPHY_PAIRINGS.length} presets
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isStudio && onOpenStudio && (
            <button
              type="button"
              onClick={onOpenStudio}
              className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <span>Full Studio</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Live Active Specimen Preview Card (uses live theme palette colors) */}
      <div
        aria-label="Active typography specimen preview"
        className="rounded-lg border overflow-hidden transition-colors"
        style={{
          backgroundColor: colors.background,
          borderColor: colors.border,
          color: colors.ink,
        }}
      >
        <div
          className="px-3.5 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-[11px]"
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
            color: colors.muted,
          }}
        >
          <div className="truncate font-medium" style={{ color: colors.ink }}>
            {displayFont} <span style={{ color: colors.muted }}>+</span> {bodyFont}
          </div>
          <div className="font-mono text-[10px] shrink-0">
            {matchedPairing ? matchedPairing.category : 'custom mix'} · w{headingWeight}
          </div>
        </div>

        <div className={`${isStudio ? 'p-5 space-y-3' : 'p-3.5 space-y-2'}`}>
          <div
            className="text-[11px] font-semibold tracking-wide"
            style={{ color: colors.accent, fontFamily: bodyStack }}
          >
            {activeSpecimen.eyebrow}
          </div>

          <div
            className={`${isStudio ? 'text-2xl sm:text-3xl' : 'text-lg'} leading-tight tracking-tight`}
            style={{
              fontFamily: displayStack,
              fontWeight: headingWeight,
              color: colors.ink,
            }}
          >
            {activeSpecimen.headline}
          </div>

          <p
            className={`${isStudio ? 'text-sm max-w-2xl' : 'text-xs line-clamp-2'} leading-relaxed`}
            style={{
              fontFamily: bodyStack,
              color: colors.muted,
            }}
          >
            {activeSpecimen.body}
          </p>

          <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span
                className="inline-block px-3 py-1 rounded text-[11px] font-semibold"
                style={{
                  backgroundColor: colors.primary,
                  color: '#FFFFFF',
                  fontFamily: bodyStack,
                }}
              >
                {activeSpecimen.cta}
              </span>
              <span
                className="text-[11px] font-medium underline underline-offset-2"
                style={{ color: colors.ink, fontFamily: bodyStack }}
              >
                Secondary link
              </span>
            </div>

            <span
              className="text-xs tracking-wide opacity-80"
              style={{ fontFamily: displayStack, color: colors.muted }}
              aria-hidden="true"
            >
              Aa Bb Cc · 0123456789
            </span>
          </div>
        </div>

        {/* Specimen Controls Row (Sample Switcher + Weight Selector) */}
        <div
          className="px-3.5 py-2 border-t flex flex-wrap items-center justify-between gap-2 bg-white/90 text-slate-700"
          style={{ borderColor: colors.border }}
        >
          <div
            role="group"
            aria-label="Typography preview text preset"
            className="inline-flex items-center gap-1 overflow-x-auto max-w-full"
          >
            {(
              [
                { id: 'theme', label: 'Theme Copy' },
                { id: 'editorial', label: 'Editorial' },
                { id: 'storefront', label: 'Shop' },
                { id: 'pangram', label: 'Pangram' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={specimenPreset === item.id && !customPreviewHeadline.trim()}
                onClick={() => {
                  setCustomPreviewHeadline('');
                  setSpecimenPreset(item.id);
                }}
                className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  specimenPreset === item.id && !customPreviewHeadline.trim()
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {onChangeHeadingWeight && (
            <div
              role="group"
              aria-label="Heading weight"
              className="inline-flex items-center gap-1 shrink-0"
            >
              {HEADING_WEIGHTS.map((w) => (
                <button
                  key={w.value}
                  type="button"
                  aria-pressed={headingWeight === w.value}
                  onClick={() => onChangeHeadingWeight(w.value)}
                  className={`px-2 py-1 rounded text-[11px] font-mono tabular-nums whitespace-nowrap cursor-pointer transition-colors ${
                    headingWeight === w.value
                      ? 'bg-blue-600 text-white font-semibold'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {w.value}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mode Switcher: Curated Pairings (24) vs Custom Mix */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Typography picker mode"
          className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200/80"
        >
          <button
            type="button"
            role="tab"
            aria-selected={pickerMode === 'curated'}
            onClick={() => setPickerMode('curated')}
            className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              pickerMode === 'curated'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Curated ({TYPOGRAPHY_PAIRINGS.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={pickerMode === 'custom'}
            onClick={() => setPickerMode('custom')}
            className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              pickerMode === 'custom'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
            <span>Custom Mix</span>
          </button>
        </div>

        {isStudio && (
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <label htmlFor="specimen-custom-headline" className="sr-only">
              Type custom headline to preview across all font cards
            </label>
            <input
              id="specimen-custom-headline"
              type="text"
              value={customPreviewHeadline}
              onChange={(e) => setCustomPreviewHeadline(e.target.value)}
              placeholder="Type custom preview headline..."
              className="w-full min-h-[34px] px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
            />
            {customPreviewHeadline && (
              <button
                type="button"
                onClick={() => setCustomPreviewHeadline('')}
                aria-label="Clear custom preview headline"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>

      {pickerMode === 'curated' ? (
        <div className="space-y-2.5">
          {/* Category Filter Bar + Search */}
          <div className="space-y-2">
            <div
              role="group"
              aria-label="Filter typography pairings by style"
              className="flex flex-wrap items-center gap-1"
            >
              {TYPOGRAPHY_CATEGORIES.map((cat) => {
                const active = category === cat.id;
                const count =
                  cat.id === 'all'
                    ? TYPOGRAPHY_PAIRINGS.length
                    : TYPOGRAPHY_PAIRINGS.filter((p) => p.category === cat.id).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategory(cat.id)}
                    className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {cat.label}{' '}
                    <span className="opacity-70 font-mono text-[10px] tabular-nums">{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor={`font-search-${variant}`} className="sr-only">
                Search typography pairings
              </label>
              <input
                id={`font-search-${variant}`}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search fonts or mood (e.g. Playfair, Luxury, Slab, Bold)..."
                className="w-full min-h-[36px] pl-8 pr-8 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear font search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Visual Specimen Cards List / Grid */}
          {filteredPairings.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-white p-4 text-center space-y-2">
              <p className="text-xs text-slate-600">
                No typography pairings matched &ldquo;{searchQuery}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategory('all');
                  setSearchQuery('');
                }}
                className="min-h-[34px] px-3 py-1 rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer"
              >
                Show All {TYPOGRAPHY_PAIRINGS.length} Pairings
              </button>
            </div>
          ) : (
            <div
              className={
                isStudio
                  ? 'grid grid-cols-1 sm:grid-cols-2 gap-3'
                  : 'space-y-2 max-h-[330px] overflow-y-auto pr-1'
              }
            >
              {filteredPairings.map((pair) => {
                const isSelected =
                  pair.displayFont === displayFont && pair.bodyFont === bodyFont;
                const cardDisplayStack = getFontFallbackStack(pair.displayFont);
                const cardBodyStack = getFontFallbackStack(pair.bodyFont);
                const previewTitle = customPreviewHeadline.trim() || pair.sampleHeadline;

                return (
                  <button
                    key={pair.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() =>
                      onChangePairing({
                        displayFont: pair.displayFont,
                        bodyFont: pair.bodyFont,
                      })
                    }
                    className={`w-full text-left rounded-lg border transition-colors cursor-pointer ${
                      isStudio ? 'p-4 space-y-2' : 'p-3 space-y-1.5'
                    } ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/50'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-semibold text-slate-900 leading-snug">
                        {pair.label}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 text-[11px] text-slate-500">
                        <span className="capitalize">{pair.category}</span>
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                        )}
                      </div>
                    </div>

                    {/* Authentic Rendered Font Specimen */}
                    <div
                      className={`${isStudio ? 'text-xl' : 'text-[17px]'} text-slate-900 leading-snug tracking-tight truncate`}
                      style={{
                        fontFamily: cardDisplayStack,
                        fontWeight: headingWeight,
                      }}
                    >
                      {previewTitle}
                    </div>

                    <p
                      className="text-xs text-slate-600 leading-relaxed line-clamp-2"
                      style={{ fontFamily: cardBodyStack }}
                    >
                      {pair.sampleBody}
                    </p>

                    <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-100 truncate">
                      {pair.mood} · {pair.bestFor}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Custom Display + Body Font Mix & Match */
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-600">
              Pair any Display headline face with any Body reading face.
            </p>
            <button
              type="button"
              onClick={handleRandomizeCustom}
              className="min-h-[32px] px-2.5 py-1 rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Shuffle className="w-3 h-3" aria-hidden="true" />
              <span>Shuffle</span>
            </button>
          </div>

          <div className={`grid grid-cols-1 ${isStudio ? 'sm:grid-cols-2' : ''} gap-3`}>
            <div className="space-y-1">
              <label
                htmlFor={`custom-display-font-${variant}`}
                className="block text-xs font-semibold text-slate-700"
              >
                Display / Headline Font ({DISPLAY_FONT_OPTIONS.length})
              </label>
              <select
                id={`custom-display-font-${variant}`}
                value={displayFont}
                onChange={(e) =>
                  onChangePairing({ displayFont: e.target.value, bodyFont })
                }
                className="w-full min-h-[40px] px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
              >
                {DISPLAY_FONT_OPTIONS.map((spec) => (
                  <option key={spec.family} value={spec.family}>
                    {spec.family} — {spec.styleNote}
                  </option>
                ))}
              </select>
              <div
                className="text-base text-slate-900 pt-1 truncate"
                style={{ fontFamily: displayStack, fontWeight: headingWeight }}
              >
                Aa Bb Cc · Headline Specimen
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor={`custom-body-font-${variant}`}
                className="block text-xs font-semibold text-slate-700"
              >
                Body / Interface Font ({BODY_FONT_OPTIONS.length})
              </label>
              <select
                id={`custom-body-font-${variant}`}
                value={bodyFont}
                onChange={(e) =>
                  onChangePairing({ displayFont, bodyFont: e.target.value })
                }
                className="w-full min-h-[40px] px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
              >
                {BODY_FONT_OPTIONS.map((spec) => (
                  <option key={spec.family} value={spec.family}>
                    {spec.family} — {spec.styleNote}
                  </option>
                ))}
              </select>
              <div
                className="text-xs text-slate-600 pt-1 leading-relaxed"
                style={{ fontFamily: bodyStack }}
              >
                Paragraph &amp; UI specimen for articles, WooCommerce cards, and forms.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
