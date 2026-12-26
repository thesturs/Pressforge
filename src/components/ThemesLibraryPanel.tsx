import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  FolderKanban,
  FolderUp,
  GitBranch,
  History,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { WordPressThemeBlueprint } from '../types/theme';
import {
  normalizeGitHubThemeRepoUrl,
  normalizeGoogleDriveFolderUrl,
  sanitizeGitHubBranch,
} from '../utils/sanitizers';
import {
  bumpPatchVersion,
  filterTrackedThemes,
  formatReleaseDateShort,
  formatReleaseTargetLabel,
  getThemeTrackingSummary,
  updateThemeUpdateSources,
  type TrackedThemeFilter,
} from '../utils/themeTracker';

interface ThemesLibraryPanelProps {
  themes: WordPressThemeBlueprint[];
  activeThemeId: string;
  isSignedIn: boolean;
  cloudSyncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  localOnlyThemeIds: Set<string>;
  isExporting: boolean;
  onSelectTheme: (theme: WordPressThemeBlueprint, switchToPreview?: boolean) => void;
  onCreateNewTheme: () => void;
  onDuplicateTheme: (theme: WordPressThemeBlueprint) => void;
  onDeleteTheme: (id: string) => void;
  onUpdateThemeRecord: (updated: WordPressThemeBlueprint, notice?: string) => void;
  onOpenSaveToDriveForTheme: (theme: WordPressThemeBlueprint) => void;
  onExportThemeZip: (theme: WordPressThemeBlueprint) => void;
  onImportLocalToCloud: () => void;
}

const FILTER_OPTIONS: Array<{ id: TrackedThemeFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'drive', label: 'Google Drive' },
  { id: 'github', label: 'GitHub' },
  { id: 'both', label: 'Dual' },
  { id: 'unconfigured', label: 'Needs Setup' },
];

