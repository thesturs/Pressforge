import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  LayoutGrid,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import type {
  CopyrightDateFormat,
  FooterWidgetColumn,
  FooterWidgetItem,
  FooterWidgetType,
  HeaderWidgetItem,
  HeaderWidgetType,
  HeaderWidgetZone,
  ThemeChromeConfig,
} from '../types/theme';
import {
  buildCopyrightShortcodeTemplate,
  buildDefaultFooterWidgets,
  buildDefaultHeaderWidgets,
  clampFooterWidgetsToColumns,
  COPYRIGHT_DATE_FORMATS,
  COPYRIGHT_SHORTCODE_TOKENS,
  createFooterWidget,
  createHeaderWidget,
  evaluateDynamicWidgetShortcodes,
  FOOTER_WIDGET_CATALOG,
  FOOTER_WIDGET_PRESETS,
  HEADER_WIDGET_CATALOG,
  HEADER_WIDGET_PRESETS,
  HEADER_WIDGET_ZONES,
  moveFooterWidgetToColumn,
  moveHeaderWidgetToZone,
  reorderFooterWidgetInColumn,
  reorderHeaderWidgetInZone,
  syncChromeFlagsWithWidgets,
} from '../utils/chromeWidgets';

interface ChromeWidgetBuilderProps {
  variant?: 'compact' | 'studio';
  chrome: ThemeChromeConfig;
  navItems: string[];
  siteName?: string;
  darkModeEnabled: boolean;
  onChangeChrome: (updater: (prev: ThemeChromeConfig) => ThemeChromeConfig) => void;
  onOpenFullBuilder?: () => void;
}

type BuilderArea = 'header' | 'footer';

