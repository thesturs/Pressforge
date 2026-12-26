import { useMemo, useState, type DragEvent } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  GripVertical,
  LayoutGrid,
  Link2,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Smartphone,
  Trash2,
} from 'lucide-react';
import type {
  MegaMenuConfig,
  MegaMenuIconKey,
  MegaMenuItem,
  MegaMenuPanelWidth,
  MegaMenuWidgetAreaSlot,
  MegaMenuWidgetType,
  WordPressThemeBlueprint,
} from '../types/theme';
import {
  addMegaMenuCustomLink,
  addMegaMenuPageItems,
  addMegaMenuWidgetItem,
  applyMegaMenuPreset,
  canIndentMegaMenuItem,
  canOutdentMegaMenuItem,
  clampMegaMenuMobileBreakpoint,
  getAvailableSitePages,
  getMegaMenuIconSvg,
  getMegaMenuItemDepth,
  indentMegaMenuItem,
  MEGA_MENU_ICONS,
  MEGA_MENU_MAX_ITEMS,
  MEGA_MENU_MAX_MOBILE_BREAKPOINT_PX,
  MEGA_MENU_MIN_MOBILE_BREAKPOINT_PX,
  MEGA_MENU_WIDGET_AREA_SLOTS,
  MEGA_MENU_WIDGET_CATALOG,
  moveMegaMenuItem,
  outdentMegaMenuItem,
  removeMegaMenuItem,
  reorderMegaMenuItemDrag,
  resolveEffectiveMegaMenu,
  resolveMegaMenuMobileSettings,
  syncMegaMenuWithCurrentPages,
} from '../utils/megaMenu';

interface MegaMenuBuilderProps {
  variant?: 'compact' | 'studio';
  blueprint: WordPressThemeBlueprint;
  pinnedMegaMenuId?: string | null;
  onPinMegaMenu?: (itemId: string | null) => void;
  onChangeMegaMenu: (next: MegaMenuConfig) => void;
  onOpenFullBuilder?: () => void;
}

type AddPanelSection = 'pages' | 'custom' | 'widgets';

