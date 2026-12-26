import React from 'react';
import type {
  HeaderHideOnScrollConfig,
  HeaderScrollBehavior,
  ThemeChromeConfig,
} from '../types/theme';
import {
  DEFAULT_HEADER_HIDE_ON_SCROLL,
  HEADER_HEIGHT_LIMITS,
  resolveHeaderHeightConfig,
} from '../utils/sanitizers';

interface HeaderHeightScrollControlsProps {
  chrome: ThemeChromeConfig;
  idPrefix: string;
  onChangeChrome: (updater: (prev: ThemeChromeConfig) => ThemeChromeConfig) => void;
}

const HIDE_ELEMENT_OPTIONS: Array<{
  key: keyof HeaderHideOnScrollConfig;
  label: string;
  hint: string;
}> = [
  {
    key: 'announcementBar',
    label: 'Announcement bar',
    hint: 'Collapse promo strip',
  },
  {
    key: 'secondaryRows',
    label: 'Top & bottom rows',
    hint: 'Keep main row only',
  },
  {
    key: 'utilities',
    label: 'Header utilities',
    hint: 'Search, social, CTA, toggles',
  },
  {
    key: 'logo',
    label: 'Brand logo',
    hint: 'Compact nav-only bar',
  },
];

export const HeaderHeightScrollControls: React.FC<HeaderHeightScrollControlsProps> = ({
  chrome,
  idPrefix,
  onChangeChrome,
}) => {
  const resolved = resolveHeaderHeightConfig(chrome);
  const shrinkMax = Math.min(HEADER_HEIGHT_LIMITS.shrinkMax, resolved.desktopHeightPx);
  const isCustomHeight =
    resolved.desktopHeightPx !== HEADER_HEIGHT_LIMITS.desktopDefault ||
    resolved.mobileHeightPx !== HEADER_HEIGHT_LIMITS.mobileDefault ||
    resolved.shrinkHeightPx !==
      Math.min(HEADER_HEIGHT_LIMITS.shrinkDefault, resolved.desktopHeightPx);

  const handleDesktopHeightChange = (nextPx: number) => {
    const clampedDesktop = Math.max(
      HEADER_HEIGHT_LIMITS.desktopMin,
      Math.min(HEADER_HEIGHT_LIMITS.desktopMax, Math.round(nextPx)),
    );
    onChangeChrome((prev) => {
      const current = resolveHeaderHeightConfig(prev);
      return {
        ...prev,
        headerHeightDesktopPx: clampedDesktop,
        headerShrinkHeightPx: Math.min(current.shrinkHeightPx, clampedDesktop),
      };
    });
  };

  const handleMobileHeightChange = (nextPx: number) => {
    const clampedMobile = Math.max(
      HEADER_HEIGHT_LIMITS.mobileMin,
      Math.min(HEADER_HEIGHT_LIMITS.mobileMax, Math.round(nextPx)),
    );
    onChangeChrome((prev) => ({
      ...prev,
      headerHeightMobilePx: clampedMobile,
    }));
  };

  const handleScrollBehaviorChange = (nextBehavior: HeaderScrollBehavior) => {
    onChangeChrome((prev) => ({
      ...prev,
      headerBehavior:
        nextBehavior !== 'none' && prev.headerBehavior === 'standard'
          ? 'sticky'
          : prev.headerBehavior,
      headerScrollBehavior: nextBehavior,
      headerHideOnScroll: prev.headerHideOnScroll ?? { ...DEFAULT_HEADER_HIDE_ON_SCROLL },
    }));
  };

  const handleShrinkHeightChange = (nextPx: number) => {
    const clampedShrink = Math.max(
      HEADER_HEIGHT_LIMITS.shrinkMin,
      Math.min(shrinkMax, Math.round(nextPx)),
    );
    onChangeChrome((prev) => ({
      ...prev,
      headerShrinkHeightPx: clampedShrink,
    }));
  };

  const handleHideToggle = (key: keyof HeaderHideOnScrollConfig, checked: boolean) => {
    onChangeChrome((prev) => {
      const current = resolveHeaderHeightConfig(prev);
      return {
        ...prev,
        headerHideOnScroll: {
          ...current.hideOnScroll,
          [key]: checked,
        },
      };
    });
  };

  const handleResetHeights = () => {
    onChangeChrome((prev) => ({
      ...prev,
      headerHeightDesktopPx: HEADER_HEIGHT_LIMITS.desktopDefault,
      headerHeightMobilePx: HEADER_HEIGHT_LIMITS.mobileDefault,
      headerShrinkHeightPx: HEADER_HEIGHT_LIMITS.shrinkDefault,
    }));
  };

  return (
    <div className="pt-3 mt-1 border-t border-slate-200 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-800">Fixed Header Height &amp; Scroll</span>
        {isCustomHeight && (
          <button
            type="button"
            onClick={handleResetHeights}
            className="text-[11px] font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
          >
            Reset defaults
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <label
              htmlFor={`${idPrefix}-header-height-desktop`}
              className="font-medium text-slate-700"
            >
              Desktop Height
            </label>
            <span className="font-mono text-[11px] font-semibold text-slate-900 tabular-nums">
              {resolved.desktopHeightPx}px
            </span>
          </div>
          <input
            id={`${idPrefix}-header-height-desktop`}
            type="range"
            min={HEADER_HEIGHT_LIMITS.desktopMin}
            max={HEADER_HEIGHT_LIMITS.desktopMax}
            step={2}
            value={resolved.desktopHeightPx}
            onChange={(e) => handleDesktopHeightChange(Number(e.target.value))}
            className="w-full h-2 accent-blue-600 cursor-pointer"
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <label
              htmlFor={`${idPrefix}-header-height-mobile`}
              className="font-medium text-slate-700"
            >
              Mobile Height
            </label>
            <span className="font-mono text-[11px] font-semibold text-slate-900 tabular-nums">
              {resolved.mobileHeightPx}px
            </span>
          </div>
          <input
            id={`${idPrefix}-header-height-mobile`}
            type="range"
            min={HEADER_HEIGHT_LIMITS.mobileMin}
            max={HEADER_HEIGHT_LIMITS.mobileMax}
            step={2}
            value={resolved.mobileHeightPx}
            onChange={(e) => handleMobileHeightChange(Number(e.target.value))}
            className="w-full h-2 accent-blue-600 cursor-pointer"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor={`${idPrefix}-header-scroll-behavior`}
          className="block text-xs font-medium text-slate-700"
        >
          Scroll-Down Behavior
        </label>
        <select
          id={`${idPrefix}-header-scroll-behavior`}
          value={resolved.scrollBehavior}
          onChange={(e) => handleScrollBehaviorChange(e.target.value as HeaderScrollBehavior)}
          className="w-full min-h-[40px] px-2.5 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
        >
          <option value="none">Keep Fixed Height</option>
          <option value="shrink">Shrink Height &amp; Hide Elements</option>
          <option value="hide-on-scroll">Auto-Hide on Scroll Down (Reveal on Scroll Up)</option>
        </select>
        {resolved.scrollBehavior !== 'none' && chrome.headerBehavior === 'standard' && (
          <p className="text-[11px] text-amber-700 leading-relaxed">
            Switch Header Behavior to Sticky Blur or Transparent so scroll effects stay pinned.
          </p>
        )}
      </div>

      {resolved.scrollBehavior === 'shrink' && (
        <div className="space-y-1 pt-0.5">
          <div className="flex items-center justify-between text-xs">
            <label
              htmlFor={`${idPrefix}-header-shrink-height`}
              className="font-medium text-slate-700"
            >
              Shrunk Height (Scrolled)
            </label>
            <span className="font-mono text-[11px] font-semibold text-slate-900 tabular-nums">
              {resolved.shrinkHeightPx}px · Mobile {resolved.mobileShrinkHeightPx}px
            </span>
          </div>
          <input
            id={`${idPrefix}-header-shrink-height`}
            type="range"
            min={HEADER_HEIGHT_LIMITS.shrinkMin}
            max={shrinkMax}
            step={2}
            value={resolved.shrinkHeightPx}
            onChange={(e) => handleShrinkHeightChange(Number(e.target.value))}
            className="w-full h-2 accent-blue-600 cursor-pointer"
          />
        </div>
      )}

      {resolved.scrollBehavior !== 'none' && (
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700">Hide When Scrolled Down</span>
            <span className="text-[11px] text-slate-500">Applies past 64px</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {HIDE_ELEMENT_OPTIONS.map((opt) => (
              <label
                key={opt.key}
                className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer py-1"
              >
                <input
                  type="checkbox"
                  checked={resolved.hideOnScroll[opt.key]}
                  onChange={(e) => handleHideToggle(opt.key, e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 shrink-0"
                />
                <span className="leading-tight">
                  <span className="block font-medium text-slate-800">{opt.label}</span>
                  <span className="block text-[10px] text-slate-500">{opt.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
