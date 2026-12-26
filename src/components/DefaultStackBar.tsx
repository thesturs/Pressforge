import { useState } from 'react';
import { BookmarkCheck, Cloud, HardDrive, RotateCcw, Save, Trash2 } from 'lucide-react';
import type { StudioDefaultStack } from '../types/theme';

interface DefaultStackBarProps {
  savedStack: StudioDefaultStack | null;
  isSignedIn: boolean;
  isCloudSynced: boolean;
  onSaveCurrentStack: () => Promise<void> | void;
  onApplySavedStack: () => void;
  onClearSavedStack: () => Promise<void> | void;
  compact?: boolean;
}

export function DefaultStackBar({
  savedStack,
  isSignedIn,
  isCloudSynced,
  onSaveCurrentStack,
  onApplySavedStack,
  onClearSavedStack,
  compact = false,
}: DefaultStackBarProps) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const handleSave = async () => {
    setBusy(true);
    try {
      await onSaveCurrentStack();
      showNotice(
        isSignedIn
          ? 'Saved to local browser & synced to your account.'
          : 'Saved locally in this browser.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleApply = () => {
    onApplySavedStack();
    showNotice('Applied your default plugins, header height, and setup stack.');
  };

  const handleClear = async () => {
    setBusy(true);
    try {
      await onClearSavedStack();
      showNotice('Cleared saved default stack.');
    } finally {
      setBusy(false);
    }
  };

  const enabledPluginCount = savedStack
    ? savedStack.pluginsInstaller.plugins.filter((p) => p.enabled).length
    : 0;

  return (
    <div
      className={`rounded-xl border border-slate-200 bg-slate-50/70 ${
        compact ? 'p-3' : 'p-3.5'
      } space-y-2.5`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <BookmarkCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>My Default Stack</span>
          </div>
          <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
            {savedStack
              ? `${enabledPluginCount} plugins · ${savedStack.chromeDefaults.headerHeightDesktopPx}px desktop header · ${savedStack.recentPostsConfig.columns}-col Recent Posts`
              : 'Save your plugin URLs, header heights, scroll rules, and standard setup to reuse on future themes.'}
          </p>
        </div>

        <span
          className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 shrink-0 pt-0.5"
          title={
            isSignedIn
              ? 'Stored locally and synced to your signed-in account'
              : 'Stored locally in this browser. Sign in with Google to sync across devices.'
          }
        >
          {isSignedIn && isCloudSynced ? (
            <>
              <Cloud className="w-3 h-3 text-emerald-600" />
              <span className="text-emerald-700">Synced</span>
            </>
          ) : (
            <>
              <HardDrive className="w-3 h-3 text-slate-400" />
              <span>Local</span>
            </>
          )}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={busy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-indigo-600 text-white hover:bg-indigo-700 transition-colors disabled:opacity-50 min-h-[32px]"
        >
          <Save className="w-3 h-3" />
          {savedStack ? 'Update My Stack' : 'Save Current Stack'}
        </button>

        {savedStack && (
          <>
            <button
              type="button"
              onClick={handleApply}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50 min-h-[32px]"
            >
              <RotateCcw className="w-3 h-3" />
              Apply My Stack
            </button>

            <button
              type="button"
              onClick={() => void handleClear()}
              disabled={busy}
              aria-label="Clear saved default stack"
              title="Clear saved default stack"
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-50 min-h-[32px]"
            >
              <Trash2 className="w-3 h-3" />
              Clear
            </button>
          </>
        )}
      </div>

      {feedback && (
        <p role="status" className="text-[11px] font-medium text-indigo-700">
          {feedback}
        </p>
      )}
    </div>
  );
}
