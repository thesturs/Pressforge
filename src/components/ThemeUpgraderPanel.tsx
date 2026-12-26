import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowUpDown,
  CheckCircle2,
  Download,
  FileArchive,
  GitMerge,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import type {
  ThemeUpgradeOptions,
  ThemeUpgradeResult,
  ThemeUpgradeStrategy,
  UploadedThemeAnalysis,
} from '../types/theme';

interface ThemeUpgraderPanelProps {
  analysis: UploadedThemeAnalysis | null;
  childAnalysis: UploadedThemeAnalysis | null;
  options: ThemeUpgradeOptions | null;
  plan: ThemeUpgradeResult | null;
  isMergeWorkflow: boolean;
  isAnalyzing: boolean;
  isDownloading: boolean;
  errorMessage: string | null;
  onSelectWorkflowMode: (mode: 'upgrade' | 'merge') => void;
  onUploadFile: (file: File, slot?: 'parent' | 'child') => Promise<void>;
  onLoadSampleLegacyZip: () => Promise<void>;
  onLoadSampleParentChildPair: () => Promise<void>;
  onSwapParentAndChild: () => void;
  onClearAnalysis: (slot?: 'all' | 'parent' | 'child') => void;
  onUpdateOptions: (updater: (prev: ThemeUpgradeOptions) => ThemeUpgradeOptions) => void;
  onDownloadUpgradedZip: () => Promise<void>;
  onRequestAiTips: () => Promise<void>;
  isLoadingAiTips: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ThemeUpgraderPanel({
  analysis,
  childAnalysis,
  options,
  plan,
  isMergeWorkflow,
  isAnalyzing,
  isDownloading,
  errorMessage,
  onSelectWorkflowMode,
  onUploadFile,
  onLoadSampleLegacyZip,
  onLoadSampleParentChildPair,
  onSwapParentAndChild,
  onClearAnalysis,
  onUpdateOptions,
  onDownloadUpgradedZip,
  onRequestAiTips,
  isLoadingAiTips,
}: ThemeUpgraderPanelProps) {
  const [draggingSlot, setDraggingSlot] = useState<'single' | 'parent' | 'child' | null>(null);
  const parentInputRef = useRef<HTMLInputElement>(null);
  const childInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange =
    (slot: 'parent' | 'child') => (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (file) {
        void onUploadFile(file, slot);
      }
    };

  const handleDragOver =
    (slot: 'single' | 'parent' | 'child') => (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setDraggingSlot(slot);
    };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDraggingSlot(null);
  };

  const handleDrop =
    (slot: 'parent' | 'child') => (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setDraggingSlot(null);
      const file = e.dataTransfer.files?.[0];
      if (file) {
        void onUploadFile(file, slot);
      }
    };

  const handleSelectStrategy = (strategy: ThemeUpgradeStrategy) => {
    if (strategy === 'merge-child-parent') {
      onSelectWorkflowMode('merge');
    } else {
      onSelectWorkflowMode('upgrade');
      onUpdateOptions((prev) => ({ ...prev, strategy }));
    }
  };

  const totalJunkCount =
    (analysis?.junkFilePaths.length ?? 0) +
    (isMergeWorkflow ? (childAnalysis?.junkFilePaths.length ?? 0) : 0);
  const totalDemoCount =
    (analysis?.demoClutterPaths.length ?? 0) +
    (isMergeWorkflow ? (childAnalysis?.demoClutterPaths.length ?? 0) : 0);

  const hasWooDetected = Boolean(
    analysis?.checks.hasWooCommerceSupport ||
      (isMergeWorkflow && childAnalysis?.checks.hasWooCommerceSupport),
  );
  const hasLdDetected = Boolean(
    analysis?.checks.hasLearnDashSupport ||
      (isMergeWorkflow && childAnalysis?.checks.hasLearnDashSupport),
  );
  const hasBuilderDetected = Boolean(
    analysis?.checks.hasPageBuilderSupport ||
      (isMergeWorkflow && childAnalysis?.checks.hasPageBuilderSupport),
  );

  const canShowConfigControls = Boolean(
    options &&
      plan &&
      (isMergeWorkflow ? analysis && childAnalysis : analysis),
  );

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
        <div className="space-y-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              WordPress Theme ZIP Upgrader
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Upgrade any theme to WP 6.7+ or safely merge a Child + Parent theme pair with
              child-first <code className="font-mono text-[11px]">functions.php</code> protection.
            </p>
          </div>

