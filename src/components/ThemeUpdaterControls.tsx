import {
  AlertCircle,
  CheckCircle2,
  FolderKanban,
  FolderUp,
  GitBranch,
  Globe,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type {
  ThemeUpdaterConfig,
  ThemeUpdaterPrimarySource,
  ThemeUpdaterSourceMode,
  WordPressThemeBlueprint,
} from '../types/theme';
import {
  normalizeGitHubThemeRepoUrl,
  normalizeGoogleDriveFolderUrl,
  normalizeThemeUpdateManifestUrl,
  resolveThemeUpdaterConfig,
  sanitizeGitHubBranch,
  sanitizePhpPrefix,
  sanitizeSlug,
} from '../utils/sanitizers';
import { getThemeUpdaterResolvedDetails } from '../utils/wpThemeUpdaterGenerator';

interface ThemeUpdaterControlsProps {
  blueprint: WordPressThemeBlueprint;
  onUpdateBlueprint: (updater: (prev: WordPressThemeBlueprint) => WordPressThemeBlueprint) => void;
  idPrefix: string;
  onOpenSaveToDrive?: () => void;
}

const SOURCE_MODE_OPTIONS: Array<{
  id: ThemeUpdaterSourceMode;
  label: string;
  caption: string;
}> = [
  { id: 'github', label: 'GitHub', caption: 'Releases / Branch' },
  { id: 'google-drive', label: 'Google Drive', caption: 'Shared Folder' },
  { id: 'github-and-drive', label: 'GitHub + Drive', caption: 'Dual Fallback' },
  { id: 'json-manifest', label: 'Custom JSON', caption: 'Self-Hosted HTTPS' },
];

export function ThemeUpdaterControls({
  blueprint,
  onUpdateBlueprint,
  idPrefix,
  onOpenSaveToDrive,
}: ThemeUpdaterControlsProps) {
  const updater = resolveThemeUpdaterConfig(blueprint.themeUpdater);
  const details = getThemeUpdaterResolvedDetails(blueprint);
  const slug = sanitizeSlug(blueprint.slug || blueprint.themeName);
  const fnUpper = sanitizePhpPrefix(slug).toUpperCase();

  const ghCheck = normalizeGitHubThemeRepoUrl(updater.githubRepoUrl);
  const driveCheck = normalizeGoogleDriveFolderUrl(updater.googleDriveFolderUrl);
  const manifestCheck = normalizeThemeUpdateManifestUrl(updater.manifestUrl);

  const showGitHub =
    updater.sourceMode === 'github' || updater.sourceMode === 'github-and-drive';
  const showDrive =
    updater.sourceMode === 'google-drive' || updater.sourceMode === 'github-and-drive';
  const showManifest = updater.sourceMode === 'json-manifest';

  const patchUpdater = (patch: Partial<ThemeUpdaterConfig>) => {
    onUpdateBlueprint((prev) => {
      const current = resolveThemeUpdaterConfig(prev.themeUpdater);
      return {
        ...prev,
        themeUpdater: {
          ...current,
          ...patch,
        },
      };
    });
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <label
          htmlFor={`${idPrefix}-theme-updater-enabled`}
          className="flex items-start gap-2.5 cursor-pointer flex-1"
        >
          <input
            id={`${idPrefix}-theme-updater-enabled`}
            type="checkbox"
            checked={updater.enabled}
            onChange={(e) => patchUpdater({ enabled: e.target.checked })}
            className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <div>
            <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <RefreshCw className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>Theme Auto-Updates (WordPress Core)</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
              Update this theme natively in{' '}
              <span className="font-medium text-slate-700">Dashboard → Updates</span> &amp;{' '}
              <span className="font-medium text-slate-700">Appearance → Themes</span> from GitHub, a
              shared Google Drive folder, or both.
            </p>
          </div>
        </label>

        <span
          className={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded border ${
            details.isActive
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : updater.enabled
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : 'bg-slate-50 text-slate-500 border-slate-200'
          }`}
        >
          {details.isActive ? 'Ready' : updater.enabled ? 'Add URL' : 'Off'}
        </span>
      </div>

      {updater.enabled && (
        <div className="space-y-3 pt-2 border-t border-slate-100">
          {/* Update Source Mode Selector */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold text-slate-700">
              Update Source
            </span>
            <div
              className="grid grid-cols-2 gap-1.5"
              role="radiogroup"
              aria-label="Theme update source mode"
            >
              {SOURCE_MODE_OPTIONS.map((opt) => {
                const active = updater.sourceMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => patchUpdater({ sourceMode: opt.id })}
                    className={`text-left px-2.5 py-2 rounded-md border transition-colors ${
                      active
                        ? 'border-blue-500 bg-blue-50/70 text-blue-900'
                        : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    <div className="text-xs font-semibold leading-tight">{opt.label}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5 leading-tight">
                      {opt.caption}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* GitHub Repository Config */}
          {showGitHub && (
            <div className="rounded-md border border-slate-200 bg-slate-50/60 p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={`${idPrefix}-updater-gh-url`}
                  className="flex items-center gap-1.5 text-xs font-semibold text-slate-800"
                >
                  <GitBranch className="w-3.5 h-3.5 text-slate-600" />
                  <span>GitHub Repository URL</span>
                </label>
                {updater.githubRepoUrl.trim() && ghCheck.valid && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700">
                    <CheckCircle2 className="w-3 h-3" />
                    {ghCheck.owner}/{ghCheck.repo}
                  </span>
                )}
              </div>

              <input
                id={`${idPrefix}-updater-gh-url`}
                type="url"
                value={updater.githubRepoUrl}
                onChange={(e) => {
                  const raw = e.target.value;
                  const parsed = normalizeGitHubThemeRepoUrl(raw);
                  patchUpdater({
                    githubRepoUrl: raw,
                    ...(parsed.valid && parsed.detectedBranch
                      ? { githubBranch: parsed.detectedBranch }
                      : {}),
                  });
                }}
                placeholder="https://github.com/your-org/your-theme"
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />

              {updater.githubRepoUrl.trim() && !ghCheck.valid && ghCheck.error && (
                <p className="flex items-start gap-1 text-[11px] text-amber-700">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{ghCheck.error}</span>
                </p>
              )}

              <div className="flex items-center gap-2">
                <label
                  htmlFor={`${idPrefix}-updater-gh-branch`}
                  className="text-[11px] font-medium text-slate-600 shrink-0"
                >
                  Fallback Branch
                </label>
                <input
                  id={`${idPrefix}-updater-gh-branch`}
                  type="text"
                  value={updater.githubBranch}
                  onChange={(e) =>
                    patchUpdater({
                      githubBranch: sanitizeGitHubBranch(e.target.value, 'main'),
                    })
                  }
                  placeholder="main"
                  className="w-28 px-2 py-1 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
                <span className="text-[10px] text-slate-500 leading-tight">
                  Checks latest GitHub Release first, then branch <code className="text-[10px]">style.css</code>
                </span>
              </div>
            </div>
          )}

          {/* Google Drive Shared Folder Config */}
          {showDrive && (
            <div className="rounded-md border border-slate-200 bg-slate-50/60 p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={`${idPrefix}-updater-drive-url`}
                  className="flex items-center gap-1.5 text-xs font-semibold text-slate-800"
                >
                  <FolderKanban className="w-3.5 h-3.5 text-slate-600" />
                  <span>Google Drive Shared Folder URL</span>
                </label>
                {updater.googleDriveFolderUrl.trim() && driveCheck.valid && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700">
                    <CheckCircle2 className="w-3 h-3" />
                    Folder ID detected
                  </span>
                )}
              </div>

              <input
                id={`${idPrefix}-updater-drive-url`}
                type="url"
                value={updater.googleDriveFolderUrl}
                onChange={(e) => patchUpdater({ googleDriveFolderUrl: e.target.value })}
                placeholder="https://drive.google.com/drive/folders/YOUR_FOLDER_ID"
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />

              {updater.googleDriveFolderUrl.trim() && !driveCheck.valid && driveCheck.error && (
                <p className="flex items-start gap-1 text-[11px] text-amber-700">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{driveCheck.error}</span>
                </p>
              )}

              <div className="flex items-center gap-2">
                <label
                  htmlFor={`${idPrefix}-updater-drive-name`}
                  className="text-[11px] font-medium text-slate-600 shrink-0"
                >
                  Folder Label
                </label>
                <input
                  id={`${idPrefix}-updater-drive-name`}
                  type="text"
                  value={updater.googleDriveFolderName ?? ''}
                  onChange={(e) => patchUpdater({ googleDriveFolderName: e.target.value })}
                  placeholder="e.g., Client Theme Releases"
                  className="flex-1 min-w-0 px-2 py-1 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
              </div>

              {onOpenSaveToDrive && (
                <button
                  type="button"
                  onClick={onOpenSaveToDrive}
                  className="w-full min-h-[34px] px-3 py-1.5 inline-flex items-center justify-center gap-1.5 rounded-md border border-blue-200 bg-white hover:bg-blue-50 text-blue-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <FolderUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Publish to Google Drive &amp; Auto-Fill</span>
                </button>
              )}

              <p className="text-[10px] text-slate-500 leading-relaxed">
                Share the folder as <strong className="text-slate-700">Anyone with the link can view</strong> and
                upload <code className="text-[10px] text-slate-700">{slug}-v1.1.0.zip</code> (and optional{' '}
                <code className="text-[10px] text-slate-700">theme-update.json</code>, bundled in your ZIP). Works with
                zero API key, or add an optional Drive API key inside WordPress Admin.
              </p>
            </div>
          )}

          {/* Dual-Source Primary Selector */}
          {updater.sourceMode === 'github-and-drive' && (
            <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-md border border-slate-200 bg-white">
              <span className="text-[11px] font-medium text-slate-700">
                Primary Source (when both have same version)
              </span>
              <div className="inline-flex rounded-md border border-slate-200 overflow-hidden">
                {(['github', 'google-drive'] as ThemeUpdaterPrimarySource[]).map((src) => {
                  const active = updater.primarySource === src;
                  return (
                    <button
                      key={src}
                      type="button"
                      onClick={() => patchUpdater({ primarySource: src })}
                      className={`px-2 py-1 text-[11px] font-medium transition-colors ${
                        active
                          ? 'bg-blue-600 text-white'
                          : 'bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {src === 'github' ? 'GitHub' : 'Google Drive'}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Custom HTTPS JSON Manifest Config */}
          {showManifest && (
            <div className="rounded-md border border-slate-200 bg-slate-50/60 p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={`${idPrefix}-updater-manifest-url`}
                  className="flex items-center gap-1.5 text-xs font-semibold text-slate-800"
                >
                  <Globe className="w-3.5 h-3.5 text-slate-600" />
                  <span>HTTPS JSON Manifest URL</span>
                </label>
                {updater.manifestUrl.trim() && manifestCheck.valid && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700">
                    <CheckCircle2 className="w-3 h-3" />
                    HTTPS Valid
                  </span>
                )}
              </div>

              <input
                id={`${idPrefix}-updater-manifest-url`}
                type="url"
                value={updater.manifestUrl}
                onChange={(e) => patchUpdater({ manifestUrl: e.target.value })}
                placeholder="https://updates.yourdomain.com/theme-update.json"
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />

              {updater.manifestUrl.trim() && !manifestCheck.valid && manifestCheck.error && (
                <p className="flex items-start gap-1 text-[11px] text-amber-700">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{manifestCheck.error}</span>
                </p>
              )}

              <p className="text-[10px] text-slate-500 leading-relaxed">
                A starter <code className="text-[10px] text-slate-700">theme-update.json</code> template is included in
                your exported ZIP with <code className="text-[10px]">version</code>,{' '}
                <code className="text-[10px]">package</code>, and <code className="text-[10px]">url</code> fields.
              </p>
            </div>
          )}

          {/* Export Preview & Security Callout */}
          <div className="rounded-md bg-slate-50 border border-slate-200/80 p-2.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Safe WordPress Core Integration</span>
            </div>
            <p className="text-[10px] text-slate-600 leading-relaxed">
              {details.isActive ? (
                <>
                  Exports <code className="text-[10px]">inc/theme-updater.php</code> +{' '}
                  <code className="text-[10px]">Update URI</code> in <code className="text-[10px]">style.css</code>{' '}
                  and a <strong className="text-slate-800">Check for Updates Now</strong> card under{' '}
                  <strong className="text-slate-800">Appearance → Theme Setup</strong>.
                </>
              ) : (
                <>
                  Enter a valid HTTPS repository, Google Drive folder, or manifest link above to include{' '}
                  <code className="text-[10px]">inc/theme-updater.php</code> in your exported ZIP.
                </>
              )}
            </p>
            <p className="text-[10px] text-slate-500 leading-relaxed">
              Private GitHub tokens &amp; Google Drive API keys are never embedded in your ZIP—configure them safely
              in <strong className="text-slate-700">Appearance → Theme Setup</strong> or{' '}
              <code className="text-[10px]">wp-config.php</code> ({fnUpper}_GITHUB_TOKEN / {fnUpper}_GDRIVE_API_KEY).
            </p>
            {updater.lastPublishedVersion && (
              <p className="text-[10px] text-emerald-700 font-medium pt-0.5">
                Last saved release: v{updater.lastPublishedVersion}
                {updater.lastReleaseZipName ? ` (${updater.lastReleaseZipName})` : ''}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