export function ThemesLibraryPanel({
  themes,
  activeThemeId,
  isSignedIn,
  cloudSyncStatus,
  localOnlyThemeIds,
  isExporting,
  onSelectTheme,
  onCreateNewTheme,
  onDuplicateTheme,
  onDeleteTheme,
  onUpdateThemeRecord,
  onOpenSaveToDriveForTheme,
  onExportThemeZip,
  onImportLocalToCloud,
}: ThemesLibraryPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<TrackedThemeFilter>('all');
  const [editingThemeId, setEditingThemeId] = useState<string | null>(null);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Inline Edit Sources draft state
  const [draftDriveUrl, setDraftDriveUrl] = useState('');
  const [draftDriveName, setDraftDriveName] = useState('');
  const [draftGhUrl, setDraftGhUrl] = useState('');
  const [draftGhBranch, setDraftGhBranch] = useState('main');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftError, setDraftError] = useState<string | null>(null);

  const filteredThemes = useMemo(
    () => filterTrackedThemes(themes, searchQuery, filter),
    [themes, searchQuery, filter],
  );

  const stats = useMemo(() => {
    let driveCount = 0;
    let ghCount = 0;
    let releasedCount = 0;
    for (const theme of themes) {
      const s = getThemeTrackingSummary(theme);
      if (s.hasDrive) driveCount += 1;
      if (s.hasGitHub) ghCount += 1;
      if (s.releaseCount > 0 || s.lastPublishedAt) releasedCount += 1;
    }
    return { total: themes.length, driveCount, ghCount, releasedCount };
  }, [themes]);

  const activeTheme = useMemo(
    () => themes.find((t) => t.id === activeThemeId) ?? themes[0] ?? null,
    [themes, activeThemeId],
  );

  const startEditingSources = (theme: WordPressThemeBlueprint) => {
    const summary = getThemeTrackingSummary(theme);
    setEditingThemeId(theme.id);
    setDraftDriveUrl(summary.driveFolderUrl ?? '');
    setDraftDriveName(summary.driveFolderName ?? '');
    setDraftGhUrl(summary.githubRepoUrl ?? '');
    setDraftGhBranch(summary.githubBranch || 'main');
    setDraftNotes(summary.releaseNotes);
    setDraftError(null);
  };

  const handleSaveSources = (e: FormEvent, theme: WordPressThemeBlueprint) => {
    e.preventDefault();
    const trimmedDrive = draftDriveUrl.trim();
    const trimmedGh = draftGhUrl.trim();

    if (trimmedDrive) {
      const driveCheck = normalizeGoogleDriveFolderUrl(trimmedDrive);
      if (!driveCheck.valid) {
        setDraftError(driveCheck.error || 'Please enter a valid Google Drive folder URL.');
        return;
      }
    }

    if (trimmedGh) {
      const ghCheck = normalizeGitHubThemeRepoUrl(trimmedGh);
      if (!ghCheck.valid) {
        setDraftError(ghCheck.error || 'Please enter a valid GitHub repository URL.');
        return;
      }
    }

    const updated = updateThemeUpdateSources(theme, {
      googleDriveFolderUrl: trimmedDrive,
      googleDriveFolderName: draftDriveName.trim(),
      githubRepoUrl: trimmedGh,
      githubBranch: sanitizeGitHubBranch(draftGhBranch, 'main'),
      releaseNotes: draftNotes.trim(),
    });

    onUpdateThemeRecord(updated, `Saved update sources for "${updated.themeName}"`);
    setEditingThemeId(null);
    setDraftError(null);
  };

  const handleBumpPatch = (theme: WordPressThemeBlueprint) => {
    const nextVersion = bumpPatchVersion(theme.version);
    const updated: WordPressThemeBlueprint = {
      ...theme,
      version: nextVersion,
      updatedAt: new Date().toISOString(),
    };
    onUpdateThemeRecord(updated, `Bumped "${theme.themeName}" to v${nextVersion}`);
  };

  const localOnlyCount = localOnlyThemeIds.size;

  return (
    <div className="flex-1 overflow-y-auto bg-[#F8F9FA] p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                My WordPress Themes
              </h1>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <Cloud
                  className={`w-3.5 h-3.5 ${isSignedIn ? 'text-blue-600' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                {isSignedIn
                  ? cloudSyncStatus === 'syncing'
                    ? 'Syncing to Cloud'
                    : cloudSyncStatus === 'error'
                      ? 'Sync paused'
                      : 'Cloud Synced'
                  : 'Saved in Browser'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Track every theme you create along with its saved Google Drive folder, GitHub repo,
              and release history.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isSignedIn && localOnlyCount > 0 && (
              <button
                type="button"
                onClick={onImportLocalToCloud}
                disabled={cloudSyncStatus === 'syncing'}
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100/70 disabled:opacity-60 text-blue-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CloudUpload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Sync {localOnlyCount} Local</span>
              </button>
            )}
            {activeTheme && (
              <button
                type="button"
                onClick={() => onDuplicateTheme(activeTheme)}
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Duplicate Active</span>
              </button>
            )}
            <button
              type="button"
              onClick={onCreateNewTheme}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>New Theme</span>
            </button>
          </div>
        </div>

        {/* Clean Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Tracked Themes', value: stats.total },
            { label: 'Drive Linked', value: stats.driveCount },
            { label: 'GitHub Linked', value: stats.ghCount },
            { label: 'With Releases', value: stats.releasedCount },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-lg bg-white border border-slate-200 px-3.5 py-2.5"
            >
              <div className="text-[11px] font-medium text-slate-500">{item.label}</div>
              <div className="font-display text-xl font-bold text-slate-900 tabular-nums mt-0.5">
                {item.value}
              </div>
            </div>
          ))}
        </div>

        {/* Search & Filter Row */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by theme name, slug, Drive folder, or GitHub repo..."
              aria-label="Search tracked themes"
              className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500"
            />
          </div>

          <div
            role="group"
            aria-label="Filter tracked themes by update source"
            className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg overflow-x-auto shrink-0"
          >
            {FILTER_OPTIONS.map((opt) => {
              const active = filter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilter(opt.id)}
                  className={`min-h-[30px] px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Themes List */}
        {filteredThemes.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center space-y-3">
            <FolderKanban className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-slate-900">
                No matching themes found
              </h2>
              <p className="text-xs text-slate-500">
                Try clearing your search or filter to view all tracked WordPress themes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setFilter('all');
              }}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <ul className="space-y-3" aria-label="Tracked WordPress themes">
            {filteredThemes.map((theme) => {
              const summary = getThemeTrackingSummary(theme);
              const isActive = theme.id === activeThemeId;
              const isLocalOnly = isSignedIn && localOnlyThemeIds.has(theme.id);
              const isEditing = editingThemeId === theme.id;
              const isHistoryOpen = expandedHistoryId === theme.id;
              const isConfirmingDelete = confirmDeleteId === theme.id;

              return (
                <li
                  key={theme.id}
                  className={`rounded-xl bg-white border transition-colors ${
                    isActive ? 'border-blue-400 shadow-xs' : 'border-slate-200'
                  }`}
                >
                  <div className="p-4 sm:p-5 space-y-4">
                    {/* Card Top Row */}
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display text-base font-bold text-slate-900 truncate">
                            {theme.themeName}
                          </h2>
                          <span className="font-mono text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded tabular-nums">
                            v{theme.version}
                          </span>
                          {isActive && (
                            <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                              Active
                            </span>
                          )}
                          {isLocalOnly && (
                            <span className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                              Local only
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500">
                          <span className="font-mono text-slate-600">{theme.slug}</span>
                          <span aria-hidden="true">·</span>
                          <span>Updated {formatReleaseDateShort(theme.updatedAt)}</span>
                          {summary.lastPublishedAt && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-emerald-700 font-medium">
                                Last released v{summary.lastPublishedVersion} ({formatReleaseTargetLabel(summary.lastPublishedTarget)}) on{' '}
                                {formatReleaseDateShort(summary.lastPublishedAt)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleBumpPatch(theme)}
                          title={`Bump version from v${theme.version} to v${bumpPatchVersion(theme.version)}`}
                          className="min-h-[32px] px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                          <span>Bump to v{bumpPatchVersion(theme.version)}</span>
                        </button>
                      </div>
                    </div>

                    {/* Saved Update Sources */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      <div className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2.5 flex items-start justify-between gap-2 min-w-0">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                            <FolderKanban className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                            <span>Saved Google Drive Folder</span>
                          </div>
                          {summary.hasDrive && summary.driveFolderUrl ? (
                            <div className="text-xs font-medium text-slate-900 truncate">
                              {summary.driveFolderName || 'Linked Drive Folder'}
                              <span className="ml-1.5 font-mono text-[10px] text-slate-500">
                                ({summary.driveFolderId?.slice(0, 8)}…)
                              </span>
                            </div>
                          ) : (
                            <div className="text-xs text-slate-400">Not linked yet</div>
                          )}
                        </div>
                        {summary.hasDrive && summary.driveFolderUrl && (
                          <a
                            href={summary.driveFolderUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open Google Drive folder for ${theme.themeName}`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-blue-700 hover:bg-white shrink-0"
                          >
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>

                      <div className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2.5 flex items-start justify-between gap-2 min-w-0">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                            <GitBranch className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                            <span>Saved GitHub Repository</span>
                          </div>
                          {summary.hasGitHub && summary.githubRepoUrl ? (
                            <div className="text-xs font-medium text-slate-900 truncate">
                              {summary.githubRepoSlug}
                              <span className="ml-1.5 font-mono text-[10px] text-slate-500">
                                · {summary.githubBranch}
                              </span>
                            </div>
                          ) : (
                            <div className="text-xs text-slate-400">Not linked yet</div>
                          )}
                        </div>
                        {summary.hasGitHub && summary.githubRepoUrl && (
                          <a
                            href={summary.githubRepoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open GitHub repository for ${theme.themeName}`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-blue-700 hover:bg-white shrink-0"
                          >
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>

                    {summary.releaseNotes && !isEditing && (
                      <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-md px-3 py-2">
                        <span className="font-semibold text-slate-700">Notes:</span>{' '}
                        {summary.releaseNotes}
                      </p>
                    )}

                    {/* Inline Edit Saved Sources Form */}
                    {isEditing && (
                      <form
                        onSubmit={(e) => handleSaveSources(e, theme)}
                        className="rounded-lg border border-blue-200 bg-blue-50/30 p-3.5 space-y-3"
                      >
                        <div className="text-xs font-semibold text-slate-900">
                          Edit Remembered Update Sources for {theme.themeName}
                        </div>

                        {draftError && (
                          <div
                            role="alert"
                            className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs text-amber-800 flex items-start gap-2"
                          >
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                            <span>{draftError}</span>
                          </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label
                              htmlFor={`edit-drive-name-${theme.id}`}
                              className="block text-[11px] font-semibold text-slate-700"
                            >
                              Google Drive Folder Name
                            </label>
                            <input
                              id={`edit-drive-name-${theme.id}`}
                              type="text"
                              value={draftDriveName}
                              onChange={(e) => setDraftDriveName(e.target.value)}
                              placeholder="e.g., Atelier Nord Theme Releases"
                              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                            />
                          </div>

                          <div className="space-y-1">
                            <label
                              htmlFor={`edit-drive-url-${theme.id}`}
                              className="block text-[11px] font-semibold text-slate-700"
                            >
                              Google Drive Folder URL
                            </label>
                            <input
                              id={`edit-drive-url-${theme.id}`}
                              type="url"
                              value={draftDriveUrl}
                              onChange={(e) => {
                                setDraftDriveUrl(e.target.value);
                                setDraftError(null);
                              }}
                              placeholder="https://drive.google.com/drive/folders/..."
                              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                            />
                          </div>

                          <div className="space-y-1">
                            <label
                              htmlFor={`edit-gh-url-${theme.id}`}
                              className="block text-[11px] font-semibold text-slate-700"
                            >
                              GitHub Repository URL
                            </label>
                            <input
                              id={`edit-gh-url-${theme.id}`}
                              type="url"
                              value={draftGhUrl}
                              onChange={(e) => {
                                setDraftGhUrl(e.target.value);
                                setDraftError(null);
                              }}
                              placeholder="https://github.com/your-org/your-theme"
                              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                            />
                          </div>

                          <div className="space-y-1">
                            <label
                              htmlFor={`edit-gh-branch-${theme.id}`}
                              className="block text-[11px] font-semibold text-slate-700"
                            >
                              GitHub Branch
                            </label>
                            <input
                              id={`edit-gh-branch-${theme.id}`}
                              type="text"
                              value={draftGhBranch}
                              onChange={(e) => setDraftGhBranch(e.target.value)}
                              placeholder="main"
                              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label
                            htmlFor={`edit-notes-${theme.id}`}
                            className="block text-[11px] font-semibold text-slate-700"
                          >
                            Client / Update Notes
                          </label>
                          <textarea
                            id={`edit-notes-${theme.id}`}
                            rows={2}
                            value={draftNotes}
                            onChange={(e) => setDraftNotes(e.target.value)}
                            placeholder="Optional reminder about live site URL, update schedule, or client notes..."
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 resize-y"
                          />
                        </div>

                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingThemeId(null);
                              setDraftError(null);
                            }}
                            className="min-h-[34px] px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="min-h-[34px] px-3.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Save Sources</span>
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Collapsible Release History */}
                    {isHistoryOpen && summary.releaseHistory.length > 0 && (
                      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                        <div className="text-[11px] font-semibold text-slate-700 flex items-center gap-1.5">
                          <History className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                          <span>Recent Releases ({summary.releaseHistory.length})</span>
                        </div>
                        <ul className="divide-y divide-slate-200/70">
                          {summary.releaseHistory.map((rel, idx) => (
                            <li
                              key={`${rel.publishedAt}-${rel.version}-${idx}`}
                              className="py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex flex-wrap items-center gap-2 min-w-0">
                                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                                  v{rel.version}
                                </span>
                                <span className="text-slate-600 font-medium">
                                  {formatReleaseTargetLabel(rel.target)}
                                </span>
                                <span className="font-mono text-[11px] text-slate-500 truncate">
                                  {rel.zipFilename}
                                </span>
                                {rel.folderName && (
                                  <span className="text-[11px] text-slate-500">
                                    → {rel.folderName}
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                                {formatReleaseDateShort(rel.publishedAt)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Card Action Bar */}
                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectTheme(theme, true)}
                          className="min-h-[34px] px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isActive ? 'Open Preview' : 'Load Theme'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenSaveToDriveForTheme(theme)}
                          className="min-h-[34px] px-3 py-1.5 rounded-md border border-blue-200 bg-blue-50/70 hover:bg-blue-50 text-blue-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <FolderUp className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {summary.hasDrive ? 'Update on Drive' : 'Save to Drive'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onExportThemeZip(theme)}
                          disabled={isExporting}
                          className="min-h-[34px] px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Export ZIP</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            isEditing ? setEditingThemeId(null) : startEditingSources(theme)
                          }
                          className="min-h-[34px] px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isEditing ? 'Close Editor' : 'Edit Sources'}</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        {summary.releaseCount > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedHistoryId(isHistoryOpen ? null : theme.id)
                            }
                            aria-expanded={isHistoryOpen}
                            className="min-h-[34px] px-2 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <History className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{summary.releaseCount}</span>
                            {isHistoryOpen ? (
                              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onDuplicateTheme(theme)}
                          aria-label={`Duplicate ${theme.themeName}`}
                          title="Duplicate theme"
                          className="p-2 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>

                        {themes.length > 1 &&
                          (isConfirmingDelete ? (
                            <div className="inline-flex items-center gap-1 pl-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteTheme(theme.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="min-h-[30px] px-2 py-1 rounded bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="min-h-[30px] px-2 py-1 rounded border border-slate-300 bg-white text-slate-600 text-[11px] font-medium cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(theme.id)}
                              aria-label={`Delete ${theme.themeName}`}
                              title="Delete tracked theme"
                              className="p-2 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          ))}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
