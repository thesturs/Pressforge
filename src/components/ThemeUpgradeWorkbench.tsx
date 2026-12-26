import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  CheckCircle2,
  Copy,
  FileCode2,
  GitMerge,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  AiAuditTip,
  ThemeUpgradeResult,
  UpgradeAuditCategory,
  UploadedThemeAnalysis,
} from '../types/theme';

interface ThemeUpgradeWorkbenchProps {
  analysis: UploadedThemeAnalysis | null;
  childAnalysis: UploadedThemeAnalysis | null;
  isMergeWorkflow: boolean;
  plan: ThemeUpgradeResult | null;
  aiTips: AiAuditTip[] | null;
  aiTipsError: string | null;
  isLoadingAiTips: boolean;
  onRequestAiTips: () => Promise<void>;
  onLoadSampleLegacyZip: () => Promise<void>;
  onLoadSampleParentChildPair: () => Promise<void>;
}

type WorkbenchView = 'audit' | 'files' | 'ai-tips';

export function ThemeUpgradeWorkbench({
  analysis,
  childAnalysis,
  isMergeWorkflow,
  plan,
  aiTips,
  aiTipsError,
  isLoadingAiTips,
  onRequestAiTips,
  onLoadSampleLegacyZip,
  onLoadSampleParentChildPair,
}: ThemeUpgradeWorkbenchProps) {
  const [view, setView] = useState<WorkbenchView>('audit');
  const [categoryFilter, setCategoryFilter] = useState<'all' | UpgradeAuditCategory>('all');
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null);
  const [diffMode, setDiffMode] = useState<'after' | 'compare'>('compare');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  useEffect(() => {
    if (isLoadingAiTips) {
      setView('ai-tips');
    }
  }, [isLoadingAiTips]);

  const allChangedFiles = useMemo(() => {
    if (!plan) return [];
    return [...plan.modifiedFiles, ...plan.addedFiles];
  }, [plan]);

  const activeFile = useMemo(() => {
    if (allChangedFiles.length === 0) return null;
    if (selectedFilePath) {
      const match = allChangedFiles.find((f) => f.path === selectedFilePath);
      if (match) return match;
    }
    return allChangedFiles[0];
  }, [allChangedFiles, selectedFilePath]);

  const filteredFindings = useMemo(() => {
    if (!plan) return [];
    if (categoryFilter === 'all') return plan.findings;
    return plan.findings.filter((f) => f.category === categoryFilter);
  }, [plan, categoryFilter]);

  const reviewCount = useMemo(
    () => (plan ? plan.findings.filter((f) => f.severity === 'review').length : 0),
    [plan],
  );

  const handleCopyCode = async (path: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedPath(path);
      window.setTimeout(() => setCopiedPath(null), 2000);
    } catch {
      // Ignore clipboard write restrictions
    }
  };

  const isReady = Boolean(analysis && plan && (!isMergeWorkflow || childAnalysis));

  if (!isReady || !analysis || !plan) {
    return (
      <div className="flex-1 overflow-auto p-6 sm:p-8 lg:p-10 bg-[#F8F9FA]">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4">
            <div className="w-11 h-11 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
              {isMergeWorkflow ? (
                <GitMerge className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Archive className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <h1 className="font-display text-2xl font-semibold text-slate-900">
                {isMergeWorkflow
                  ? 'Safely Merge a Child & Parent WordPress Theme'
                  : 'Modernize or Merge Existing WordPress Theme ZIPs'}
              </h1>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                {isMergeWorkflow
                  ? 'Upload both your Parent Theme ZIP and Child Theme ZIP in the left panel. PressForge Studio isolates Child functions.php in exact child-first load order, audits unguarded PHP symbol collisions, cascades CSS & theme.json, and lets you inspect every template override before download.'
                  : 'Upload any legacy, standalone, or child WordPress theme ZIP—or switch to Merge Child + Parent to combine two themes safely. All auditing, PHP collision checks, diffs, and ZIP exports run 100% locally in your browser.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="border border-slate-200 rounded-lg p-4 bg-[#F8F9FA]">
                <div className="font-mono text-xs text-slate-500 mb-1">01. Local Audit</div>
                <div className="text-sm font-semibold text-slate-900">
                  PHP &amp; Standards Scan
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  Detects missing theme.json v3, plugin gaps, PHP symbol collisions, __DIR__ path
                  shifts, and legacy hooks.
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-4 bg-[#F8F9FA]">
                <div className="font-mono text-xs text-slate-500 mb-1">02. Careful Code Merge</div>
                <div className="text-sm font-semibold text-slate-900">
                  Upgrade or Merge Pair
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  Keeps functions.php syntax &amp; child-first override order intact while layering
                  guarded WP 6.7+, WooCommerce &amp; LearnDash modules.
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-4 bg-[#F8F9FA]">
                <div className="font-mono text-xs text-slate-500 mb-1">03. Diff &amp; Export</div>
                <div className="text-sm font-semibold text-slate-900">
                  Inspect Before Download
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  Compare Parent vs. Merged files side-by-side, read UPGRADE-REPORT.md, and export a
                  ready ZIP.
                </p>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void onLoadSampleLegacyZip()}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Archive className="w-4 h-4" aria-hidden="true" />
                <span>Try Sample Legacy Theme ZIP</span>
              </button>
              <button
                type="button"
                onClick={() => void onLoadSampleParentChildPair()}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <GitMerge className="w-4 h-4 text-blue-600" aria-hidden="true" />
                <span>Try Merging Sample Parent + Child Pair</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#F8F9FA]">
      {/* Real Computed Metrics Strip */}
      <div className="px-4 sm:px-6 py-4 bg-white border-b border-slate-200">
        {plan.mergeSummary && (
          <div className="mb-3 pb-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5 text-slate-700">
              <GitMerge className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
              <span className="font-semibold text-slate-900">
                {plan.mergeSummary.parentThemeName} + {plan.mergeSummary.childThemeName}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums text-slate-600">
                {plan.mergeSummary.safePluggableOverrides.length} pluggable override
                {plan.mergeSummary.safePluggableOverrides.length === 1 ? '' : 's'} ·{' '}
                {plan.mergeSummary.overriddenTemplatePaths.length} template override
                {plan.mergeSummary.overriddenTemplatePaths.length === 1 ? '' : 's'}
              </span>
            </div>
            {plan.mergeSummary.collisionCount > 0 && (
              <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {plan.mergeSummary.collisionCount} PHP collision
                  {plan.mergeSummary.collisionCount === 1 ? '' : 's'} flagged for review
                </span>
              </span>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-lg border border-slate-200 px-3.5 py-2.5 bg-[#F8F9FA]">
            <div className="text-[11px] font-medium text-slate-500">Added Modules</div>
            <div className="font-mono text-lg font-semibold text-slate-900 tabular-nums mt-0.5">
              +{plan.addedFiles.length}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 px-3.5 py-2.5 bg-[#F8F9FA]">
            <div className="text-[11px] font-medium text-slate-500">
              {plan.strategy === 'merge-child-parent' ? 'Merged & Overridden' : 'Updated Files'}
            </div>
            <div className="font-mono text-lg font-semibold text-slate-900 tabular-nums mt-0.5">
              {plan.modifiedFiles.length}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 px-3.5 py-2.5 bg-[#F8F9FA]">
            <div className="text-[11px] font-medium text-slate-500">Clutter Cleaned</div>
            <div className="font-mono text-lg font-semibold text-slate-900 tabular-nums mt-0.5">
              {plan.removedPaths.length}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 px-3.5 py-2.5 bg-[#F8F9FA]">
            <div className="text-[11px] font-medium text-slate-500">Manual Review Items</div>
            <div
              className={`font-mono text-lg font-semibold tabular-nums mt-0.5 ${
                reviewCount > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {reviewCount}
            </div>
          </div>
        </div>

        {/* Sub-view Switcher */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Theme upgrader views"
            className="inline-flex items-center p-1 bg-slate-100 rounded-lg max-w-full overflow-x-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={view === 'audit'}
              onClick={() => setView('audit')}
              className={`min-h-[34px] px-2.5 sm:px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'audit'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="sm:hidden">Audit ({plan.findings.length})</span>
              <span className="hidden sm:inline">Audit Report ({plan.findings.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === 'files'}
              onClick={() => setView('files')}
              className={`min-h-[34px] px-2.5 sm:px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'files'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="sm:hidden">Files ({allChangedFiles.length})</span>
              <span className="hidden sm:inline">
                Changed &amp; Added Files ({allChangedFiles.length})
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === 'ai-tips'}
              onClick={() => setView('ai-tips')}
              className={`min-h-[34px] px-2.5 sm:px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'ai-tips'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>AI Tips</span>
              <span className="hidden sm:inline">
                {' '}
                {aiTips ? `(${aiTips.length})` : '(Optional)'}
              </span>
              {aiTips && <span className="sm:hidden"> ({aiTips.length})</span>}
            </button>
          </div>

          <div className="text-xs text-slate-500 font-mono tabular-nums truncate max-w-full">
            Output: <span className="text-slate-800 font-semibold">{plan.outputZipName}</span>
          </div>
        </div>
      </div>

      {/* VIEW 1: AUDIT REPORT */}
      {view === 'audit' && (
        <div className="flex-1 overflow-auto p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All Findings' },
                { id: 'modernization', label: 'Modernization' },
                { id: 'compatibility', label: 'Compatibility' },
                { id: 'deprecated', label: 'Deprecated & Debug' },
                { id: 'cleanup', label: 'Cleanup & Notices' },
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                aria-pressed={categoryFilter === cat.id}
                onClick={() => setCategoryFilter(cat.id)}
                className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                  categoryFilter === cat.id
                    ? 'border-blue-600 bg-blue-50 text-blue-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {filteredFindings.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-6 text-center text-sm text-slate-600">
              No findings in this category.
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
              {filteredFindings.map((item) => {
                const statusMeta =
                  item.severity === 'added'
                    ? { label: 'Added', color: 'text-emerald-700', Icon: CheckCircle2 }
                    : item.severity === 'preserved'
                      ? { label: 'Preserved', color: 'text-blue-700', Icon: ShieldCheck }
                      : item.severity === 'cleaned'
                        ? { label: 'Cleaned', color: 'text-slate-700', Icon: Trash2 }
                        : { label: 'Needs Review', color: 'text-amber-700', Icon: AlertTriangle };
                const StatusIcon = statusMeta.Icon;

                return (
                  <div key={item.id} className="p-4 flex items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${statusMeta.color}`}
                        >
                          <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{statusMeta.label}</span>
                        </span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-sm font-semibold text-slate-900">{item.title}</span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{item.detail}</p>
                      {item.filePath && (
                        <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {item.filePath}
                          {item.line ? `:${item.line}` : ''}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: CHANGED & ADDED FILES + DIFF VIEWER */}
      {view === 'files' && (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
          <div className="w-full lg:w-[270px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 overflow-y-auto p-3 space-y-1">
            {allChangedFiles.map((file) => {
              const selected = activeFile?.path === file.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedFilePath(file.path)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                    selected
                      ? 'border-blue-600 bg-blue-50/70 text-slate-900'
                      : 'border-transparent hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-medium truncate">{file.path}</span>
                    <span
                      className={`text-[11px] font-semibold shrink-0 ${
                        file.status === 'modified' ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      {file.status === 'modified' ? 'Updated' : 'New'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{file.summary}</p>
                </button>
              );
            })}
          </div>

          <div className="flex-1 min-w-0 flex flex-col overflow-hidden bg-white">
            {activeFile ? (
              <>
                <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-2">
                    <FileCode2 className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                    <span className="font-mono text-xs font-semibold text-slate-900 truncate">
                      {activeFile.path}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {activeFile.before !== undefined && (
                      <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md">
                        <button
                          type="button"
                          onClick={() => setDiffMode('compare')}
                          className={`px-2.5 py-1 text-[11px] font-semibold rounded cursor-pointer ${
                            diffMode === 'compare'
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600'
                          }`}
                        >
                          Before / After
                        </button>
                        <button
                          type="button"
                          onClick={() => setDiffMode('after')}
                          className={`px-2.5 py-1 text-[11px] font-semibold rounded cursor-pointer ${
                            diffMode === 'after'
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600'
                          }`}
                        >
                          Upgraded Only
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleCopyCode(activeFile.path, activeFile.after)}
                      className="min-h-[32px] px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedPath === activeFile.path ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {activeFile.before !== undefined && diffMode === 'compare' ? (
                  <div className="flex-1 grid grid-cols-1 xl:grid-cols-2 divide-y xl:divide-y-0 xl:divide-x divide-slate-200 overflow-auto">
                    <div className="min-w-0 flex flex-col">
                      <div className="px-4 py-1.5 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                        {plan.strategy === 'merge-child-parent'
                          ? 'Parent Theme File'
                          : 'Original Uploaded File'}
                      </div>
                      <pre className="p-4 text-xs font-mono text-slate-700 overflow-auto whitespace-pre-wrap break-words leading-relaxed">
                        {activeFile.before}
                      </pre>
                    </div>
                    <div className="min-w-0 flex flex-col">
                      <div className="px-4 py-1.5 bg-emerald-50/70 border-b border-slate-200 text-[11px] font-semibold text-emerald-900">
                        {plan.strategy === 'merge-child-parent'
                          ? 'Merged / Child Override Result'
                          : 'Upgraded File (Non-Destructive)'}
                      </div>
                      <pre className="p-4 text-xs font-mono text-slate-900 overflow-auto whitespace-pre-wrap break-words leading-relaxed">
                        {activeFile.after}
                      </pre>
                    </div>
                  </div>
                ) : (
                  <pre className="flex-1 p-4 text-xs font-mono text-slate-900 overflow-auto whitespace-pre-wrap break-words leading-relaxed">
                    {activeFile.after}
                  </pre>
                )}
              </>
            ) : (
              <div className="p-6 text-sm text-slate-500">Select a file to inspect.</div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 3: OPTIONAL ADVANCED AI MODERNIZATION TIPS */}
      {view === 'ai-tips' && (
        <div className="flex-1 overflow-auto p-4 sm:p-6">
          <div className="max-w-3xl mx-auto space-y-4">
            <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="max-w-xl">
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Optional AI Modernization Tips
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Sends only a redacted summary of theme headers, detected compatibility flags, and
                  static finding titles—never your full PHP source files—to suggest prioritized QA
                  and modernization steps.
                </p>
              </div>
              <button
                type="button"
                disabled={isLoadingAiTips}
                onClick={() => void onRequestAiTips()}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
              >
                {isLoadingAiTips ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{isLoadingAiTips ? 'Analyzing...' : 'Run AI Audit Tips'}</span>
              </button>
            </div>

            {aiTipsError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
              >
                {aiTipsError}
              </div>
            )}

            {aiTips && aiTips.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
                {aiTips.map((tip, idx) => (
                  <div key={`${tip.title}-${idx}`} className="p-4 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`font-semibold ${
                          tip.priority === 'high'
                            ? 'text-amber-700'
                            : tip.priority === 'medium'
                              ? 'text-blue-700'
                              : 'text-slate-600'
                        }`}
                      >
                        {tip.priority.toUpperCase()} priority
                      </span>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-500">{tip.area}</span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900">{tip.title}</div>
                    <p className="text-xs text-slate-600 leading-relaxed">{tip.recommendation}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