export function MegaMenuBuilder({
  variant = 'compact',
  blueprint,
  pinnedMegaMenuId = null,
  onPinMegaMenu,
  onChangeMegaMenu,
  onOpenFullBuilder,
}: MegaMenuBuilderProps) {
  const isStudio = variant === 'studio';
  const config = useMemo(() => resolveEffectiveMegaMenu(blueprint), [blueprint]);
  const mobileSettings = useMemo(() => resolveMegaMenuMobileSettings(config), [config]);
  const availablePages = useMemo(() => getAvailableSitePages(blueprint), [blueprint]);

  const [openAddSection, setOpenAddSection] = useState<AddPanelSection>('pages');
  const [showAddDrawer, setShowAddDrawer] = useState<boolean>(isStudio);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selectedPageKeys, setSelectedPageKeys] = useState<Record<string, boolean>>({});
  const [addParentId, setAddParentId] = useState<string>('');
  const [customUrl, setCustomUrl] = useState<string>('https://');
  const [customLabel, setCustomLabel] = useState<string>('');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropState, setDropState] = useState<{
    targetId: string;
    position: 'before' | 'after' | 'child';
  } | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const items = config.items;
  const megaEnabledCount = useMemo(
    () => items.filter((item) => item.parentId === null && item.isMegaMenu).length,
    [items],
  );
  const topLevelItems = useMemo(() => items.filter((item) => item.parentId === null), [items]);
  const nestableParents = useMemo(
    () =>
      items.filter((item) => {
        const depth = getMegaMenuItemDepth(items, item.id);
        return depth < 2;
      }),
    [items],
  );

  const notify = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  const commitItems = (nextItems: MegaMenuItem[], nextConfigPatch?: Partial<MegaMenuConfig>) => {
    onChangeMegaMenu({
      ...config,
      ...nextConfigPatch,
      items: nextItems,
    });
  };

  const updateItem = (itemId: string, updater: (prev: MegaMenuItem) => MegaMenuItem) => {
    const next = items.map((entry) => (entry.id === itemId ? updater(entry) : entry));
    commitItems(next);
  };

  const handleAddSelectedPages = () => {
    const chosen = availablePages.filter((p) => selectedPageKeys[p.pageKey]);
    if (chosen.length === 0) {
      notify('Select at least one page to add.');
      return;
    }
    const targetParent = addParentId || null;
    const next = addMegaMenuPageItems(items, chosen, targetParent);
    commitItems(next);
    setSelectedPageKeys({});
    notify(`Added ${chosen.length} ${chosen.length === 1 ? 'page' : 'pages'} to menu.`);
  };

  const handleAddCustomLink = () => {
    if (!customLabel.trim()) {
      notify('Enter a navigation label for your custom link.');
      return;
    }
    const targetParent = addParentId || null;
    const next = addMegaMenuCustomLink(items, customLabel.trim(), customUrl.trim() || '#', targetParent);
    commitItems(next);
    const created = next[next.length - 1];
    if (created) setExpandedId(created.id);
    setCustomLabel('');
    setCustomUrl('https://');
    notify('Custom link added to menu.');
  };

  const handleAddWidget = (widgetType: Exclude<MegaMenuWidgetType, 'none'>) => {
    const targetParent = addParentId || null;
    const next = addMegaMenuWidgetItem(items, widgetType, targetParent);
    commitItems(next);
    const added = next.find((candidate) => !items.some((prev) => prev.id === candidate.id));
    if (added) {
      setExpandedId(added.id);
      if (added.parentId && onPinMegaMenu) {
        const parentItem = next.find((n) => n.id === added.parentId);
        const rootId = parentItem?.parentId ?? parentItem?.id ?? null;
        if (rootId) onPinMegaMenu(rootId);
      }
    }
    notify('Widget added inside Mega Menu.');
  };

  const handleSyncCurrentPages = () => {
    const synced = syncMegaMenuWithCurrentPages(config, blueprint);
    onChangeMegaMenu(synced);
    notify('Synced with current site pages.');
  };

  const handleApplyPreset = (presetId: 'auto-pages' | 'clean-flat') => {
    const next = applyMegaMenuPreset(presetId, blueprint);
    onChangeMegaMenu(next);
    setExpandedId(null);
    if (onPinMegaMenu) onPinMegaMenu(null);
    notify(
      presetId === 'auto-pages'
        ? 'Mega Menu auto-configured from current pages.'
        : 'Switched to clean flat menu.',
    );
  };

  const handleSeedColumnsForItem = (rootItem: MegaMenuItem) => {
    if (items.length + 3 > MEGA_MENU_MAX_ITEMS) {
      notify('Menu item limit reached (40 items max).');
      return;
    }
    const baseId = `${rootItem.id}-col`;
    const col1Id = `${baseId}-1-${Date.now().toString(36).slice(-3)}`;
    const col2Id = `${baseId}-2-${Date.now().toString(36).slice(-3)}`;
    const seeded: MegaMenuItem[] = [
      {
        id: col1Id,
        parentId: rootItem.id,
        label: `${rootItem.label} Highlights`,
        url: rootItem.url,
        sourceType: 'custom',
        icon: 'layers',
      },
      {
        id: `${col1Id}-a`,
        parentId: col1Id,
        label: `Explore ${rootItem.label}`,
        url: rootItem.url,
        sourceType: 'custom',
        description: 'Primary overview and featured offerings.',
        icon: 'sparkles',
        badge: 'Popular',
      },
      {
        id: `${col1Id}-b`,
        parentId: col1Id,
        label: 'Latest Updates',
        url: '#blog',
        sourceType: 'page',
        pageKey: 'blog',
        description: 'Recent dispatches, guides, and stories.',
        icon: 'book-open',
      },
      {
        id: col2Id,
        parentId: rootItem.id,
        label: 'Quick Widget',
        url: rootItem.url,
        sourceType: 'widget',
        widgetType: 'cta-card',
        widgetAreaSlot: 'mega-menu-1',
        widgetHeading: `Need help with ${rootItem.label}?`,
        widgetText: 'Speak with our team or jump directly to our consultation desk.',
        widgetButtonLabel: 'Contact Us',
        widgetButtonUrl: '#contact-us',
      },
    ];

    const updatedBase = items.map((entry) =>
      entry.id === rootItem.id ? { ...entry, isMegaMenu: true, columns: entry.columns ?? (3 as const) } : entry,
    );
    commitItems([...updatedBase, ...seeded]);
    if (onPinMegaMenu) onPinMegaMenu(rootItem.id);
    notify(`Seeded starter columns inside ${rootItem.label}.`);
  };

  const handleDragStart = (e: DragEvent<HTMLDivElement>, id: string) => {
    setDraggedId(id);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', id);
    } catch {
      // Ignore sandbox drag restrictions
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>, targetId: string) => {
    e.preventDefault();
    if (!draggedId || draggedId === targetId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relY = e.clientY - rect.top;
    const relX = e.clientX - rect.left;

    // Dragging rightward into the lower portion nests as a child (WordPress Menus pattern)
    let position: 'before' | 'after' | 'child' = 'after';
    if (relY < rect.height * 0.3) {
      position = 'before';
    } else if (relX > 44) {
      position = 'child';
    } else {
      position = 'after';
    }
    setDropState({ targetId, position });
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>, targetId: string) => {
    e.preventDefault();
    const sourceId = draggedId || e.dataTransfer.getData('text/plain');
    if (sourceId && sourceId !== targetId && dropState) {
      const next = reorderMegaMenuItemDrag(items, sourceId, targetId, dropState.position);
      commitItems(next);
    }
    setDraggedId(null);
    setDropState(null);
  };

  const renderAddItemsPane = () => (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-900">Add menu items</span>
        <span className="text-[11px] text-slate-500 tabular-nums">
          {items.length}/{MEGA_MENU_MAX_ITEMS}
        </span>
      </div>

      {/* Optional parent destination selector */}
      <label className="block">
        <span className="block text-[11px] font-medium text-slate-600 mb-1">Insert location</span>
        <select
          value={addParentId}
          onChange={(e) => setAddParentId(e.target.value)}
          className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
        >
          <option value="">Top-level navigation item</option>
          {nestableParents.map((parent) => {
            const depth = getMegaMenuItemDepth(items, parent.id);
            return (
              <option key={parent.id} value={parent.id}>
                {depth === 0 ? `↳ Inside "${parent.label}"` : `↳↳ Under column "${parent.label}"`}
              </option>
            );
          })}
        </select>
      </label>

      {/* Accordion 1: Current Pages */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setOpenAddSection(openAddSection === 'pages' ? 'custom' : 'pages')}
          aria-expanded={openAddSection === 'pages'}
          className="w-full flex items-center justify-between px-3 py-2.5 text-left text-xs font-semibold text-slate-900 hover:bg-slate-50 transition-colors"
        >
          <span>Pages ({availablePages.length})</span>
          {openAddSection === 'pages' ? (
            <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
          )}
        </button>
        {openAddSection === 'pages' && (
          <div className="px-3 pb-3 pt-1 border-t border-slate-100 space-y-2">
            <div className="space-y-1.5">
              {availablePages.map((page) => {
                const checked = Boolean(selectedPageKeys[page.pageKey]);
                return (
                  <label
                    key={page.pageKey}
                    className="flex items-center gap-2 py-1 text-xs text-slate-700 cursor-pointer hover:text-slate-900"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setSelectedPageKeys((prev) => ({
                          ...prev,
                          [page.pageKey]: e.target.checked,
                        }))
                      }
                      className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900/20"
                    />
                    <span className="font-medium text-slate-900">{page.label}</span>
                    <span className="text-[11px] text-slate-400 truncate">{page.url}</span>
                  </label>
                );
              })}
            </div>
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  const allSelected = availablePages.every((p) => selectedPageKeys[p.pageKey]);
                  const nextMap: Record<string, boolean> = {};
                  availablePages.forEach((p) => {
                    nextMap[p.pageKey] = !allSelected;
                  });
                  setSelectedPageKeys(nextMap);
                }}
                className="text-[11px] font-medium text-slate-600 hover:text-slate-900 underline-offset-2 hover:underline"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={handleAddSelectedPages}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-slate-900 bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add to Menu
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Accordion 2: Custom Links */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setOpenAddSection(openAddSection === 'custom' ? 'widgets' : 'custom')}
          aria-expanded={openAddSection === 'custom'}
          className="w-full flex items-center justify-between px-3 py-2.5 text-left text-xs font-semibold text-slate-900 hover:bg-slate-50 transition-colors"
        >
          <span className="inline-flex items-center gap-1.5">
            <Link2 className="w-3.5 h-3.5 text-slate-500" />
            Custom Links
          </span>
          {openAddSection === 'custom' ? (
            <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
          )}
        </button>
        {openAddSection === 'custom' && (
          <div className="px-3 pb-3 pt-2 border-t border-slate-100 space-y-2.5">
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">URL</span>
              <input
                type="text"
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                placeholder="https:// or #section"
                className="w-full h-9 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">Link Text</span>
              <input
                type="text"
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value)}
                placeholder="e.g. Case Studies"
                className="w-full h-9 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </label>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleAddCustomLink}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-slate-900 bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add to Menu
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Accordion 3: Mega Menu Widgets */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setOpenAddSection(openAddSection === 'widgets' ? 'pages' : 'widgets')}
          aria-expanded={openAddSection === 'widgets'}
          className="w-full flex items-center justify-between px-3 py-2.5 text-left text-xs font-semibold text-slate-900 hover:bg-slate-50 transition-colors"
        >
          <span className="inline-flex items-center gap-1.5">
            <LayoutGrid className="w-3.5 h-3.5 text-slate-500" />
            Mega Menu Widgets ({MEGA_MENU_WIDGET_CATALOG.length})
          </span>
          {openAddSection === 'widgets' ? (
            <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
          )}
        </button>
        {openAddSection === 'widgets' && (
          <div className="px-2.5 pb-2.5 pt-2 border-t border-slate-100 space-y-1.5">
            {MEGA_MENU_WIDGET_CATALOG.map((widget) => (
              <div
                key={widget.type}
                className="flex items-start justify-between gap-2 p-2 rounded-md border border-slate-100 hover:border-slate-200 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-900">{widget.name}</div>
                  <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                    {widget.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleAddWidget(widget.type)}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-[11px] font-semibold text-slate-800 hover:bg-slate-900 hover:text-white hover:border-slate-900 transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  Add
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="@container space-y-3">
      {/* Header & Master Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900">WordPress Menu &amp; Mega Menu</h3>
            <span className="text-[11px] text-slate-500 tabular-nums">
              {topLevelItems.length} top · {megaEnabledCount} mega · {items.length} total
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Drag items vertically to reorder, drag right or use arrows to nest into columns, and expand any bar to edit icons, badges, images, or widgets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={config.enabled}
              onChange={(e) => commitItems(items, { enabled: e.target.checked })}
              className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900/20"
            />
            Mega Menu Active
          </label>

          <select
            aria-label="Mega Menu desktop trigger"
            value={config.triggerMode}
            onChange={(e) =>
              commitItems(items, {
                triggerMode: e.target.value === 'click' ? 'click' : 'hover-click',
              })
            }
            className="h-8 px-2 rounded-md border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
          >
            <option value="hover-click">Hover + Click</option>
            <option value="click">Click Only</option>
          </select>

          <button
            type="button"
            onClick={handleSyncCurrentPages}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync Pages
          </button>

          {!isStudio && onOpenFullBuilder && (
            <button
              type="button"
              onClick={onOpenFullBuilder}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-slate-900 bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Full Studio
            </button>
          )}
        </div>
      </div>

      {/* Quick Presets & Compact Add Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-slate-500">Quick setup:</span>
          <button
            type="button"
            onClick={() => handleApplyPreset('auto-pages')}
            className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-[11px] font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            Auto-Setup Current Pages
          </button>
          <button
            type="button"
            onClick={() => handleApplyPreset('clean-flat')}
            className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-[11px] font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            Clean Flat Menu
          </button>
        </div>

        {!isStudio && (
          <button
            type="button"
            onClick={() => setShowAddDrawer((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            {showAddDrawer ? 'Hide Add Items' : 'Add Pages / Links / Widgets'}
          </button>
        )}
      </div>

      {/* Responsive Mobile Overlay Settings */}
      <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 min-w-0">
            <Smartphone className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold text-slate-900">Mobile Full-Screen Overlay</span>
            <span className="text-[11px] text-slate-500 tabular-nums whitespace-nowrap">
              Switches below {mobileSettings.mobileBreakpointPx}px
            </span>
          </div>

          <div className="flex items-center gap-1" role="group" aria-label="Mobile breakpoint presets">
            {[
              { px: 768, label: '768px' },
              { px: 1024, label: '1024px' },
              { px: 1200, label: '1200px' },
            ].map((preset) => {
              const active = mobileSettings.mobileBreakpointPx === preset.px;
              return (
                <button
                  key={preset.px}
                  type="button"
                  aria-pressed={active}
                  onClick={() => commitItems(items, { mobileBreakpointPx: preset.px })}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium tabular-nums transition-colors ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <label className="flex items-center gap-2 min-w-[170px] flex-1">
            <span className="text-[11px] font-medium text-slate-600 whitespace-nowrap">
              Breakpoint
            </span>
            <input
              type="range"
              aria-label="Mobile menu switch breakpoint in pixels"
              min={MEGA_MENU_MIN_MOBILE_BREAKPOINT_PX}
              max={MEGA_MENU_MAX_MOBILE_BREAKPOINT_PX}
              step={16}
              value={mobileSettings.mobileBreakpointPx}
              onChange={(e) =>
                commitItems(items, {
                  mobileBreakpointPx: clampMegaMenuMobileBreakpoint(Number(e.target.value)),
                })
              }
              className="w-full accent-slate-900 cursor-pointer"
            />
            <span className="text-[11px] font-semibold text-slate-800 tabular-nums w-11 text-right">
              {mobileSettings.mobileBreakpointPx}px
            </span>
          </label>

          <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={mobileSettings.showWidgetsOnMobile}
              onChange={(e) =>
                commitItems(items, { showWidgetsOnMobile: e.target.checked })
              }
              className="w-3.5 h-3.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900/20"
            />
            Show widgets on mobile
          </label>

          <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={mobileSettings.showPromoCardsOnMobile}
              onChange={(e) =>
                commitItems(items, { showPromoCardsOnMobile: e.target.checked })
              }
              className="w-3.5 h-3.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900/20"
            />
            Show promo cards on mobile
          </label>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="px-3 py-1.5 rounded-md border border-slate-200 bg-slate-50 text-xs text-slate-700"
        >
          {statusMessage}
        </div>
      )}

      {/* Main WordPress Two-Pane Layout (Studio when container >= 720px) or Stacked Layout */}
      <div
        className={
          isStudio
            ? 'grid grid-cols-1 @[720px]:grid-cols-[260px_minmax(0,1fr)] gap-4 items-start'
            : 'space-y-3'
        }
      >
        {(isStudio || showAddDrawer) && (
          <aside
            aria-label="Add menu items"
            className="p-3 rounded-lg border border-slate-200 bg-slate-50/70"
          >
            {renderAddItemsPane()}
          </aside>
        )}

        {/* Right Pane: Nested WordPress Menu Structure Tree */}
        <section aria-label="Menu structure" className="space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-900">
              Menu Structure (Primary Navigation)
            </span>
            {pinnedMegaMenuId && onPinMegaMenu && (
              <button
                type="button"
                onClick={() => onPinMegaMenu(null)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900"
              >
                <EyeOff className="w-3.5 h-3.5" />
                Close pinned preview
              </button>
            )}
          </div>

          <div className="space-y-1.5" role="list" aria-label="Draggable menu items">
            {items.map((item) => {
              const depth = getMegaMenuItemDepth(items, item.id);
              const isExpanded = expandedId === item.id;
              const isPinned = pinnedMegaMenuId === item.id;
              const childCount = items.filter((candidate) => candidate.parentId === item.id).length;
              const canIndent = canIndentMegaMenuItem(items, item.id);
              const canOutdent = canOutdentMegaMenuItem(items, item.id);
              const isWidget = item.widgetType && item.widgetType !== 'none';
              const iconSvg = getMegaMenuIconSvg(item.icon, 14);

              const indentClass =
                depth === 0 ? 'ml-0' : depth === 1 ? 'ml-3.5 @[520px]:ml-6' : 'ml-7 @[520px]:ml-12';

              const isDropTarget = dropState?.targetId === item.id;
              const dropIndicatorClass = isDropTarget
                ? dropState.position === 'before'
                  ? 'border-t-2 border-t-blue-600'
                  : dropState.position === 'child'
                    ? 'ring-2 ring-blue-600/35 bg-blue-50/40'
                    : 'border-b-2 border-b-blue-600'
                : '';

              const roleMetaParts: string[] = [];
              if (depth === 0) {
                roleMetaParts.push(
                  item.isMegaMenu ? `Mega · ${item.columns ?? 3} cols` : item.sourceType === 'page' ? 'Page' : 'Custom',
                );
              } else if (isWidget) {
                roleMetaParts.push(`Widget · ${item.widgetType}`);
              } else if (depth === 1) {
                roleMetaParts.push(childCount > 0 ? `Column · ${childCount}` : 'Sub-item');
              } else {
                roleMetaParts.push('Link');
              }
              if (item.badge) roleMetaParts.push(item.badge);
              if (item.featuredImage?.enabled) roleMetaParts.push('Image');
              if (item.hideOnMobile) roleMetaParts.push('Desktop only');

              return (
                <div
                  key={item.id}
                  role="listitem"
                  draggable
                  onDragStart={(e) => handleDragStart(e, item.id)}
                  onDragOver={(e) => handleDragOver(e, item.id)}
                  onDragLeave={() => {
                    if (dropState?.targetId === item.id) setDropState(null);
                  }}
                  onDrop={(e) => handleDrop(e, item.id)}
                  onDragEnd={() => {
                    setDraggedId(null);
                    setDropState(null);
                  }}
                  className={`${indentClass} rounded-lg border border-slate-200 bg-white overflow-hidden transition-colors ${dropIndicatorClass} ${
                    draggedId === item.id ? 'opacity-50' : ''
                  }`}
                >
                  {/* WordPress Menu Item Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-2.5 py-2 min-h-[42px]">
                    <div className="flex items-center gap-2 min-w-[140px] flex-1 overflow-hidden">
                      <span
                        className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-600 shrink-0"
                        title="Drag to reorder or drag right to nest"
                        aria-hidden="true"
                      >
                        <GripVertical className="w-4 h-4" />
                      </span>

                      {iconSvg && (
                        <span
                          className="text-slate-600 shrink-0 inline-flex items-center"
                          dangerouslySetInnerHTML={{ __html: iconSvg }}
                        />
                      )}

                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : item.id)}
                        className="min-w-0 flex-1 text-left flex flex-wrap items-baseline gap-x-2 gap-y-0.5 overflow-hidden"
                      >
                        <span className="text-xs font-semibold text-slate-900 truncate max-w-full">
                          {item.label}
                        </span>
                        <span className="text-[11px] text-slate-500 whitespace-nowrap tabular-nums">
                          {roleMetaParts.join(' · ')}
                        </span>
                      </button>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0 ml-auto">
                      {depth === 0 && item.isMegaMenu && onPinMegaMenu && (
                        <button
                          type="button"
                          onClick={() => onPinMegaMenu(isPinned ? null : item.id)}
                          aria-pressed={isPinned}
                          title={isPinned ? 'Unpin Mega Menu preview' : 'Preview Mega Menu open'}
                          className={`inline-flex items-center gap-1 h-7 px-2 rounded text-[11px] font-medium transition-colors ${
                            isPinned
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                          }`}
                        >
                          {isPinned ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                          <span className="hidden sm:inline">{isPinned ? 'Open' : 'Preview'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => commitItems(moveMegaMenuItem(items, item.id, 'up'))}
                        aria-label={`Move ${item.label} up`}
                        title="Move up"
                        className="w-7 h-7 inline-flex items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => commitItems(moveMegaMenuItem(items, item.id, 'down'))}
                        aria-label={`Move ${item.label} down`}
                        title="Move down"
                        className="w-7 h-7 inline-flex items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={!canOutdent}
                        onClick={() => commitItems(outdentMegaMenuItem(items, item.id))}
                        aria-label={`Outdent ${item.label}`}
                        title="Outdent one level"
                        className="w-7 h-7 inline-flex items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 disabled:pointer-events-none"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={!canIndent}
                        onClick={() => commitItems(indentMegaMenuItem(items, item.id))}
                        aria-label={`Indent ${item.label} as sub-item`}
                        title="Nest under item above"
                        className="w-7 h-7 inline-flex items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 disabled:pointer-events-none"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : item.id)}
                        aria-expanded={isExpanded}
                        aria-label={`${isExpanded ? 'Collapse' : 'Edit'} ${item.label}`}
                        className="w-7 h-7 inline-flex items-center justify-center rounded text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Expanded WordPress Item Configuration Drawer */}
                  {isExpanded && (
                    <div className="px-3 pb-3 pt-2.5 border-t border-slate-100 bg-slate-50/60 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <label className="block">
                          <span className="block text-[11px] font-medium text-slate-600 mb-1">
                            Navigation Label
                          </span>
                          <input
                            type="text"
                            value={item.label}
                            maxLength={48}
                            onChange={(e) =>
                              updateItem(item.id, (prev) => ({ ...prev, label: e.target.value }))
                            }
                            className="w-full h-9 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900"
                          />
                        </label>
                        <label className="block">
                          <span className="block text-[11px] font-medium text-slate-600 mb-1">
                            URL / Destination
                          </span>
                          <input
                            type="text"
                            value={item.url}
                            maxLength={240}
                            onChange={(e) =>
                              updateItem(item.id, (prev) => ({ ...prev, url: e.target.value }))
                            }
                            className="w-full h-9 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900"
                          />
                        </label>
                      </div>

                      {/* Top-level Mega Menu Controls */}
                      {depth === 0 && (
                        <div className="pt-2 border-t border-slate-200/80 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(item.isMegaMenu)}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  updateItem(item.id, (prev) => ({
                                    ...prev,
                                    isMegaMenu: checked,
                                    columns: prev.columns ?? 3,
                                    panelWidth: prev.panelWidth ?? 'container',
                                  }));
                                  if (checked && onPinMegaMenu) onPinMegaMenu(item.id);
                                  if (!checked && isPinned && onPinMegaMenu) onPinMegaMenu(null);
                                }}
                                className="w-4 h-4 rounded border-slate-300 text-slate-900"
                              />
                              Enable Mega Menu for this top-level item
                            </label>

                            {item.isMegaMenu && childCount === 0 && (
                              <button
                                type="button"
                                onClick={() => handleSeedColumnsForItem(item)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 bg-white text-[11px] font-medium text-slate-800 hover:bg-slate-900 hover:text-white transition-colors"
                              >
                                <Plus className="w-3 h-3" />
                                Seed Starter Columns
                              </button>
                            )}
                          </div>

                          {item.isMegaMenu && (
                            <div className="space-y-2.5">
                              <div className="grid grid-cols-2 gap-2.5">
                                <label className="block">
                                  <span className="block text-[11px] font-medium text-slate-600 mb-1">
                                    Columns
                                  </span>
                                  <select
                                    value={item.columns ?? 3}
                                    onChange={(e) =>
                                      updateItem(item.id, (prev) => ({
                                        ...prev,
                                        columns: Number(e.target.value) as 2 | 3 | 4,
                                      }))
                                    }
                                    className="w-full h-9 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900"
                                  >
                                    <option value={2}>2 Columns</option>
                                    <option value={3}>3 Columns</option>
                                    <option value={4}>4 Columns</option>
                                  </select>
                                </label>
                                <label className="block">
                                  <span className="block text-[11px] font-medium text-slate-600 mb-1">
                                    Panel Width
                                  </span>
                                  <select
                                    value={item.panelWidth ?? 'container'}
                                    onChange={(e) =>
                                      updateItem(item.id, (prev) => ({
                                        ...prev,
                                        panelWidth: e.target.value as MegaMenuPanelWidth,
                                      }))
                                    }
                                    className="w-full h-9 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900"
                                  >
                                    <option value="container">Theme Container Width</option>
                                    <option value="full">Full Viewport Width</option>
                                    <option value="auto">Compact Auto Width</option>
                                  </select>
                                </label>
                              </div>

                              {/* Optional Promo Card on Mega Menu panel */}
                              <div className="pt-2 border-t border-slate-200/70 space-y-2">
                                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(item.promoCard?.enabled)}
                                    onChange={(e) =>
                                      updateItem(item.id, (prev) => ({
                                        ...prev,
                                        promoCard: {
                                          enabled: e.target.checked,
                                          eyebrow: prev.promoCard?.eyebrow || 'Featured',
                                          title: prev.promoCard?.title || `${prev.label} Spotlight`,
                                          description:
                                            prev.promoCard?.description ||
                                            'Highlight a featured collection, course, or seasonal release.',
                                          ctaLabel: prev.promoCard?.ctaLabel || 'Explore Now',
                                          ctaUrl: prev.promoCard?.ctaUrl || prev.url || '#',
                                          imageIndex: prev.promoCard?.imageIndex ?? 0,
                                          imageUrl: prev.promoCard?.imageUrl,
                                        },
                                      }))
                                    }
                                    className="w-4 h-4 rounded border-slate-300 text-slate-900"
                                  />
                                  Include Featured Promo Card in Mega Menu
                                </label>

                                {item.promoCard?.enabled && (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-6">
                                    <input
                                      type="text"
                                      value={item.promoCard.eyebrow}
                                      onChange={(e) =>
                                        updateItem(item.id, (prev) => ({
                                          ...prev,
                                          promoCard: { ...prev.promoCard!, eyebrow: e.target.value },
                                        }))
                                      }
                                      placeholder="Eyebrow kicker"
                                      className="h-8 px-2 rounded-md border border-slate-200 bg-white text-xs"
                                    />
                                    <input
                                      type="text"
                                      value={item.promoCard.title}
                                      onChange={(e) =>
                                        updateItem(item.id, (prev) => ({
                                          ...prev,
                                          promoCard: { ...prev.promoCard!, title: e.target.value },
                                        }))
                                      }
                                      placeholder="Promo title"
                                      className="h-8 px-2 rounded-md border border-slate-200 bg-white text-xs"
                                    />
                                    <input
                                      type="text"
                                      value={item.promoCard.description}
                                      onChange={(e) =>
                                        updateItem(item.id, (prev) => ({
                                          ...prev,
                                          promoCard: {
                                            ...prev.promoCard!,
                                            description: e.target.value,
                                          },
                                        }))
                                      }
                                      placeholder="Short promo summary"
                                      className="sm:col-span-2 h-8 px-2 rounded-md border border-slate-200 bg-white text-xs"
                                    />
                                    <input
                                      type="text"
                                      value={item.promoCard.ctaLabel}
                                      onChange={(e) =>
                                        updateItem(item.id, (prev) => ({
                                          ...prev,
                                          promoCard: { ...prev.promoCard!, ctaLabel: e.target.value },
                                        }))
                                      }
                                      placeholder="Button text"
                                      className="h-8 px-2 rounded-md border border-slate-200 bg-white text-xs"
                                    />
                                    <input
                                      type="text"
                                      value={item.promoCard.ctaUrl}
                                      onChange={(e) =>
                                        updateItem(item.id, (prev) => ({
                                          ...prev,
                                          promoCard: { ...prev.promoCard!, ctaUrl: e.target.value },
                                        }))
                                      }
                                      placeholder="Button URL"
                                      className="h-8 px-2 rounded-md border border-slate-200 bg-white text-xs"
                                    />
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Rich Display Fields: Description, Icon, Badge, Featured Image */}
                      <div className="pt-2 border-t border-slate-200/80 space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <label className="block">
                            <span className="block text-[11px] font-medium text-slate-600 mb-1">
                              Icon (Inline SVG)
                            </span>
                            <select
                              value={item.icon ?? 'none'}
                              onChange={(e) =>
                                updateItem(item.id, (prev) => ({
                                  ...prev,
                                  icon: e.target.value as MegaMenuIconKey,
                                }))
                              }
                              className="w-full h-9 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900"
                            >
                              {MEGA_MENU_ICONS.map((iconOpt) => (
                                <option key={iconOpt.key} value={iconOpt.key}>
                                  {iconOpt.label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="block">
                            <span className="block text-[11px] font-medium text-slate-600 mb-1">
                              Badge Label (optional)
                            </span>
                            <input
                              type="text"
                              value={item.badge ?? ''}
                              maxLength={18}
                              placeholder="e.g. New, Pro, Sale"
                              onChange={(e) =>
                                updateItem(item.id, (prev) => ({
                                  ...prev,
                                  badge: e.target.value || undefined,
                                }))
                              }
                              className="w-full h-9 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900"
                            />
                          </label>
                        </div>

                        <label className="block">
                          <span className="block text-[11px] font-medium text-slate-600 mb-1">
                            Description (maps to WordPress Menu Description)
                          </span>
                          <input
                            type="text"
                            value={item.description ?? ''}
                            maxLength={140}
                            placeholder="Short helpful summary displayed below the link..."
                            onChange={(e) =>
                              updateItem(item.id, (prev) => ({
                                ...prev,
                                description: e.target.value || undefined,
                              }))
                            }
                            className="w-full h-9 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900"
                          />
                        </label>

                        {depth === 1 && (
                          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(item.hideColumnTitle)}
                              onChange={(e) =>
                                updateItem(item.id, (prev) => ({
                                  ...prev,
                                  hideColumnTitle: e.target.checked,
                                }))
                              }
                              className="w-4 h-4 rounded border-slate-300 text-slate-900"
                            />
                            Hide column heading label in Mega Menu
                          </label>
                        )}

                        {depth > 0 && (
                          <div className="space-y-2">
                            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(item.featuredImage?.enabled)}
                                onChange={(e) =>
                                  updateItem(item.id, (prev) => ({
                                    ...prev,
                                    featuredImage: {
                                      enabled: e.target.checked,
                                      imageIndex: prev.featuredImage?.imageIndex ?? 0,
                                      imageUrl: prev.featuredImage?.imageUrl,
                                    },
                                  }))
                                }
                                className="w-4 h-4 rounded border-slate-300 text-slate-900"
                              />
                              Render as Featured Image Card
                            </label>

                            {item.featuredImage?.enabled && (
                              <div className="grid grid-cols-2 gap-2 pl-6">
                                <select
                                  value={item.featuredImage.imageIndex}
                                  onChange={(e) =>
                                    updateItem(item.id, (prev) => ({
                                      ...prev,
                                      featuredImage: {
                                        ...prev.featuredImage!,
                                        imageIndex: Number(e.target.value),
                                      },
                                    }))
                                  }
                                  className="h-8 px-2 rounded-md border border-slate-200 bg-white text-xs"
                                >
                                  <option value={0}>Theme Visual 1</option>
                                  <option value={1}>Theme Visual 2</option>
                                  <option value={2}>Theme Visual 3</option>
                                </select>
                                <input
                                  type="text"
                                  value={item.featuredImage.imageUrl ?? ''}
                                  onChange={(e) =>
                                    updateItem(item.id, (prev) => ({
                                      ...prev,
                                      featuredImage: {
                                        ...prev.featuredImage!,
                                        imageUrl: e.target.value || undefined,
                                      },
                                    }))
                                  }
                                  placeholder="Optional custom HTTPS image URL"
                                  className="h-8 px-2 rounded-md border border-slate-200 bg-white text-xs"
                                />
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Embedded Widget / WordPress Widget Area Options (Depth 1 & 2) */}
                      {depth > 0 && (
                        <div className="pt-2 border-t border-slate-200/80 space-y-2.5">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <label className="block">
                              <span className="block text-[11px] font-medium text-slate-600 mb-1">
                                Embedded Widget Block
                              </span>
                              <select
                                value={item.widgetType ?? 'none'}
                                onChange={(e) => {
                                  const nextType = e.target.value as MegaMenuWidgetType;
                                  const meta = MEGA_MENU_WIDGET_CATALOG.find(
                                    (w) => w.type === nextType,
                                  );
                                  updateItem(item.id, (prev) => ({
                                    ...prev,
                                    sourceType: nextType === 'none' ? prev.sourceType : 'widget',
                                    widgetType: nextType,
                                    widgetAreaSlot:
                                      prev.widgetAreaSlot ?? meta?.defaultSlot ?? 'mega-menu-1',
                                    widgetHeading: prev.widgetHeading || meta?.defaultHeading,
                                    widgetText: prev.widgetText || meta?.defaultText,
                                    widgetButtonLabel:
                                      prev.widgetButtonLabel || meta?.defaultButtonLabel,
                                    widgetButtonUrl: prev.widgetButtonUrl || meta?.defaultButtonUrl,
                                  }));
                                }}
                                className="w-full h-9 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900"
                              >
                                <option value="none">Standard Menu Link</option>
                                {MEGA_MENU_WIDGET_CATALOG.map((w) => (
                                  <option key={w.type} value={w.type}>
                                    {w.name}
                                  </option>
                                ))}
                              </select>
                            </label>

                            {item.widgetType && item.widgetType !== 'none' && (
                              <label className="block">
                                <span className="block text-[11px] font-medium text-slate-600 mb-1">
                                  WordPress Widget Area Fallback
                                </span>
                                <select
                                  value={item.widgetAreaSlot ?? 'mega-menu-1'}
                                  onChange={(e) =>
                                    updateItem(item.id, (prev) => ({
                                      ...prev,
                                      widgetAreaSlot: e.target.value as MegaMenuWidgetAreaSlot,
                                    }))
                                  }
                                  className="w-full h-9 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900"
                                >
                                  {MEGA_MENU_WIDGET_AREA_SLOTS.map((slot) => (
                                    <option key={slot.slot} value={slot.slot}>
                                      {slot.label}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            )}
                          </div>

                          {item.widgetType && item.widgetType !== 'none' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={item.widgetHeading ?? ''}
                                onChange={(e) =>
                                  updateItem(item.id, (prev) => ({
                                    ...prev,
                                    widgetHeading: e.target.value,
                                  }))
                                }
                                placeholder="Widget heading"
                                className="h-8 px-2 rounded-md border border-slate-200 bg-white text-xs"
                              />
                              <input
                                type="text"
                                value={item.widgetText ?? ''}
                                onChange={(e) =>
                                  updateItem(item.id, (prev) => ({
                                    ...prev,
                                    widgetText: e.target.value,
                                  }))
                                }
                                placeholder="Widget copy / placeholder"
                                className="h-8 px-2 rounded-md border border-slate-200 bg-white text-xs"
                              />
                              {(item.widgetType === 'cta-card' ||
                                item.widgetType === 'promo-card' ||
                                item.widgetType === 'newsletter') && (
                                <>
                                  <input
                                    type="text"
                                    value={item.widgetButtonLabel ?? ''}
                                    onChange={(e) =>
                                      updateItem(item.id, (prev) => ({
                                        ...prev,
                                        widgetButtonLabel: e.target.value,
                                      }))
                                    }
                                    placeholder="Button label"
                                    className="h-8 px-2 rounded-md border border-slate-200 bg-white text-xs"
                                  />
                                  <input
                                    type="text"
                                    value={item.widgetButtonUrl ?? ''}
                                    onChange={(e) =>
                                      updateItem(item.id, (prev) => ({
                                        ...prev,
                                        widgetButtonUrl: e.target.value,
                                      }))
                                    }
                                    placeholder="Button URL"
                                    className="h-8 px-2 rounded-md border border-slate-200 bg-white text-xs"
                                  />
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Per-Item Mobile Visibility Control */}
                      <div className="pt-2 border-t border-slate-200/80">
                        <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={Boolean(item.hideOnMobile)}
                            onChange={(e) =>
                              updateItem(item.id, (prev) => ({
                                ...prev,
                                hideOnMobile: e.target.checked ? true : undefined,
                              }))
                            }
                            className="w-4 h-4 rounded border-slate-300 text-slate-900"
                          />
                          Hide this item in the mobile menu overlay
                        </label>
                      </div>

                      {/* Footer action bar matching WordPress Appearance -> Menus */}
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/80 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            commitItems(removeMegaMenuItem(items, item.id));
                            setExpandedId(null);
                            if (isPinned && onPinMegaMenu) onPinMegaMenu(null);
                          }}
                          className="inline-flex items-center gap-1 text-red-600 hover:text-red-700 font-medium"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>

                        <button
                          type="button"
                          onClick={() => setExpandedId(null)}
                          className="text-slate-600 hover:text-slate-900 font-medium"
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