export function ChromeWidgetBuilder({
  variant = 'compact',
  chrome,
  navItems,
  siteName = 'Your Site',
  darkModeEnabled,
  onChangeChrome,
  onOpenFullBuilder,
}: ChromeWidgetBuilderProps) {
  const [activeArea, setActiveArea] = useState<BuilderArea>('header');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAddPicker, setShowAddPicker] = useState(false);
  const [addHeaderZone, setAddHeaderZone] = useState<HeaderWidgetZone>('right');
  const [addFooterCol, setAddFooterCol] = useState<FooterWidgetColumn>(1);

  const isStudio = variant === 'studio';

  const headerWidgets = useMemo(
    () =>
      chrome.headerWidgets && chrome.headerWidgets.length > 0
        ? chrome.headerWidgets
        : buildDefaultHeaderWidgets(chrome, navItems, darkModeEnabled && Boolean(chrome.showHeaderDarkToggle)),
    [chrome, navItems, darkModeEnabled],
  );

  const footerWidgets = useMemo(
    () =>
      chrome.footerWidgets && chrome.footerWidgets.length > 0
        ? clampFooterWidgetsToColumns(chrome.footerWidgets, chrome.footerColumns)
        : buildDefaultFooterWidgets(chrome, navItems),
    [chrome, navItems],
  );

  const enabledHeaderCount = headerWidgets.filter((w) => w.enabled).length;
  const enabledFooterCount = footerWidgets.filter((w) => w.enabled).length;

  const commitHeaderWidgets = (
    nextWidgets: HeaderWidgetItem[],
    extraChrome?: Partial<ThemeChromeConfig>,
  ) => {
    onChangeChrome((prev) =>
      syncChromeFlagsWithWidgets({
        ...prev,
        ...extraChrome,
        headerWidgets: nextWidgets,
      }),
    );
  };

  const commitFooterWidgets = (
    nextWidgets: FooterWidgetItem[],
    extraChrome?: Partial<ThemeChromeConfig>,
  ) => {
    onChangeChrome((prev) => {
      const cols = extraChrome?.footerColumns ?? prev.footerColumns;
      return syncChromeFlagsWithWidgets({
        ...prev,
        ...extraChrome,
        footerColumns: cols,
        footerWidgets: clampFooterWidgetsToColumns(nextWidgets, cols),
      });
    });
  };

  const handleAddHeaderWidget = (type: HeaderWidgetType) => {
    if (headerWidgets.length >= 10) return;
    const created = createHeaderWidget(type, addHeaderZone, headerWidgets, navItems);
    commitHeaderWidgets([...headerWidgets, created]);
    setExpandedId(created.id);
    setShowAddPicker(false);
  };

  const handleAddFooterWidget = (type: FooterWidgetType) => {
    if (footerWidgets.length >= 12) return;
    const safeCol = Math.min(chrome.footerColumns, Math.max(1, addFooterCol)) as FooterWidgetColumn;
    const created = createFooterWidget(type, safeCol, footerWidgets, navItems);
    commitFooterWidgets([...footerWidgets, created]);
    setExpandedId(created.id);
    setShowAddPicker(false);
  };

  const updateHeaderWidget = (id: string, patch: Partial<HeaderWidgetItem>) => {
    commitHeaderWidgets(
      headerWidgets.map((w) => (w.id === id ? { ...w, ...patch } : w)),
    );
  };

  const updateFooterWidget = (id: string, patch: Partial<FooterWidgetItem>) => {
    commitFooterWidgets(
      footerWidgets.map((w) => (w.id === id ? { ...w, ...patch } : w)),
    );
  };

  const handleRemoveHeaderWidget = (id: string) => {
    const remaining = headerWidgets.filter((w) => w.id !== id);
    if (remaining.length === 0) return;
    commitHeaderWidgets(remaining);
    if (expandedId === id) setExpandedId(null);
  };

  const handleRemoveFooterWidget = (id: string) => {
    const remaining = footerWidgets.filter((w) => w.id !== id);
    if (remaining.length === 0) return;
    commitFooterWidgets(remaining);
    if (expandedId === id) setExpandedId(null);
  };

  const handleResetArea = () => {
    if (activeArea === 'header') {
      const defaults = buildDefaultHeaderWidgets(chrome, navItems, darkModeEnabled && Boolean(chrome.showHeaderDarkToggle));
      commitHeaderWidgets(defaults);
    } else {
      const defaults = buildDefaultFooterWidgets(chrome, navItems);
      commitFooterWidgets(defaults);
    }
    setExpandedId(null);
  };

  const footerColNumbers = Array.from(
    { length: chrome.footerColumns },
    (_, i) => (i + 1) as FooterWidgetColumn,
  );

  const getHeaderMeta = (type: HeaderWidgetType) =>
    HEADER_WIDGET_CATALOG.find((m) => m.type === type)!;
  const getFooterMeta = (type: FooterWidgetType) =>
    FOOTER_WIDGET_CATALOG.find((m) => m.type === type)!;

  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white ${isStudio ? 'p-5 space-y-5' : 'p-3.5 space-y-3.5'}`}
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <LayoutGrid className="w-4 h-4 text-slate-700 shrink-0" aria-hidden="true" />
            <h3 className="text-xs font-semibold text-slate-900">
              Navigation &amp; Footer Widgets
            </h3>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            100% widget-driven WordPress header &amp; footer—auto-seeded as editable Block widgets on activation, including dynamic copyright &amp; date shortcodes.
          </p>
        </div>

        {!isStudio && onOpenFullBuilder && (
          <button
            type="button"
            onClick={onOpenFullBuilder}
            className="text-[11px] font-semibold text-blue-700 hover:text-blue-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Full Studio &rarr;
          </button>
        )}
      </div>

      {/* Area Switcher: Navigation vs Footer */}
      <div
        role="tablist"
        aria-label="Widget builder area"
        className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 border border-slate-200/80"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeArea === 'header'}
          onClick={() => {
            setActiveArea('header');
            setShowAddPicker(false);
          }}
          className={`min-h-[36px] px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            activeArea === 'header'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Navigation{' '}
          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
            ({enabledHeaderCount})
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeArea === 'footer'}
          onClick={() => {
            setActiveArea('footer');
            setShowAddPicker(false);
          }}
          className={`min-h-[36px] px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            activeArea === 'footer'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Footer{' '}
          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
            ({enabledFooterCount})
          </span>
        </button>
      </div>

      {/* ========================= NAVIGATION WIDGETS ========================= */}
      {activeArea === 'header' && (
        <div className="space-y-3.5">
          {/* Quick Presets + Add/Reset Controls */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-600">
                Header Widget Presets
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleResetArea}
                  className="min-h-[32px] px-2.5 py-1 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-600 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddPicker((v) => !v)}
                  disabled={headerWidgets.length >= 10}
                  className="min-h-[32px] px-2.5 py-1 inline-flex items-center gap-1 rounded-md bg-slate-900 hover:bg-slate-800 disabled:opacity-45 text-white text-[11px] font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add Header Widget</span>
                </button>
              </div>
            </div>

            <div className={`grid ${isStudio ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2'} gap-1.5`}>
              {HEADER_WIDGET_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    commitHeaderWidgets(preset.build(navItems), {
                      headerLayout: preset.headerLayout,
                    });
                    setExpandedId(null);
                  }}
                  className="min-h-[38px] px-2.5 py-1.5 text-left rounded-lg border border-slate-200 bg-slate-50/70 hover:border-slate-300 hover:bg-slate-100/80 transition-colors cursor-pointer"
                >
                  <div className="text-[11px] font-semibold text-slate-900 truncate">
                    {preset.label}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">{preset.description}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Add Header Widget Drawer */}
          {showAddPicker && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  Insert Navigation Widget
                </span>
                <div className="flex items-center gap-1.5">
                  <label htmlFor={`add-hdr-zone-${variant}`} className="text-[11px] text-slate-600">
                    Target zone:
                  </label>
                  <select
                    id={`add-hdr-zone-${variant}`}
                    value={addHeaderZone}
                    onChange={(e) => setAddHeaderZone(e.target.value as HeaderWidgetZone)}
                    className="min-h-[30px] px-2 py-0.5 rounded border border-slate-300 bg-white text-xs text-slate-900"
                  >
                    {HEADER_WIDGET_ZONES.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className={`grid ${isStudio ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-1'} gap-1.5`}>
                {HEADER_WIDGET_CATALOG.map((meta) => (
                  <button
                    key={meta.type}
                    type="button"
                    onClick={() => handleAddHeaderWidget(meta.type)}
                    className="min-h-[40px] px-2.5 py-2 text-left rounded-md border border-slate-200 bg-white hover:border-blue-500 hover:bg-blue-50/40 transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-slate-900">{meta.name}</div>
                    <div className="text-[11px] text-slate-500">{meta.shortDesc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 3 Visual Header Zones */}
          <div className={`grid grid-cols-1 ${isStudio ? 'lg:grid-cols-3' : ''} gap-3`}>
            {HEADER_WIDGET_ZONES.map((zone) => {
              const zoneWidgets = headerWidgets.filter((w) => w.zone === zone.id);
              return (
                <div
                  key={zone.id}
                  className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200/80">
                    <div>
                      <div className="text-xs font-semibold text-slate-800">{zone.label}</div>
                      <div className="font-mono text-[10px] text-slate-400">
                        header-{zone.id}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAddHeaderZone(zone.id);
                        setShowAddPicker(true);
                      }}
                      aria-label={`Add widget to ${zone.label}`}
                      className="min-w-[30px] min-h-[30px] inline-flex items-center justify-center rounded border border-slate-200 bg-white hover:border-slate-300 text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {zoneWidgets.length === 0 ? (
                    <p className="text-[11px] text-slate-400 py-2 text-center">
                      No widgets assigned
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {zoneWidgets.map((widget, idxInZone) => {
                        const meta = getHeaderMeta(widget.type);
                        const isExpanded = expandedId === widget.id;
                        return (
                          <div
                            key={widget.id}
                            className={`rounded-lg border transition-colors ${
                              widget.enabled
                                ? 'border-slate-200 bg-white'
                                : 'border-slate-200/70 bg-slate-100/70 opacity-70'
                            }`}
                          >
                            <div className="px-2.5 py-2 flex items-center justify-between gap-1.5">
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-semibold text-slate-900 truncate">
                                  {widget.label && widget.type !== 'search'
                                    ? `${meta.name}: ${widget.label}`
                                    : meta.name}
                                </div>
                                <div className="text-[10px] text-slate-500 truncate">
                                  {meta.wpWidgetRole}
                                </div>
                              </div>

                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateHeaderWidget(widget.id, { enabled: !widget.enabled })
                                  }
                                  aria-label={`${widget.enabled ? 'Hide' : 'Show'} ${meta.name}`}
                                  className="min-w-[28px] min-h-[28px] inline-flex items-center justify-center rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                                >
                                  {widget.enabled ? (
                                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                  ) : (
                                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={idxInZone === 0}
                                  onClick={() =>
                                    commitHeaderWidgets(
                                      reorderHeaderWidgetInZone(headerWidgets, widget.id, 'up'),
                                    )
                                  }
                                  aria-label={`Move ${meta.name} up`}
                                  className="min-w-[26px] min-h-[28px] inline-flex items-center justify-center rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowUp className="w-3 h-3" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idxInZone === zoneWidgets.length - 1}
                                  onClick={() =>
                                    commitHeaderWidgets(
                                      reorderHeaderWidgetInZone(headerWidgets, widget.id, 'down'),
                                    )
                                  }
                                  aria-label={`Move ${meta.name} down`}
                                  className="min-w-[26px] min-h-[28px] inline-flex items-center justify-center rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowDown className="w-3 h-3" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedId(isExpanded ? null : widget.id)
                                  }
                                  aria-expanded={isExpanded}
                                  aria-label={`Configure ${meta.name}`}
                                  className="min-w-[28px] min-h-[28px] inline-flex items-center justify-center rounded text-slate-600 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
                                >
                                  {isExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                                  ) : (
                                    <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={headerWidgets.length <= 1}
                                  onClick={() => handleRemoveHeaderWidget(widget.id)}
                                  aria-label={`Remove ${meta.name}`}
                                  className="min-w-[28px] min-h-[28px] inline-flex items-center justify-center rounded text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </div>

                            {/* Expanded Header Widget Settings */}
                            {isExpanded && (
                              <div className="px-2.5 pb-2.5 pt-2 border-t border-slate-100 space-y-2.5 text-xs">
                                {/* Zone Move Control */}
                                <div className="space-y-1">
                                  <span className="text-[11px] font-medium text-slate-600 block">
                                    Header Zone
                                  </span>
                                  <div className="grid grid-cols-3 gap-1">
                                    {HEADER_WIDGET_ZONES.map((z) => (
                                      <button
                                        key={z.id}
                                        type="button"
                                        aria-pressed={widget.zone === z.id}
                                        onClick={() =>
                                          commitHeaderWidgets(
                                            moveHeaderWidgetToZone(headerWidgets, widget.id, z.id),
                                          )
                                        }
                                        className={`min-h-[30px] rounded border text-[11px] font-medium cursor-pointer ${
                                          widget.zone === z.id
                                            ? 'border-blue-600 bg-blue-50 text-blue-800'
                                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                                        }`}
                                      >
                                        {z.id.charAt(0).toUpperCase() + z.id.slice(1)}
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                {widget.type === 'nav-menu' && (
                                  <>
                                    <div className="space-y-1">
                                      <label
                                        htmlFor={`hdr-nav-style-${widget.id}`}
                                        className="text-[11px] font-medium text-slate-600 block"
                                      >
                                        Link Style
                                      </label>
                                      <select
                                        id={`hdr-nav-style-${widget.id}`}
                                        value={widget.styleVariant || 'inline'}
                                        onChange={(e) =>
                                          updateHeaderWidget(widget.id, {
                                            styleVariant: e.target.value as 'inline' | 'underline',
                                          })
                                        }
                                        className="w-full min-h-[34px] px-2 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                      >
                                        <option value="inline">Clean Inline Links</option>
                                        <option value="underline">Underline Hover Accent</option>
                                      </select>
                                    </div>
                                    <div className="space-y-1">
                                      <label
                                        htmlFor={`hdr-nav-items-${widget.id}`}
                                        className="text-[11px] font-medium text-slate-600 block"
                                      >
                                        Menu Items (comma-separated)
                                      </label>
                                      <input
                                        id={`hdr-nav-items-${widget.id}`}
                                        type="text"
                                        value={(widget.items ?? navItems).join(', ')}
                                        onChange={(e) =>
                                          updateHeaderWidget(widget.id, {
                                            items: e.target.value
                                              .split(',')
                                              .map((s) => s.trim())
                                              .filter(Boolean)
                                              .slice(0, 6),
                                          })
                                        }
                                        className="w-full min-h-[34px] px-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                      />
                                    </div>
                                  </>
                                )}

                                {widget.type === 'cta-button' && (
                                  <>
                                    <div className="space-y-1">
                                      <label
                                        htmlFor={`hdr-cta-label-${widget.id}`}
                                        className="text-[11px] font-medium text-slate-600 block"
                                      >
                                        Button Label
                                      </label>
                                      <input
                                        id={`hdr-cta-label-${widget.id}`}
                                        type="text"
                                        value={widget.label || ''}
                                        onChange={(e) =>
                                          updateHeaderWidget(widget.id, { label: e.target.value })
                                        }
                                        placeholder="Get Started"
                                        className="w-full min-h-[34px] px-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                      />
                                    </div>
                                    <div className="space-y-1">
                                      <label
                                        htmlFor={`hdr-cta-url-${widget.id}`}
                                        className="text-[11px] font-medium text-slate-600 block"
                                      >
                                        Destination URL
                                      </label>
                                      <input
                                        id={`hdr-cta-url-${widget.id}`}
                                        type="text"
                                        value={widget.url || '#contact'}
                                        onChange={(e) =>
                                          updateHeaderWidget(widget.id, { url: e.target.value })
                                        }
                                        placeholder="#contact or /pricing"
                                        className="w-full min-h-[34px] px-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900 font-mono"
                                      />
                                    </div>
                                    <div className="space-y-1">
                                      <label
                                        htmlFor={`hdr-cta-variant-${widget.id}`}
                                        className="text-[11px] font-medium text-slate-600 block"
                                      >
                                        Button Style
                                      </label>
                                      <select
                                        id={`hdr-cta-variant-${widget.id}`}
                                        value={widget.styleVariant || 'primary'}
                                        onChange={(e) =>
                                          updateHeaderWidget(widget.id, {
                                            styleVariant: e.target.value as 'primary' | 'outline',
                                          })
                                        }
                                        className="w-full min-h-[34px] px-2 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                      >
                                        <option value="primary">Primary Solid</option>
                                        <option value="outline">Minimal Outline</option>
                                      </select>
                                    </div>
                                  </>
                                )}

                                {widget.type === 'search' && (
                                  <>
                                    <div className="space-y-1">
                                      <label
                                        htmlFor={`hdr-search-mode-${widget.id}`}
                                        className="text-[11px] font-medium text-slate-600 block"
                                      >
                                        Display Style
                                      </label>
                                      <select
                                        id={`hdr-search-mode-${widget.id}`}
                                        value={widget.styleVariant === 'inline' ? 'inline' : 'outline'}
                                        onChange={(e) =>
                                          updateHeaderWidget(widget.id, {
                                            styleVariant: e.target.value as 'outline' | 'inline',
                                          })
                                        }
                                        className="w-full min-h-[34px] px-2 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                      >
                                        <option value="outline">Expandable Drawer Button</option>
                                        <option value="inline">Inline Search Input</option>
                                      </select>
                                    </div>
                                    <div className="space-y-1">
                                      <label
                                        htmlFor={`hdr-search-ph-${widget.id}`}
                                        className="text-[11px] font-medium text-slate-600 block"
                                      >
                                        Search Placeholder
                                      </label>
                                      <input
                                        id={`hdr-search-ph-${widget.id}`}
                                        type="text"
                                        value={widget.placeholder || 'Search site...'}
                                        onChange={(e) =>
                                          updateHeaderWidget(widget.id, {
                                            placeholder: e.target.value,
                                          })
                                        }
                                        className="w-full min-h-[34px] px-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                      />
                                    </div>
                                  </>
                                )}

                                {widget.type === 'cart' && (
                                  <div className="space-y-1">
                                    <label
                                      htmlFor={`hdr-cart-label-${widget.id}`}
                                      className="text-[11px] font-medium text-slate-600 block"
                                    >
                                      Cart Label
                                    </label>
                                    <input
                                      id={`hdr-cart-label-${widget.id}`}
                                      type="text"
                                      value={widget.label || 'Cart'}
                                      onChange={(e) =>
                                        updateHeaderWidget(widget.id, { label: e.target.value })
                                      }
                                      className="w-full min-h-[34px] px-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                    />
                                  </div>
                                )}

                                {widget.type === 'social-links' && (
                                  <div className="space-y-1">
                                    <label
                                      htmlFor={`hdr-social-${widget.id}`}
                                      className="text-[11px] font-medium text-slate-600 block"
                                    >
                                      Social Networks (comma-separated)
                                    </label>
                                    <input
                                      id={`hdr-social-${widget.id}`}
                                      type="text"
                                      value={(widget.items ?? ['Instagram', 'LinkedIn', 'X']).join(', ')}
                                      onChange={(e) =>
                                        updateHeaderWidget(widget.id, {
                                          items: e.target.value
                                            .split(',')
                                            .map((s) => s.trim())
                                            .filter(Boolean)
                                            .slice(0, 5),
                                        })
                                      }
                                      className="w-full min-h-[34px] px-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                    />
                                  </div>
                                )}

                                {widget.type === 'contact-info' && (
                                  <>
                                    <div className="space-y-1">
                                      <label
                                        htmlFor={`hdr-contact-label-${widget.id}`}
                                        className="text-[11px] font-medium text-slate-600 block"
                                      >
                                        Contact Text
                                      </label>
                                      <input
                                        id={`hdr-contact-label-${widget.id}`}
                                        type="text"
                                        value={widget.label || ''}
                                        onChange={(e) =>
                                          updateHeaderWidget(widget.id, { label: e.target.value })
                                        }
                                        className="w-full min-h-[34px] px-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                      />
                                    </div>
                                    <div className="space-y-1">
                                      <label
                                        htmlFor={`hdr-contact-url-${widget.id}`}
                                        className="text-[11px] font-medium text-slate-600 block"
                                      >
                                        Link URL (mailto: / tel: / #)
                                      </label>
                                      <input
                                        id={`hdr-contact-url-${widget.id}`}
                                        type="text"
                                        value={widget.url || '#contact'}
                                        onChange={(e) =>
                                          updateHeaderWidget(widget.id, { url: e.target.value })
                                        }
                                        className="w-full min-h-[34px] px-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900 font-mono"
                                      />
                                    </div>
                                  </>
                                )}

                                {widget.type === 'announcement' && (
                                  <>
                                    <div className="space-y-1">
                                      <label
                                        htmlFor={`hdr-announce-label-${widget.id}`}
                                        className="text-[11px] font-medium text-slate-600 block"
                                      >
                                        Announcement Text (supports [pf_date] &amp; [pf_year])
                                      </label>
                                      <input
                                        id={`hdr-announce-label-${widget.id}`}
                                        type="text"
                                        value={widget.label || ''}
                                        onChange={(e) =>
                                          updateHeaderWidget(widget.id, { label: e.target.value })
                                        }
                                        placeholder="Now booking projects · [pf_date format='M j, Y']"
                                        className="w-full min-h-[34px] px-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                      />
                                    </div>
                                    <div className="space-y-1">
                                      <label
                                        htmlFor={`hdr-announce-url-${widget.id}`}
                                        className="text-[11px] font-medium text-slate-600 block"
                                      >
                                        Optional Link URL
                                      </label>
                                      <input
                                        id={`hdr-announce-url-${widget.id}`}
                                        type="text"
                                        value={widget.url || ''}
                                        onChange={(e) =>
                                          updateHeaderWidget(widget.id, { url: e.target.value })
                                        }
                                        placeholder="#contact or /announcements"
                                        className="w-full min-h-[34px] px-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900 font-mono"
                                      />
                                    </div>
                                  </>
                                )}

                                {widget.type === 'custom-slot' && (
                                  <>
                                    <div className="space-y-1">
                                      <label
                                        htmlFor={`hdr-slot-label-${widget.id}`}
                                        className="text-[11px] font-medium text-slate-600 block"
                                      >
                                        Display Text
                                      </label>
                                      <input
                                        id={`hdr-slot-label-${widget.id}`}
                                        type="text"
                                        value={widget.label || ''}
                                        onChange={(e) =>
                                          updateHeaderWidget(widget.id, { label: e.target.value })
                                        }
                                        className="w-full min-h-[34px] px-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                      />
                                    </div>
                                    <div className="space-y-1">
                                      <label
                                        htmlFor={`hdr-slot-sc-${widget.id}`}
                                        className="text-[11px] font-medium text-slate-600 block"
                                      >
                                        WordPress Shortcode (optional)
                                      </label>
                                      <input
                                        id={`hdr-slot-sc-${widget.id}`}
                                        type="text"
                                        value={widget.shortcode || ''}
                                        onChange={(e) =>
                                          updateHeaderWidget(widget.id, {
                                            shortcode: e.target.value,
                                          })
                                        }
                                        placeholder="[custom_header_widget]"
                                        className="w-full min-h-[34px] px-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900 font-mono"
                                      />
                                    </div>
                                  </>
                                )}

                                {(widget.type === 'brand' || widget.type === 'dark-toggle') && (
                                  <p className="text-[11px] text-slate-500">
                                    {widget.type === 'brand'
                                      ? 'Displays your uploaded Brand Logo or WordPress Site Title automatically.'
                                      : 'Switches Light and Dark CSS variable tokens with localStorage persistence.'}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================= FOOTER WIDGETS ========================= */}
      {activeArea === 'footer' && (
        <div className="space-y-3.5">
          {/* Column Count + Quick Presets + Add/Reset */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-600">Columns:</span>
                <div className="inline-flex items-center gap-1">
                  {([2, 3, 4] as const).map((cols) => (
                    <button
                      key={cols}
                      type="button"
                      aria-pressed={chrome.footerColumns === cols}
                      onClick={() => commitFooterWidgets(footerWidgets, { footerColumns: cols })}
                      className={`min-h-[30px] px-2.5 rounded border text-xs font-mono font-semibold tabular-nums cursor-pointer ${
                        chrome.footerColumns === cols
                          ? 'border-blue-600 bg-blue-50 text-blue-900'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {cols}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleResetArea}
                  className="min-h-[32px] px-2.5 py-1 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-600 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddPicker((v) => !v)}
                  disabled={footerWidgets.length >= 12}
                  className="min-h-[32px] px-2.5 py-1 inline-flex items-center gap-1 rounded-md bg-slate-900 hover:bg-slate-800 disabled:opacity-45 text-white text-[11px] font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add Footer Widget</span>
                </button>
              </div>
            </div>

            <div className={`grid ${isStudio ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2'} gap-1.5`}>
              {FOOTER_WIDGET_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    commitFooterWidgets(preset.build(navItems), {
                      footerColumns: preset.footerColumns,
                    });
                    setExpandedId(null);
                  }}
                  className="min-h-[38px] px-2.5 py-1.5 text-left rounded-lg border border-slate-200 bg-slate-50/70 hover:border-slate-300 hover:bg-slate-100/80 transition-colors cursor-pointer"
                >
                  <div className="text-[11px] font-semibold text-slate-900 truncate">
                    {preset.label}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">{preset.description}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Add Footer Widget Drawer */}
          {showAddPicker && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">Insert Footer Widget</span>
                <div className="flex items-center gap-1.5">
                  <label htmlFor={`add-ftr-col-${variant}`} className="text-[11px] text-slate-600">
                    Target column:
                  </label>
                  <select
                    id={`add-ftr-col-${variant}`}
                    value={Math.min(chrome.footerColumns, addFooterCol)}
                    onChange={(e) => setAddFooterCol(Number(e.target.value) as FooterWidgetColumn)}
                    className="min-h-[30px] px-2 py-0.5 rounded border border-slate-300 bg-white text-xs text-slate-900"
                  >
                    {footerColNumbers.map((col) => (
                      <option key={col} value={col}>
                        Column {col} (footer-{col})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className={`grid ${isStudio ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-1'} gap-1.5`}>
                {FOOTER_WIDGET_CATALOG.map((meta) => (
                  <button
                    key={meta.type}
                    type="button"
                    onClick={() => handleAddFooterWidget(meta.type)}
                    className="min-h-[40px] px-2.5 py-2 text-left rounded-md border border-slate-200 bg-white hover:border-blue-500 hover:bg-blue-50/40 transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-slate-900">{meta.name}</div>
                    <div className="text-[11px] text-slate-500">{meta.shortDesc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Footer Column Slots */}
          <div
            className={`grid grid-cols-1 ${
              isStudio
                ? chrome.footerColumns === 2
                  ? 'md:grid-cols-2'
                  : 'md:grid-cols-2'
                : ''
            } gap-3`}
          >
            {footerColNumbers.map((col) => {
              const colWidgets = footerWidgets.filter((w) => w.column === col);
              return (
                <div
                  key={col}
                  className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200/80">
                    <div>
                      <div className="text-xs font-semibold text-slate-800">Column {col}</div>
                      <div className="font-mono text-[10px] text-slate-400">footer-{col}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAddFooterCol(col);
                        setShowAddPicker(true);
                      }}
                      aria-label={`Add widget to Footer Column ${col}`}
                      className="min-w-[30px] min-h-[30px] inline-flex items-center justify-center rounded border border-slate-200 bg-white hover:border-slate-300 text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {colWidgets.length === 0 ? (
                    <p className="text-[11px] text-slate-400 py-2 text-center">
                      Empty widget area
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {colWidgets.map((widget, idxInCol) => {
                        const meta = getFooterMeta(widget.type);
                        const isExpanded = expandedId === widget.id;
                        return (
                          <div
                            key={widget.id}
                            className={`rounded-lg border transition-colors ${
                              widget.enabled
                                ? 'border-slate-200 bg-white'
                                : 'border-slate-200/70 bg-slate-100/70 opacity-70'
                            }`}
                          >
                            <div className="px-2.5 py-2 flex items-center justify-between gap-1.5">
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-semibold text-slate-900 truncate">
                                  {widget.title || meta.name}
                                </div>
                                <div className="text-[10px] text-slate-500 truncate">
                                  {meta.name}
                                </div>
                              </div>

                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateFooterWidget(widget.id, { enabled: !widget.enabled })
                                  }
                                  aria-label={`${widget.enabled ? 'Hide' : 'Show'} ${widget.title || meta.name}`}
                                  className="min-w-[28px] min-h-[28px] inline-flex items-center justify-center rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                                >
                                  {widget.enabled ? (
                                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                  ) : (
                                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={idxInCol === 0}
                                  onClick={() =>
                                    commitFooterWidgets(
                                      reorderFooterWidgetInColumn(footerWidgets, widget.id, 'up'),
                                    )
                                  }
                                  aria-label={`Move ${widget.title || meta.name} up`}
                                  className="min-w-[26px] min-h-[28px] inline-flex items-center justify-center rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowUp className="w-3 h-3" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idxInCol === colWidgets.length - 1}
                                  onClick={() =>
                                    commitFooterWidgets(
                                      reorderFooterWidgetInColumn(footerWidgets, widget.id, 'down'),
                                    )
                                  }
                                  aria-label={`Move ${widget.title || meta.name} down`}
                                  className="min-w-[26px] min-h-[28px] inline-flex items-center justify-center rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowDown className="w-3 h-3" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedId(isExpanded ? null : widget.id)
                                  }
                                  aria-expanded={isExpanded}
                                  aria-label={`Configure ${widget.title || meta.name}`}
                                  className="min-w-[28px] min-h-[28px] inline-flex items-center justify-center rounded text-slate-600 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
                                >
                                  {isExpanded ? (
                                    <ChevronDown className="w-3.5 h-3.5 rotate-180" aria-hidden="true" />
                                  ) : (
                                    <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={footerWidgets.length <= 1}
                                  onClick={() => handleRemoveFooterWidget(widget.id)}
                                  aria-label={`Remove ${widget.title || meta.name}`}
                                  className="min-w-[28px] min-h-[28px] inline-flex items-center justify-center rounded text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </div>

                            {/* Expanded Footer Widget Settings */}
                            {isExpanded && (
                              <div className="px-2.5 pb-2.5 pt-2 border-t border-slate-100 space-y-2.5 text-xs">
                                {/* Move Column */}
                                <div className="space-y-1">
                                  <span className="text-[11px] font-medium text-slate-600 block">
                                    Footer Column
                                  </span>
                                  <div className="flex flex-wrap gap-1">
                                    {footerColNumbers.map((targetCol) => (
                                      <button
                                        key={targetCol}
                                        type="button"
                                        aria-pressed={widget.column === targetCol}
                                        onClick={() =>
                                          commitFooterWidgets(
                                            moveFooterWidgetToColumn(
                                              footerWidgets,
                                              widget.id,
                                              targetCol,
                                            ),
                                          )
                                        }
                                        className={`min-h-[30px] px-2.5 rounded border text-[11px] font-medium cursor-pointer ${
                                          widget.column === targetCol
                                            ? 'border-blue-600 bg-blue-50 text-blue-800'
                                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                                        }`}
                                      >
                                        Col {targetCol}
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                {/* Heading Title */}
                                <div className="space-y-1">
                                  <label
                                    htmlFor={`ftr-title-${widget.id}`}
                                    className="text-[11px] font-medium text-slate-600 block"
                                  >
                                    Widget Heading
                                  </label>
                                  <input
                                    id={`ftr-title-${widget.id}`}
                                    type="text"
                                    value={widget.title}
                                    onChange={(e) =>
                                      updateFooterWidget(widget.id, { title: e.target.value })
                                    }
                                    className="w-full min-h-[34px] px-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                  />
                                </div>

                                {widget.type === 'brand-bio' && (
                                  <div className="space-y-1">
                                    <label
                                      htmlFor={`ftr-bio-${widget.id}`}
                                      className="text-[11px] font-medium text-slate-600 block"
                                    >
                                      Custom Bio Copy (optional)
                                    </label>
                                    <textarea
                                      id={`ftr-bio-${widget.id}`}
                                      rows={2}
                                      value={widget.text || ''}
                                      onChange={(e) =>
                                        updateFooterWidget(widget.id, { text: e.target.value })
                                      }
                                      placeholder="Leave blank to use default Footer Tagline"
                                      className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                    />
                                  </div>
                                )}

                                {widget.type === 'link-list' && (
                                  <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[11px] font-medium text-slate-600">
                                        Links
                                      </span>
                                      <button
                                        type="button"
                                        disabled={(widget.links?.length ?? 0) >= 8}
                                        onClick={() =>
                                          updateFooterWidget(widget.id, {
                                            links: [
                                              ...(widget.links ?? []),
                                              { label: 'New Link', url: '#contact' },
                                            ],
                                          })
                                        }
                                        className="text-[11px] font-semibold text-blue-700 hover:underline disabled:opacity-40 cursor-pointer"
                                      >
                                        + Add Link
                                      </button>
                                    </div>
                                    <div className="space-y-1.5">
                                      {(widget.links ?? []).map((link, linkIdx) => (
                                        <div
                                          key={linkIdx}
                                          className="grid grid-cols-[1fr_1fr_auto] gap-1 items-center"
                                        >
                                          <input
                                            type="text"
                                            aria-label={`Link ${linkIdx + 1} label`}
                                            value={link.label}
                                            onChange={(e) => {
                                              const nextLinks = (widget.links ?? []).map((l, i) =>
                                                i === linkIdx ? { ...l, label: e.target.value } : l,
                                              );
                                              updateFooterWidget(widget.id, { links: nextLinks });
                                            }}
                                            placeholder="Label"
                                            className="min-h-[32px] px-2 rounded border border-slate-300 bg-white text-[11px] text-slate-900"
                                          />
                                          <input
                                            type="text"
                                            aria-label={`Link ${linkIdx + 1} URL`}
                                            value={link.url}
                                            onChange={(e) => {
                                              const nextLinks = (widget.links ?? []).map((l, i) =>
                                                i === linkIdx ? { ...l, url: e.target.value } : l,
                                              );
                                              updateFooterWidget(widget.id, { links: nextLinks });
                                            }}
                                            placeholder="#section"
                                            className="min-h-[32px] px-2 rounded border border-slate-300 bg-white text-[11px] text-slate-900 font-mono"
                                          />
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const nextLinks = (widget.links ?? []).filter(
                                                (_, i) => i !== linkIdx,
                                              );
                                              updateFooterWidget(widget.id, { links: nextLinks });
                                            }}
                                            aria-label={`Delete link ${linkIdx + 1}`}
                                            className="min-w-[28px] min-h-[28px] inline-flex items-center justify-center rounded text-slate-400 hover:text-red-600 cursor-pointer"
                                          >
                                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                                          </button>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {widget.type === 'newsletter' && (
                                  <>
                                    <div className="space-y-1">
                                      <label
                                        htmlFor={`ftr-nl-text-${widget.id}`}
                                        className="text-[11px] font-medium text-slate-600 block"
                                      >
                                        Helper Copy
                                      </label>
                                      <input
                                        id={`ftr-nl-text-${widget.id}`}
                                        type="text"
                                        value={widget.text || ''}
                                        onChange={(e) =>
                                          updateFooterWidget(widget.id, { text: e.target.value })
                                        }
                                        className="w-full min-h-[34px] px-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                      />
                                    </div>
                                    <div className="grid grid-cols-2 gap-1.5">
                                      <div className="space-y-1">
                                        <label
                                          htmlFor={`ftr-nl-ph-${widget.id}`}
                                          className="text-[11px] font-medium text-slate-600 block"
                                        >
                                          Placeholder
                                        </label>
                                        <input
                                          id={`ftr-nl-ph-${widget.id}`}
                                          type="text"
                                          value={widget.placeholder || ''}
                                          onChange={(e) =>
                                            updateFooterWidget(widget.id, {
                                              placeholder: e.target.value,
                                            })
                                          }
                                          className="w-full min-h-[34px] px-2 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                        />
                                      </div>
                                      <div className="space-y-1">
                                        <label
                                          htmlFor={`ftr-nl-btn-${widget.id}`}
                                          className="text-[11px] font-medium text-slate-600 block"
                                        >
                                          Button Label
                                        </label>
                                        <input
                                          id={`ftr-nl-btn-${widget.id}`}
                                          type="text"
                                          value={widget.buttonLabel || 'Subscribe'}
                                          onChange={(e) =>
                                            updateFooterWidget(widget.id, {
                                              buttonLabel: e.target.value,
                                            })
                                          }
                                          className="w-full min-h-[34px] px-2 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                        />
                                      </div>
                                    </div>
                                  </>
                                )}

                                {widget.type === 'contact-card' && (
                                  <div className="space-y-2">
                                    <input
                                      type="email"
                                      aria-label="Contact email"
                                      value={widget.email || ''}
                                      onChange={(e) =>
                                        updateFooterWidget(widget.id, { email: e.target.value })
                                      }
                                      placeholder="hello@studio.example"
                                      className="w-full min-h-[34px] px-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                    />
                                    <input
                                      type="text"
                                      aria-label="Contact phone"
                                      value={widget.phone || ''}
                                      onChange={(e) =>
                                        updateFooterWidget(widget.id, { phone: e.target.value })
                                      }
                                      placeholder="+1 (555) 234-8900"
                                      className="w-full min-h-[34px] px-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                    />
                                    <input
                                      type="text"
                                      aria-label="Contact address"
                                      value={widget.address || ''}
                                      onChange={(e) =>
                                        updateFooterWidget(widget.id, { address: e.target.value })
                                      }
                                      placeholder="142 Harbor Way, Suite 4B"
                                      className="w-full min-h-[34px] px-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                    />
                                  </div>
                                )}

                                {widget.type === 'social-links' && (
                                  <div className="space-y-1">
                                    <label
                                      htmlFor={`ftr-social-${widget.id}`}
                                      className="text-[11px] font-medium text-slate-600 block"
                                    >
                                      Social Channels (comma-separated)
                                    </label>
                                    <input
                                      id={`ftr-social-${widget.id}`}
                                      type="text"
                                      value={(widget.socialChannels ?? ['Instagram', 'LinkedIn', 'X']).join(', ')}
                                      onChange={(e) =>
                                        updateFooterWidget(widget.id, {
                                          socialChannels: e.target.value
                                            .split(',')
                                            .map((s) => s.trim())
                                            .filter(Boolean)
                                            .slice(0, 6),
                                        })
                                      }
                                      className="w-full min-h-[34px] px-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                    />
                                  </div>
                                )}

                                {widget.type === 'cta-card' && (
                                  <div className="space-y-2">
                                    <textarea
                                      rows={2}
                                      aria-label="CTA card description"
                                      value={widget.text || ''}
                                      onChange={(e) =>
                                        updateFooterWidget(widget.id, { text: e.target.value })
                                      }
                                      placeholder="Short call-to-action summary..."
                                      className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                    />
                                    <div className="grid grid-cols-2 gap-1.5">
                                      <input
                                        type="text"
                                        aria-label="CTA button label"
                                        value={widget.buttonLabel || ''}
                                        onChange={(e) =>
                                          updateFooterWidget(widget.id, {
                                            buttonLabel: e.target.value,
                                          })
                                        }
                                        placeholder="Book Consultation"
                                        className="min-h-[34px] px-2 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                      />
                                      <input
                                        type="text"
                                        aria-label="CTA button URL"
                                        value={widget.buttonUrl || '#contact'}
                                        onChange={(e) =>
                                          updateFooterWidget(widget.id, {
                                            buttonUrl: e.target.value,
                                          })
                                        }
                                        placeholder="#contact"
                                        className="min-h-[34px] px-2 rounded border border-slate-300 bg-white text-xs text-slate-900 font-mono"
                                      />
                                    </div>
                                  </div>
                                )}

                                {widget.type === 'recent-posts' && (
                                  <div className="space-y-1">
                                    <label
                                      htmlFor={`ftr-posts-count-${widget.id}`}
                                      className="text-[11px] font-medium text-slate-600 block"
                                    >
                                      Number of Posts
                                    </label>
                                    <select
                                      id={`ftr-posts-count-${widget.id}`}
                                      value={widget.postCount ?? 3}
                                      onChange={(e) =>
                                        updateFooterWidget(widget.id, {
                                          postCount: Number(e.target.value),
                                        })
                                      }
                                      className="w-full min-h-[34px] px-2 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                    >
                                      {[1, 2, 3, 4, 5].map((n) => (
                                        <option key={n} value={n}>
                                          {n} {n === 1 ? 'post' : 'posts'}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                )}

                                {widget.type === 'copyright' && (() => {
                                  const tpl = buildCopyrightShortcodeTemplate(widget);
                                  const resolvedPrimary = evaluateDynamicWidgetShortcodes(
                                    tpl.primaryLine,
                                    {
                                      siteName,
                                      startYear: widget.startYear,
                                      dateFormat: widget.dateFormat,
                                    },
                                  );
                                  const resolvedDate = tpl.dateLine
                                    ? evaluateDynamicWidgetShortcodes(tpl.dateLine, {
                                        siteName,
                                        startYear: widget.startYear,
                                        dateFormat: widget.dateFormat,
                                      })
                                    : '';
                                  return (
                                    <div className="space-y-2.5">
                                      <div className="space-y-1">
                                        <label
                                          htmlFor={`ftr-copy-tpl-${widget.id}`}
                                          className="text-[11px] font-medium text-slate-600 block"
                                        >
                                          Copyright &amp; Shortcode Template
                                        </label>
                                        <textarea
                                          id={`ftr-copy-tpl-${widget.id}`}
                                          rows={2}
                                          value={widget.text ?? '© [pf_year] [pf_site_name]. All rights reserved.'}
                                          onChange={(e) =>
                                            updateFooterWidget(widget.id, { text: e.target.value })
                                          }
                                          placeholder="© [pf_year] [pf_site_name]. All rights reserved."
                                          className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs text-slate-900 font-mono"
                                        />
                                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                                          {COPYRIGHT_SHORTCODE_TOKENS.map((item) => (
                                            <button
                                              key={item.token}
                                              type="button"
                                              title={item.description}
                                              onClick={() => {
                                                const current = (widget.text || '').trim();
                                                const nextText = current
                                                  ? `${current} ${item.token}`
                                                  : item.token;
                                                updateFooterWidget(widget.id, { text: nextText });
                                              }}
                                              className="min-h-[28px] px-2 py-0.5 rounded border border-slate-200 bg-slate-50 hover:border-blue-500 hover:bg-blue-50 text-[11px] font-mono text-slate-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
                                            >
                                              + {item.token}
                                            </button>
                                          ))}
                                        </div>
                                      </div>

                                      <div className="grid grid-cols-2 gap-1.5">
                                        <div className="space-y-1">
                                          <label
                                            htmlFor={`ftr-copy-start-${widget.id}`}
                                            className="text-[11px] font-medium text-slate-600 block"
                                          >
                                            Start Year (optional)
                                          </label>
                                          <input
                                            id={`ftr-copy-start-${widget.id}`}
                                            type="text"
                                            inputMode="numeric"
                                            maxLength={4}
                                            value={widget.startYear || ''}
                                            onChange={(e) =>
                                              updateFooterWidget(widget.id, {
                                                startYear: e.target.value.replace(/[^0-9]/g, '').slice(0, 4),
                                              })
                                            }
                                            placeholder="e.g. 2020"
                                            className="w-full min-h-[34px] px-2.5 rounded border border-slate-300 bg-white text-xs font-mono tabular-nums text-slate-900"
                                          />
                                        </div>
                                        <div className="space-y-1">
                                          <label
                                            htmlFor={`ftr-copy-datefmt-${widget.id}`}
                                            className="text-[11px] font-medium text-slate-600 block"
                                          >
                                            Live Date Line
                                          </label>
                                          <select
                                            id={`ftr-copy-datefmt-${widget.id}`}
                                            value={widget.dateFormat || 'F j, Y'}
                                            onChange={(e) =>
                                              updateFooterWidget(widget.id, {
                                                dateFormat: e.target.value as CopyrightDateFormat,
                                              })
                                            }
                                            className="w-full min-h-[34px] px-2 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                          >
                                            {COPYRIGHT_DATE_FORMATS.map((fmt) => (
                                              <option key={fmt.value} value={fmt.value}>
                                                {fmt.label}
                                              </option>
                                            ))}
                                          </select>
                                        </div>
                                      </div>

                                      <div className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 space-y-0.5">
                                        <div className="text-[10px] font-medium text-slate-500">
                                          Live Shortcode Output
                                        </div>
                                        <div className="text-xs text-slate-900 tabular-nums">
                                          {resolvedPrimary}
                                        </div>
                                        {resolvedDate && (
                                          <div className="text-[11px] text-slate-500 tabular-nums">
                                            {resolvedDate}
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })()}

                                {widget.type === 'custom-widget' && (
                                  <div className="space-y-2">
                                    <textarea
                                      rows={2}
                                      aria-label="Custom widget text"
                                      value={widget.text || ''}
                                      onChange={(e) =>
                                        updateFooterWidget(widget.id, { text: e.target.value })
                                      }
                                      placeholder="Hours, disclaimer, or custom message..."
                                      className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs text-slate-900"
                                    />
                                    <input
                                      type="text"
                                      aria-label="WordPress shortcode"
                                      value={widget.shortcode || ''}
                                      onChange={(e) =>
                                        updateFooterWidget(widget.id, { shortcode: e.target.value })
                                      }
                                      placeholder="Optional WP shortcode, e.g. [formaforge id='1']"
                                      className="w-full min-h-[34px] px-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900 font-mono"
                                    />
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
