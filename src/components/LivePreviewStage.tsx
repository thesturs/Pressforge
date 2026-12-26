import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  BookOpen,
  FileText,
  Home,
  Layers,
  Mail,
  Monitor,
  Moon,
  Pencil,
  ShoppingBag,
  Smartphone,
  Sun,
  Tablet,
  X,
} from 'lucide-react';
import type {
  BundledLogoAsset,
  PreviewColorMode,
  PreviewPage,
  PreviewViewport,
  StreamProgressState,
  WordPressThemeBlueprint,
} from '../types/theme';
import { buildPreviewSrcDoc } from '../utils/previewRenderer';
import {
  buildPreviewStructuralKey,
  buildPreviewStylePatch,
  buildPreviewTextMap,
  createBridgeChannelToken,
  isAllowedEditableField,
  type HostToPreviewMessage,
  type PreviewToHostMessage,
} from '../utils/previewBridge';

interface LivePreviewStageProps {
  blueprint: WordPressThemeBlueprint;
  viewport: PreviewViewport;
  onViewportChange: (vp: PreviewViewport) => void;
  previewPage: PreviewPage;
  onPreviewPageChange: (page: PreviewPage) => void;
  colorMode: PreviewColorMode;
  onColorModeChange: (mode: PreviewColorMode) => void;
  showPluginRegions: boolean;
  onTogglePluginRegions: () => void;
  directEditMode: boolean;
  onToggleDirectEditMode: () => void;
  onInlineFieldEdit: (fieldKey: string, value: string) => void;
  streamProgress?: StreamProgressState | null;
  onCancelStream?: () => void;
  isGenerating: boolean;
  heroImageDataUrl?: string | null;
  logoAsset?: BundledLogoAsset | null;
  pinnedMegaMenuId?: string | null;
  compact?: boolean;
}

const VIEWPORT_WIDTH: Record<PreviewViewport, string> = {
  desktop: 'w-full',
  tablet: 'w-full max-w-[768px]',
  mobile: 'w-full max-w-[390px]',
};

const VIEWPORT_TARGET_WIDTH_PX: Record<PreviewViewport, number> = {
  desktop: 1280,
  tablet: 768,
  mobile: 390,
};

const PREVIEW_PAGE_PATHS: Record<PreviewPage, string> = {
  home: '/',
  blog: '/blog/',
  contact: '/contact-us/',
  shop: '/shop/',
  course: '/courses/',
};

const PREVIEW_PAGE_TEMPLATES: Record<PreviewPage, string> = {
  home: 'front-page.php',
  blog: 'home.php',
  contact: 'page-contact-us.php',
  shop: 'page.php · WooCommerce',
  course: 'page.php · LearnDash',
};

