import type {
  ContentContainerMode,
  FontDeliveryStrategy,
  SidebarLayoutMode,
  WordPressThemeBlueprint,
} from '../types/theme';
import {
  resolveCustomFieldsConfig,
  resolveKadenceConfig,
  resolveSeoConfig,
} from '../utils/sanitizers';
import { deriveKadencePalette, KADENCE_PALETTE_LABELS } from '../utils/kadencePalette';

interface KadenceArchitectureControlsProps {
  blueprint: WordPressThemeBlueprint;
  onUpdateBlueprint: (updater: (prev: WordPressThemeBlueprint) => WordPressThemeBlueprint) => void;
  idPrefix: string;
}

const SIDEBAR_OPTIONS: Array<{ value: SidebarLayoutMode; label: string }> = [
  { value: 'no-sidebar', label: 'No Sidebar' },
  { value: 'right-sidebar', label: 'Right' },
  { value: 'left-sidebar', label: 'Left' },
];

const CONTAINER_OPTIONS: Array<{ value: ContentContainerMode; label: string }> = [
  { value: 'normal', label: 'Normal' },
  { value: 'narrow', label: 'Narrow' },
  { value: 'full-width', label: 'Full Width' },
];

export function KadenceArchitectureControls({
  blueprint,
  onUpdateBlueprint,
  idPrefix,
}: KadenceArchitectureControlsProps) {
  const k = resolveKadenceConfig(blueprint.ecosystem);
  const seo = resolveSeoConfig(blueprint.ecosystem);
  const cf = resolveCustomFieldsConfig(blueprint.ecosystem);
  const palette9 = deriveKadencePalette(blueprint.colors);

  const patchKadence = (patch: Partial<typeof k>) => {
    onUpdateBlueprint((prev) => ({
      ...prev,
      ecosystem: {
        ...prev.ecosystem,
        kadence: {
          ...resolveKadenceConfig(prev.ecosystem),
          ...patch,
        },
      },
    }));
  };

  const patchHeaderRow = (key: keyof typeof k.headerRows, value: boolean) => {
    onUpdateBlueprint((prev) => {
      const current = resolveKadenceConfig(prev.ecosystem);
      return {
        ...prev,
        ecosystem: {
          ...prev.ecosystem,
          kadence: {
            ...current,
            headerRows: {
              ...current.headerRows,
              [key]: value,
            },
          },
        },
      };
    });
  };

  const patchFooterRow = (key: keyof typeof k.footerRows, value: boolean) => {
    onUpdateBlueprint((prev) => {
      const current = resolveKadenceConfig(prev.ecosystem);
      return {
        ...prev,
        ecosystem: {
          ...prev.ecosystem,
          kadence: {
            ...current,
            footerRows: {
              ...current.footerRows,
              [key]: value,
            },
          },
        },
      };
    });
  };

  const patchSeo = (patch: Partial<typeof seo>) => {
    onUpdateBlueprint((prev) => ({
      ...prev,
      ecosystem: {
        ...prev.ecosystem,
        seo: {
          ...resolveSeoConfig(prev.ecosystem),
          ...patch,
        },
      },
    }));
  };

  const patchCf = (patch: Partial<typeof cf>) => {
    onUpdateBlueprint((prev) => ({
      ...prev,
      ecosystem: {
        ...prev.ecosystem,
        customFields: {
          ...resolveCustomFieldsConfig(prev.ecosystem),
          ...patch,
        },
      },
    }));
  };

  return (
    <div className="space-y-3">
      {/* Kadence Standalone Architecture Standards */}
      <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3">
        <div>
          <div className="text-xs font-semibold text-slate-900">
            Kadence Architecture Standards
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
            Standalone WordPress 6.7+ Kadence structure with 9-token Global Palette, 3-row Header &amp; Footer Builder, Post Settings metabox, and Hooked Elements.
          </p>
        </div>

        {/* 9-Token Global Color Palette Strip */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-700">
              Global Color Palette (9 Tokens)
            </span>
            <span className="font-mono text-[10px] text-slate-500">
              --global-palette1..9
            </span>
          </div>
          <div
            role="list"
            aria-label="Kadence 9-token global color palette preview"
            className="grid grid-cols-9 gap-1 p-1.5 rounded-lg border border-slate-200 bg-slate-50"
          >
            {KADENCE_PALETTE_LABELS.map((token, idx) => {
              const hex = palette9[token.key];
              return (
                <div
                  key={token.key}
                  role="listitem"
                  title={`${token.cssVar} (${token.name}): ${hex} — ${token.role}`}
                  className="flex flex-col items-center gap-1 min-w-0"
                >
                  <span
                    className="block w-full h-6 rounded border border-slate-900/15"
                    style={{ backgroundColor: hex }}
                    aria-label={`${token.name} ${hex}`}
                  />
                  <span className="font-mono text-[9px] text-slate-600 tabular-nums leading-none">
                    P{idx + 1}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Default Sidebar Layout */}
        <div className="space-y-1.5">
          <span className="block text-[11px] font-medium text-slate-700">Default Sidebar Layout</span>
          <div
            role="group"
            aria-label="Default sidebar layout"
            className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100"
          >
            {SIDEBAR_OPTIONS.map((opt) => {
              const active = k.defaultSidebarLayout === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => patchKadence({ defaultSidebarLayout: opt.value })}
                  className={`min-h-[34px] px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Content Container Mode */}
        <div className="space-y-1.5">
          <span className="block text-[11px] font-medium text-slate-700">Content Container</span>
          <div
            role="group"
            aria-label="Content container mode"
            className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100"
          >
            {CONTAINER_OPTIONS.map((opt) => {
              const active = k.contentContainerMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => patchKadence({ contentContainerMode: opt.value })}
                  className={`min-h-[34px] px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3-Row Header & Footer Builder Config */}
        <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-700">
          <fieldset className="space-y-1">
            <legend className="text-[11px] font-medium text-slate-700 mb-1">
              Header Builder Rows
            </legend>
            <label className="flex items-center gap-2 cursor-pointer min-h-[28px]">
              <input
                type="checkbox"
                checked={k.headerRows.topRowEnabled}
                onChange={(e) => patchHeaderRow('topRowEnabled', e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
              />
              <span>Top Row</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer min-h-[28px]">
              <input
                type="checkbox"
                checked={k.headerRows.mainRowEnabled}
                onChange={(e) => patchHeaderRow('mainRowEnabled', e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
              />
              <span>Main Row</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer min-h-[28px]">
              <input
                type="checkbox"
                checked={k.headerRows.bottomRowEnabled}
                onChange={(e) => patchHeaderRow('bottomRowEnabled', e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
              />
              <span>Bottom Row</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer min-h-[28px]">
              <input
                type="checkbox"
                checked={k.headerRows.mobileDrawerEnabled}
                onChange={(e) => patchHeaderRow('mobileDrawerEnabled', e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
              />
              <span>Mobile Drawer</span>
            </label>
          </fieldset>

          <fieldset className="space-y-1">
            <legend className="text-[11px] font-medium text-slate-700 mb-1">
              Footer Builder Rows
            </legend>
            <label className="flex items-center gap-2 cursor-pointer min-h-[28px]">
              <input
                type="checkbox"
                checked={k.footerRows.topRowEnabled}
                onChange={(e) => patchFooterRow('topRowEnabled', e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
              />
              <span>Top Row</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer min-h-[28px]">
              <input
                type="checkbox"
                checked={k.footerRows.middleRowEnabled}
                onChange={(e) => patchFooterRow('middleRowEnabled', e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
              />
              <span>Middle Row</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer min-h-[28px]">
              <input
                type="checkbox"
                checked={k.footerRows.bottomRowEnabled}
                onChange={(e) => patchFooterRow('bottomRowEnabled', e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
              />
              <span>Bottom Row</span>
            </label>
          </fieldset>
        </div>

        {/* Font Delivery Mode */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <label
            htmlFor={`${idPrefix}-font-delivery`}
            className="text-xs font-medium text-slate-700"
          >
            Font Delivery
          </label>
          <select
            id={`${idPrefix}-font-delivery`}
            value={k.fontDelivery}
            onChange={(e) => patchKadence({ fontDelivery: e.target.value as FontDeliveryStrategy })}
            className="min-h-[36px] max-w-[190px] rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900"
          >
            <option value="local-library">Local Font Library</option>
            <option value="google-fonts">Google Fonts (Swap)</option>
            <option value="system-stack">System Stack Only</option>
          </select>
        </div>

        {/* Core Kadence Module Toggles */}
        <div className="pt-2 border-t border-slate-100 space-y-1 text-xs text-slate-700">
          <label className="flex items-center gap-2 cursor-pointer min-h-[30px]">
            <input
              type="checkbox"
              checked={k.modularComponents}
              onChange={(e) => patchKadence({ modularComponents: e.target.checked })}
              className="w-4 h-4 rounded border-slate-300 text-blue-600"
            />
            <span>Modular inc/components/ hooks</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer min-h-[30px]">
            <input
              type="checkbox"
              checked={k.dynamicStyles}
              onChange={(e) => patchKadence({ dynamicStyles: e.target.checked })}
              className="w-4 h-4 rounded border-slate-300 text-blue-600"
            />
            <span>Dynamic 9-token palette &amp; CSS compiler</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer min-h-[30px]">
            <input
              type="checkbox"
              checked={k.postSettingsMetabox}
              onChange={(e) => patchKadence({ postSettingsMetabox: e.target.checked })}
              className="w-4 h-4 rounded border-slate-300 text-blue-600"
            />
            <span>Post &amp; Page Layout Settings metabox</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer min-h-[30px]">
            <input
              type="checkbox"
              checked={k.hookedElements}
              onChange={(e) => patchKadence({ hookedElements: e.target.checked })}
              className="w-4 h-4 rounded border-slate-300 text-blue-600"
            />
            <span>Kadence Hooked Elements engine</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer min-h-[30px]">
            <input
              type="checkbox"
              checked={k.zeroJqueryAssets}
              onChange={(e) => patchKadence({ zeroJqueryAssets: e.target.checked })}
              className="w-4 h-4 rounded border-slate-300 text-blue-600"
            />
            <span>Zero-jQuery deferred scripts</span>
          </label>
        </div>
      </div>

      {/* SEO & Dynamic Custom Field Bridges (Yoast/Rank Math, ACF/Meta Box) */}
      <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2.5">
        <div className="text-xs font-semibold text-slate-900">
          SEO &amp; Dynamic Field Bridges
        </div>

        {/* Yoast SEO & Rank Math */}
        <div className="space-y-1.5">
          <label className="flex items-start gap-2 cursor-pointer text-xs text-slate-800 font-medium">
            <input
              type="checkbox"
              checked={seo.enabled}
              onChange={(e) => patchSeo({ enabled: e.target.checked })}
              className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-600 shrink-0"
            />
            <span>Yoast SEO &amp; Rank Math Bridge</span>
          </label>
          {seo.enabled && (
            <div className="pl-6 space-y-1 text-xs text-slate-600">
              <label className="flex items-center gap-2 cursor-pointer min-h-[26px]">
                <input
                  type="checkbox"
                  checked={seo.renderBreadcrumbs}
                  onChange={(e) => patchSeo({ renderBreadcrumbs: e.target.checked })}
                  className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
                />
                <span>Render breadcrumbs on interior pages</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer min-h-[26px]">
                <input
                  type="checkbox"
                  checked={seo.deduplicateSchema}
                  onChange={(e) => patchSeo({ deduplicateSchema: e.target.checked })}
                  className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
                />
                <span>Auto de-duplicate theme schema</span>
              </label>
            </div>
          )}
        </div>

        {/* ACF & Meta Box */}
        <div className="pt-2 border-t border-slate-100 space-y-1.5">
          <label className="flex items-start gap-2 cursor-pointer text-xs text-slate-800 font-medium">
            <input
              type="checkbox"
              checked={cf.enabled}
              onChange={(e) => patchCf({ enabled: e.target.checked })}
              className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-600 shrink-0"
            />
            <span>ACF &amp; Meta Box (Dynamic CPTs)</span>
          </label>
          {cf.enabled && (
            <label className="flex items-center gap-2 pl-6 text-xs text-slate-600 cursor-pointer min-h-[26px]">
              <input
                type="checkbox"
                checked={cf.registerCptHooks}
                onChange={(e) => patchCf({ registerCptHooks: e.target.checked })}
                className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
              />
              <span>Register CPT layout hooks &amp; field helpers</span>
            </label>
          )}
        </div>
      </div>
    </div>
  );
}