          {/* Workflow Entry Toggle: Upgrade Single Theme vs Merge Child + Parent */}
          <div
            role="tablist"
            aria-label="Theme upgrader workflow"
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isMergeWorkflow}
              onClick={() => onSelectWorkflowMode('upgrade')}
              className={`min-h-[34px] px-2 py-1 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                !isMergeWorkflow
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Archive className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Upgrade Theme</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isMergeWorkflow}
              onClick={() => onSelectWorkflowMode('merge')}
              className={`min-h-[34px] px-2 py-1 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                isMergeWorkflow
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GitMerge className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Merge Child + Parent</span>
            </button>
          </div>
        </div>

        <input
          ref={parentInputRef}
          type="file"
          accept=".zip,application/zip,application/x-zip-compressed"
          onChange={handleFileChange('parent')}
          className="sr-only"
          aria-label={isMergeWorkflow ? 'Upload Parent WordPress theme ZIP' : 'Upload WordPress theme ZIP'}
        />
        <input
          ref={childInputRef}
          type="file"
          accept=".zip,application/zip,application/x-zip-compressed"
          onChange={handleFileChange('child')}
          className="sr-only"
          aria-label="Upload Child WordPress theme ZIP"
        />

        {errorMessage && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* MODE A: MERGE CHILD + PARENT DUAL UPLOAD SLOTS */}
        {isMergeWorkflow ? (
          <div className="space-y-3">
            {/* Slot 1: Parent Theme ZIP */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">1. Parent Theme ZIP</span>
                {analysis && (
                  <button
                    type="button"
                    onClick={() => onClearAnalysis('parent')}
                    className="text-blue-600 hover:text-blue-800 font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" aria-hidden="true" />
                    <span>Replace</span>
                  </button>
                )}
              </div>

              {analysis ? (
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1">
                  <div className="text-xs font-semibold text-slate-900 truncate">
                    {analysis.headers.themeName}
                  </div>
                  <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                    v{analysis.headers.version} · /{analysis.slug} · {analysis.totalFiles} files ·{' '}
                    {formatBytes(analysis.archiveSizeBytes)}
                  </div>
                  {analysis.checks.isChildTheme && (
                    <div className="text-[11px] text-amber-700 flex items-center gap-1 pt-0.5">
                      <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>Has Template: {analysis.headers.template} (may be a Child theme)</span>
                    </div>
                  )}
                </div>
              ) : (
                <div
                  onDragOver={handleDragOver('parent')}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop('parent')}
                  className={`rounded-lg border border-dashed p-3.5 text-center transition-colors ${
                    draggingSlot === 'parent'
                      ? 'border-blue-600 bg-blue-50/70'
                      : 'border-slate-300 bg-slate-50/70 hover:border-slate-400'
                  }`}
                >
                  <p className="text-xs font-medium text-slate-700">
                    Drop Parent Theme .zip here
                  </p>
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => parentInputRef.current?.click()}
                    className="mt-2 min-h-[34px] px-3 py-1 rounded-md bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Choose Parent ZIP</span>
                  </button>
                </div>
              )}
            </div>

            {/* Slot 2: Child Theme ZIP */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">2. Child Theme ZIP</span>
                {childAnalysis && (
                  <button
                    type="button"
                    onClick={() => onClearAnalysis('child')}
                    className="text-blue-600 hover:text-blue-800 font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" aria-hidden="true" />
                    <span>Replace</span>
                  </button>
                )}
              </div>

              {childAnalysis ? (
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1">
                  <div className="text-xs font-semibold text-slate-900 truncate">
                    {childAnalysis.headers.themeName}
                  </div>
                  <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                    v{childAnalysis.headers.version} · /{childAnalysis.slug} ·{' '}
                    {childAnalysis.totalFiles} files · {formatBytes(childAnalysis.archiveSizeBytes)}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Template:{' '}
                    <span className="font-mono">
                      {childAnalysis.headers.template || 'not declared'}
                    </span>
                  </div>
                </div>
              ) : (
                <div
                  onDragOver={handleDragOver('child')}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop('child')}
                  className={`rounded-lg border border-dashed p-3.5 text-center transition-colors ${
                    draggingSlot === 'child'
                      ? 'border-blue-600 bg-blue-50/70'
                      : 'border-slate-300 bg-slate-50/70 hover:border-slate-400'
                  }`}
                >
                  <p className="text-xs font-medium text-slate-700">
                    Drop Child Theme .zip here
                  </p>
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => childInputRef.current?.click()}
                    className="mt-2 min-h-[34px] px-3 py-1 rounded-md bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Choose Child ZIP</span>
                  </button>
                </div>
              )}
            </div>

            {(analysis || childAnalysis) && (
              <button
                type="button"
                onClick={onSwapParentAndChild}
                className="w-full min-h-[34px] px-3 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                <span>Swap Parent &amp; Child Slots</span>
              </button>
            )}

            {(!analysis || !childAnalysis) && (
              <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2.5">
                <div className="text-xs font-semibold text-slate-800">
                  Test Child + Parent Merge instantly
                </div>
                <p className="text-xs text-slate-500">
                  Load a realistic legacy Parent + customized Child ZIP pair to inspect child-first{' '}
                  <code className="font-mono text-[11px]">functions.php</code> loading, collision
                  detection, and template diffs.
                </p>
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => void onLoadSampleParentChildPair()}
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <GitMerge className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                  <span>Load Sample Parent + Child Pair</span>
                </button>
              </div>
            )}
          </div>
        ) : !analysis ? (
          /* MODE B: SINGLE THEME DROPZONE (EMPTY STATE) */
          <div className="space-y-3">
            <div
              onDragOver={handleDragOver('single')}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop('parent')}
              className={`rounded-lg border border-dashed p-5 text-center transition-colors ${
                draggingSlot === 'single'
                  ? 'border-blue-600 bg-blue-50/70'
                  : 'border-slate-300 bg-slate-50/70 hover:border-slate-400'
              }`}
            >
              <div className="w-10 h-10 mx-auto rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-600 mb-3">
                {isAnalyzing ? (
                  <Loader2 className="w-5 h-5 animate-spin text-blue-600" aria-hidden="true" />
                ) : (
                  <FileArchive className="w-5 h-5" aria-hidden="true" />
                )}
              </div>
              <p className="text-sm font-semibold text-slate-900">
                {isAnalyzing ? 'Inspecting theme archive...' : 'Drop WordPress theme .zip here'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Standalone or Child theme · Up to 25 MB · Parsed locally
              </p>
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => parentInputRef.current?.click()}
                className="mt-4 min-h-[40px] px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Choose Theme ZIP</span>
              </button>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2.5">
              <div className="text-xs font-semibold text-slate-800">
                Want to preview how the upgrader works?
              </div>
              <p className="text-xs text-slate-500">
                Load a sample legacy WordPress 5.0 theme ZIP—or test merging a Parent + Child pair.
              </p>
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => void onLoadSampleLegacyZip()}
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Archive className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                  <span>Load Sample Legacy Theme ZIP</span>
                </button>
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => void onLoadSampleParentChildPair()}
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <GitMerge className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                  <span>Load Sample Parent + Child Pair</span>
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-1.5 text-xs text-slate-600">
              <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>Non-Destructive Code Protection</span>
              </div>
              <p>
                Existing templates, custom <code className="font-mono text-[11px]">functions.php</code>{' '}
                logic, and namespaces are preserved intact. All injected hooks are guarded with{' '}
                <code className="font-mono text-[11px]">function_exists()</code>.
              </p>
            </div>
          </div>
        ) : (
          /* SINGLE THEME LOADED SUMMARY CARD */
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 truncate">
                  {analysis.headers.themeName}
                </div>
                <div className="font-mono text-[11px] text-slate-500 tabular-nums mt-0.5">
                  v{analysis.headers.version} · /{analysis.slug} · {analysis.totalFiles} files ·{' '}
                  {formatBytes(analysis.archiveSizeBytes)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onClearAnalysis('all')}
                className="text-xs font-medium text-blue-600 hover:text-blue-800 inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>Swap ZIP</span>
              </button>
            </div>
            <div className="text-[11px] text-slate-600 pt-1 border-t border-slate-200/80">
              WP {analysis.headers.requiresAtLeast || 'unspecified'} · PHP{' '}
              {analysis.headers.requiresPhp || 'unspecified'} ·{' '}
              {analysis.checks.hasThemeJson
                ? `theme.json v${analysis.checks.themeJsonVersion ?? '?'}`
                : 'No theme.json'}
              {analysis.checks.isChildTheme && ` · Child of ${analysis.headers.template}`}
            </div>
          </div>
        )}

        {/* SHARED STRATEGY + MODERNIZATION CONTROLS WHEN READY */}
        {canShowConfigControls && options && plan && (
          <div className="space-y-5">
            {/* Strategy Selector: In-Place vs Zero-Touch Child vs Merge Child + Parent */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-700 block">
                Compatibility Strategy
              </span>
              <div
                role="radiogroup"
                aria-label="Theme upgrade strategy"
                className="grid grid-cols-1 gap-2"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={options.strategy === 'in-place'}
                  onClick={() => handleSelectStrategy('in-place')}
                  className={`text-left p-3 rounded-lg border transition-colors cursor-pointer min-h-[44px] ${
                    options.strategy === 'in-place'
                      ? 'border-blue-600 bg-blue-50/70'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-900">
                    In-Place Additive Upgrade
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    Keeps all templates &amp; custom functions.php intact; appends guarded WP 6.7+ module.
                  </div>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={options.strategy === 'child-theme'}
                  onClick={() => handleSelectStrategy('child-theme')}
                  className={`text-left p-3 rounded-lg border transition-colors cursor-pointer min-h-[44px] ${
                    options.strategy === 'child-theme'
                      ? 'border-blue-600 bg-blue-50/70'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-900">
                    Zero-Touch Child Theme
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    Leaves parent ZIP 100% unmodified; exports a standalone modernized child theme.
                  </div>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={options.strategy === 'merge-child-parent'}
                  onClick={() => handleSelectStrategy('merge-child-parent')}
                  className={`text-left p-3 rounded-lg border transition-colors cursor-pointer min-h-[44px] ${
                    options.strategy === 'merge-child-parent'
                      ? 'border-blue-600 bg-blue-50/70'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-900">
                    Merge Child + Parent Theme
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    Combines Parent &amp; Child into one standalone theme with child-first functions.php order.
                  </div>
                </button>
              </div>

              {options.strategy === 'child-theme' && (
                <div className="pt-1 space-y-1">
                  <label
                    htmlFor="upgrade-child-name"
                    className="text-[11px] font-semibold text-slate-700"
                  >
                    Child Theme Name
                  </label>
                  <input
                    id="upgrade-child-name"
                    type="text"
                    value={options.childThemeName}
                    onChange={(e) =>
                      onUpdateOptions((prev) => ({ ...prev, childThemeName: e.target.value }))
                    }
                    className="w-full min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>
              )}

              {options.strategy === 'merge-child-parent' && (
                <div className="pt-1 space-y-1">
                  <label
                    htmlFor="upgrade-merged-name"
                    className="text-[11px] font-semibold text-slate-700"
                  >
                    Merged Standalone Theme Name
                  </label>
                  <input
                    id="upgrade-merged-name"
                    type="text"
                    value={options.mergedThemeName}
                    onChange={(e) =>
                      onUpdateOptions((prev) => ({ ...prev, mergedThemeName: e.target.value }))
                    }
                    className="w-full min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>
              )}
            </div>

            {/* Modernization & Compatibility Toggles */}
            <div className="space-y-2.5 pt-3 border-t border-slate-200">
              <span className="text-xs font-semibold text-slate-700 block">
                Upgrades to Apply
              </span>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer p-2.5 rounded-lg border border-slate-200 bg-white">
                <input
                  type="checkbox"
                  checked={options.wpModernStandards}
                  onChange={(e) =>
                    onUpdateOptions((prev) => ({ ...prev, wpModernStandards: e.target.checked }))
                  }
                  className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-600"
                />
                <div>
                  <div className="font-semibold text-slate-900">
                    WordPress 6.7+ Headers &amp; theme.json v3
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Updates headers, safely merges theme.json v3, and guards HTML5/block supports.
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer p-2.5 rounded-lg border border-slate-200 bg-white">
                <input
                  type="checkbox"
                  checked={options.woocommerceCompat}
                  onChange={(e) =>
                    onUpdateOptions((prev) => ({ ...prev, woocommerceCompat: e.target.checked }))
                  }
                  className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-600"
                />
                <div>
                  <div className="font-semibold text-slate-900">
                    WooCommerce Storefront Compatibility
                    {hasWooDetected && (
                      <span className="font-normal text-emerald-700 ml-1">· Already detected</span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Guarded theme support, gallery zoom/lightbox/slider &amp; scoped product CSS.
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer p-2.5 rounded-lg border border-slate-200 bg-white">
                <input
                  type="checkbox"
                  checked={options.learnDashCompat}
                  onChange={(e) =>
                    onUpdateOptions((prev) => ({ ...prev, learnDashCompat: e.target.checked }))
                  }
                  className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-600"
                />
                <div>
                  <div className="font-semibold text-slate-900">
                    LearnDash 3.0 (LD30) Compatibility
                    {hasLdDetected && (
                      <span className="font-normal text-emerald-700 ml-1">· Already detected</span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Non-invasive LD30 body scope class, course grids &amp; progress bar styling.
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer p-2.5 rounded-lg border border-slate-200 bg-white">
                <input
                  type="checkbox"
                  checked={options.pageBuilderHooks}
                  onChange={(e) =>
                    onUpdateOptions((prev) => ({ ...prev, pageBuilderHooks: e.target.checked }))
                  }
                  className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-600"
                />
                <div>
                  <div className="font-semibold text-slate-900">
                    Page Builder Hooks
                    {hasBuilderDetected && (
                      <span className="font-normal text-emerald-700 ml-1">· Already detected</span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Elementor Pro locations + Bricks, Beaver Builder &amp; Divi full-width canvas.
                  </div>
                </div>
              </label>

              {options.strategy !== 'child-theme' && (
                <div className="p-2.5 rounded-lg border border-slate-200 bg-white space-y-2">
                  <div className="text-xs font-semibold text-slate-900">Safe Archive Cleanup</div>
                  <label className="flex items-center justify-between gap-2 text-xs text-slate-700 cursor-pointer">
                    <span className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={options.cleanJunkFiles}
                        disabled={totalJunkCount === 0}
                        onChange={(e) =>
                          onUpdateOptions((prev) => ({
                            ...prev,
                            cleanJunkFiles: e.target.checked,
                          }))
                        }
                        className="w-4 h-4 rounded border-slate-300 text-blue-600"
                      />
                      <span>Remove OS junk &amp; .bak files</span>
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {totalJunkCount}
                    </span>
                  </label>
                  <label className="flex items-center justify-between gap-2 text-xs text-slate-700 cursor-pointer">
                    <span className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={options.cleanDemoClutter}
                        disabled={totalDemoCount === 0}
                        onChange={(e) =>
                          onUpdateOptions((prev) => ({
                            ...prev,
                            cleanDemoClutter: e.target.checked,
                          }))
                        }
                        className="w-4 h-4 rounded border-slate-300 text-blue-600"
                      />
                      <span>Remove sample demo import files</span>
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {totalDemoCount}
                    </span>
                  </label>
                </div>
              )}
            </div>

            {/* Optional Advanced AI Tips Trigger */}
            <div className="pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => void onRequestAiTips()}
                disabled={isLoadingAiTips}
                className="w-full min-h-[38px] px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-xs font-semibold text-slate-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {isLoadingAiTips ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                )}
                <span>
                  {isLoadingAiTips
                    ? 'Generating AI Audit Tips...'
                    : 'Get AI Modernization Tips (Optional)'}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Sticky Bottom Export Bar when plan is ready */}
      {canShowConfigControls && plan && (
        <div className="px-5 py-3 bg-white border-t border-slate-200 space-y-2">
          <button
            type="button"
            onClick={() => void onDownloadUpgradedZip()}
            disabled={isDownloading}
            className="w-full min-h-[42px] px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {isDownloading ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="w-4 h-4" aria-hidden="true" />
            )}
            <span className="truncate">
              {isDownloading ? 'Packaging Archive...' : `Download ${plan.outputZipName}`}
            </span>
          </button>
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
            <span className="font-mono tabular-nums">
              +{plan.addedFiles.length} added · {plan.modifiedFiles.length}{' '}
              {plan.strategy === 'merge-child-parent' ? 'merged' : 'updated'} ·{' '}
              {plan.removedPaths.length} cleaned
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