export function LivePreviewStage({
  blueprint,
  viewport,
  onViewportChange,
  previewPage,
  onPreviewPageChange,
  colorMode,
  onColorModeChange,
  showPluginRegions,
  onTogglePluginRegions,
  directEditMode,
  onToggleDirectEditMode,
  onInlineFieldEdit,
  streamProgress,
  onCancelStream,
  isGenerating,
  heroImageDataUrl,
  logoAsset,
  pinnedMegaMenuId = null,
  compact = false,
}: LivePreviewStageProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const iframeHostRef = useRef<HTMLDivElement | null>(null);
  const iframeReadyRef = useRef<boolean>(false);
  const scrollByPageRef = useRef<Record<PreviewPage, number>>({
    home: 0,
    blog: 0,
    contact: 0,
    shop: 0,
    course: 0,
  });
  const bridgeToken = useMemo(() => createBridgeChannelToken(), []);
  const [forceScrolledPreview, setForceScrolledPreview] = useState(false);
  const [hostWidth, setHostWidth] = useState<number>(0);

  useEffect(() => {
    const el = iframeHostRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const next = Math.round(el.clientWidth);
      if (next > 0) setHostWidth(next);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [viewport]);

  const targetViewportWidth = VIEWPORT_TARGET_WIDTH_PX[viewport];
  const needsViewportScale = hostWidth > 0 && hostWidth < targetViewportWidth;
  const previewScale = needsViewportScale
    ? Math.max(0.35, Math.min(1, hostWidth / targetViewportWidth))
    : 1;

  const headerScrollBehavior = blueprint.chrome.headerScrollBehavior ?? 'none';

  useEffect(() => {
    if (headerScrollBehavior === 'none') {
      setForceScrolledPreview(false);
    }
  }, [headerScrollBehavior]);

  const effectiveColorMode: PreviewColorMode =
    blueprint.darkMode.strategy === 'off' ? 'light' : colorMode;

  const stylePatch = useMemo(
    () => buildPreviewStylePatch(blueprint, effectiveColorMode),
    [blueprint, effectiveColorMode],
  );

  const textMap = useMemo(() => buildPreviewTextMap(blueprint), [blueprint]);

  const structuralKey = useMemo(
    () =>
      buildPreviewStructuralKey(blueprint, {
        page: previewPage,
        heroImageDataUrl,
        logoAsset,
      }),
    [blueprint, previewPage, heroImageDataUrl, logoAsset],
  );

  // Latest values stored in refs so structural srcDoc rebuilds pick up current values
  // without making srcDoc depend on every color/CSS/text keystroke.
  const latestRef = useRef({
    blueprint,
    previewPage,
    effectiveColorMode,
    showPluginRegions,
    directEditMode,
    forceScrolledPreview,
    pinnedMegaMenuId,
    heroImageDataUrl,
    logoAsset,
    stylePatch,
    textMap,
    onColorModeChange,
    onPreviewPageChange,
    onInlineFieldEdit,
  });
  latestRef.current = {
    blueprint,
    previewPage,
    effectiveColorMode,
    showPluginRegions,
    directEditMode,
    forceScrolledPreview,
    pinnedMegaMenuId,
    heroImageDataUrl,
    logoAsset,
    stylePatch,
    textMap,
    onColorModeChange,
    onPreviewPageChange,
    onInlineFieldEdit,
  };

  // Rebuild iframe HTML ONLY on structural topology changes (zero reload on color/font/CSS/text tweaks)
  const srcDoc = useMemo(() => {
    iframeReadyRef.current = false;
    const snap = latestRef.current;
    return buildPreviewSrcDoc(snap.blueprint, {
      showPluginRegions: snap.showPluginRegions,
      page: snap.previewPage,
      heroImageDataUrl: snap.heroImageDataUrl,
      logoAsset: snap.logoAsset,
      colorMode: snap.effectiveColorMode,
      interactiveBridgeToken: bridgeToken,
      directEdit: snap.directEditMode,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [structuralKey, bridgeToken]);

  const postToPreview = (msg: HostToPreviewMessage) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(msg, '*');
  };

  // Instant <16ms CSS token, font, dark mode, and custom CSS hot-patching
  useEffect(() => {
    if (!iframeReadyRef.current) return;
    postToPreview({
      channel: 'pressforge-preview',
      token: bridgeToken,
      type: 'PATCH_STYLE_TOKENS',
      payload: stylePatch,
    });
  }, [stylePatch, bridgeToken]);

  // Instant text node hot-patching (sidebar edits, AI streaming fields, cloud sync loads)
  useEffect(() => {
    if (!iframeReadyRef.current) return;
    postToPreview({
      channel: 'pressforge-preview',
      token: bridgeToken,
      type: 'PATCH_TEXT_NODES',
      payload: textMap,
    });
  }, [textMap, bridgeToken]);

  // Instant Direct Edit, Plugin Region, Scroll & Pinned Mega Menu mode toggling without reload
  useEffect(() => {
    if (!iframeReadyRef.current) return;
    postToPreview({
      channel: 'pressforge-preview',
      token: bridgeToken,
      type: 'SET_MODE',
      payload: {
        directEdit: directEditMode,
        showPluginRegions,
        forceScrolledPreview,
        pinnedMegaMenuId,
      },
    });
  }, [directEditMode, showPluginRegions, forceScrolledPreview, pinnedMegaMenuId, bridgeToken]);

  // Nonce-verified bidirectional bridge listener
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
      const data = event.data as PreviewToHostMessage | null;
      if (!data || data.channel !== 'pressforge-preview' || data.token !== bridgeToken) return;

      const snap = latestRef.current;

      if (data.type === 'PREVIEW_READY') {
        iframeReadyRef.current = true;
        postToPreview({
          channel: 'pressforge-preview',
          token: bridgeToken,
          type: 'PATCH_STYLE_TOKENS',
          payload: snap.stylePatch,
        });
        postToPreview({
          channel: 'pressforge-preview',
          token: bridgeToken,
          type: 'PATCH_TEXT_NODES',
          payload: snap.textMap,
        });
        postToPreview({
          channel: 'pressforge-preview',
          token: bridgeToken,
          type: 'SET_MODE',
          payload: {
            directEdit: snap.directEditMode,
            showPluginRegions: snap.showPluginRegions,
            forceScrolledPreview: snap.forceScrolledPreview,
            pinnedMegaMenuId: snap.pinnedMegaMenuId,
          },
        });
        const savedScroll = scrollByPageRef.current[snap.previewPage] ?? 0;
        if (savedScroll > 0) {
          postToPreview({
            channel: 'pressforge-preview',
            token: bridgeToken,
            type: 'RESTORE_SCROLL',
            payload: { scrollY: savedScroll },
          });
        }
        return;
      }

      if (data.type === 'SCROLL_CHANGED' && typeof data.payload?.scrollY === 'number') {
        scrollByPageRef.current[snap.previewPage] = data.payload.scrollY;
        return;
      }

      if (data.type === 'TOGGLE_COLOR_MODE') {
        const nextMode: PreviewColorMode = snap.effectiveColorMode === 'dark' ? 'light' : 'dark';
        snap.onColorModeChange(nextMode);
        return;
      }

      if (
        data.type === 'NAVIGATE_PAGE' &&
        (data.payload?.page === 'home' ||
          data.payload?.page === 'blog' ||
          data.payload?.page === 'contact' ||
          data.payload?.page === 'shop' ||
          data.payload?.page === 'course')
      ) {
        snap.onPreviewPageChange(data.payload.page);
        return;
      }

      if (
        data.type === 'FIELD_EDITED' &&
        typeof data.payload?.field === 'string' &&
        typeof data.payload?.value === 'string' &&
        isAllowedEditableField(data.payload.field)
      ) {
        snap.onInlineFieldEdit(data.payload.field, data.payload.value);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [bridgeToken]);

  const showStreamingBar = Boolean(streamProgress?.active || isGenerating);

  return (
    <div className="flex flex-col flex-1 min-h-0 min-w-0">
      {/* Preview Toolbar: Page Context + Device Viewport + Dark Mode + Direct Edit + Regions */}
      <div
        className={`${compact ? 'px-3.5 py-2.5' : 'px-4 sm:px-6 py-3'} bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5 min-w-0`}
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
          {/* Page View Switcher: Home | Blog | Contact Us | Shop | Course */}
          <div
            role="group"
            aria-label="Preview page template"
            className="flex flex-wrap items-center gap-0.5 p-1 bg-slate-100 rounded-lg max-w-full"
          >
            {(
              [
                { id: 'home', label: 'Home', icon: Home },
                { id: 'blog', label: 'Blog', icon: FileText },
                { id: 'contact', label: compact ? 'Contact' : 'Contact Us', icon: Mail },
                { id: 'shop', label: 'Shop', icon: ShoppingBag },
                { id: 'course', label: 'Course', icon: BookOpen },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onPreviewPageChange(id)}
                aria-pressed={previewPage === id}
                className={`min-h-[32px] ${compact ? 'px-2' : 'px-2 sm:px-2.5'} py-1 inline-flex items-center gap-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  previewPage === id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* Device Viewport Switcher: Desktop | Tablet | Mobile */}
          <div
            role="group"
            aria-label="Preview viewport size"
            className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
          >
            {(
              [
                { id: 'desktop', label: 'Desktop', icon: Monitor },
                { id: 'tablet', label: 'Tablet', icon: Tablet },
                { id: 'mobile', label: 'Mobile', icon: Smartphone },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onViewportChange(id)}
                aria-pressed={viewport === id}
                title={label}
                className={`min-h-[32px] ${compact ? 'px-2' : 'px-3'} py-1 inline-flex items-center gap-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewport === id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                {!compact && <span>{label}</span>}
              </button>
            ))}
          </div>

          {/* Live Light / Dark Mode Switcher */}
          {blueprint.darkMode.strategy !== 'off' && (
            <div
              role="group"
              aria-label="Preview color mode"
              className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
            >
              <button
                type="button"
                onClick={() => onColorModeChange('light')}
                aria-pressed={effectiveColorMode === 'light'}
                className={`min-h-[32px] px-2.5 py-1 inline-flex items-center gap-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  effectiveColorMode === 'light'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={() => onColorModeChange('dark')}
                aria-pressed={effectiveColorMode === 'dark'}
                className={`min-h-[32px] px-2.5 py-1 inline-flex items-center gap-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  effectiveColorMode === 'dark'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Dark</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 max-w-full">
          {headerScrollBehavior !== 'none' && (
            <button
              type="button"
              onClick={() => setForceScrolledPreview((prev) => !prev)}
              aria-pressed={forceScrolledPreview}
              className={`min-h-[34px] px-3 py-1 inline-flex items-center gap-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                forceScrolledPreview
                  ? 'border-blue-600 bg-blue-50 text-blue-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <ArrowDownToLine className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {forceScrolledPreview
                  ? headerScrollBehavior === 'hide-on-scroll'
                    ? 'Header Hidden'
                    : 'Scrolled State'
                  : headerScrollBehavior === 'hide-on-scroll'
                    ? 'Preview Scroll Hide'
                    : 'Preview Scrolled'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleDirectEditMode}
            aria-pressed={directEditMode}
            className={`min-h-[34px] px-3 py-1 inline-flex items-center gap-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              directEditMode
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{directEditMode ? 'Editing Text' : 'Direct Edit'}</span>
          </button>

          {!compact && (
            <button
              type="button"
              onClick={onTogglePluginRegions}
              aria-pressed={showPluginRegions}
              className={`min-h-[34px] px-3 py-1 inline-flex items-center gap-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showPluginRegions
                  ? 'border-blue-600 bg-blue-50 text-blue-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showPluginRegions ? 'Regions On' : 'Plugin Regions'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Direct Edit Helper Ribbon */}
      {directEditMode && (
        <div className="px-4 py-2 bg-blue-50 border-b border-blue-200 flex items-center justify-between gap-3 text-xs text-blue-900">
          <span>
            Click any highlighted text inside the preview to edit directly &middot; Press{' '}
            <kbd className="font-mono px-1 py-0.5 bg-white border border-blue-200 rounded">
              Enter
            </kbd>{' '}
            to save or{' '}
            <kbd className="font-mono px-1 py-0.5 bg-white border border-blue-200 rounded">
              Esc
            </kbd>{' '}
            to revert.
          </span>
          <button
            type="button"
            onClick={onToggleDirectEditMode}
            className="text-blue-700 hover:text-blue-950 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Done
          </button>
        </div>
      )}

      {/* Sandboxed Live Preview Frame */}
      <div
        className={`flex-1 bg-[#F1F5F9] ${compact ? 'p-3' : 'p-4 sm:p-6'} overflow-auto flex justify-center`}
      >
        <div
          className={`${VIEWPORT_WIDTH[viewport]} bg-white rounded-lg border border-slate-200 overflow-hidden transition-all duration-200 flex flex-col ${compact ? 'min-h-[560px]' : 'min-h-[640px] lg:min-h-[720px]'} relative`}
        >
          {/* Browser Address Bezel */}
          <div className="h-9 px-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-4 text-xs text-slate-500 shrink-0">
            <span className="font-mono truncate">
              https://{blueprint.slug || 'pressforge-theme'}.local
              {PREVIEW_PAGE_PATHS[previewPage]}
            </span>
            <span className="font-mono tabular-nums shrink-0">
              {PREVIEW_PAGE_TEMPLATES[previewPage]} &middot;{' '}
              {viewport === 'desktop' ? '1280px' : viewport === 'tablet' ? '768px' : '390px'}
            </span>
          </div>

          {/* Non-Blocking Live AI Streaming Ribbon */}
          {showStreamingBar && (
            <div
              aria-live="polite"
              className="px-3.5 py-2 bg-white border-b border-blue-200 flex items-center justify-between gap-3 text-xs shrink-0"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  aria-hidden="true"
                  className="w-3.5 h-3.5 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin shrink-0"
                />
                <span className="font-medium text-slate-800 truncate">
                  {streamProgress?.stageLabel || 'Synthesizing live theme preview...'}
                </span>
                {streamProgress && streamProgress.completedFields.length > 0 && (
                  <span className="hidden sm:inline font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                    &middot; {streamProgress.completedFields.length} sections streamed
                  </span>
                )}
              </div>

              {onCancelStream && (
                <button
                  type="button"
                  onClick={onCancelStream}
                  className="min-h-[26px] px-2 py-0.5 inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                  <span>Cancel</span>
                </button>
              )}
            </div>
          )}

          <div
            ref={iframeHostRef}
            className="relative w-full flex-1 min-h-[560px] overflow-hidden bg-white"
          >
            <iframe
              ref={iframeRef}
              title={`Live ${previewPage} preview of ${blueprint.themeName}`}
              sandbox="allow-scripts"
              srcDoc={srcDoc}
              className="border-0 bg-white block"
              style={
                needsViewportScale
                  ? {
                      width: `${targetViewportWidth}px`,
                      height: `${(100 / previewScale).toFixed(4)}%`,
                      transform: `scale(${previewScale.toFixed(6)})`,
                      transformOrigin: 'top left',
                    }
                  : {
                      width: '100%',
                      height: '100%',
                      minHeight: '560px',
                    }
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
}
