import type {
  ThemeReleaseRecord,
  ThemeReleaseTarget,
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
  sanitizeSlug,
  sanitizeVersion,
} from './sanitizers';

export type TrackedThemeFilter = 'all' | 'drive' | 'github' | 'both' | 'unconfigured';

export const MAX_LOCAL_THEMES = 30;
export const MAX_RELEASE_HISTORY = 12;

export interface ThemeTrackingSummary {
  hasDrive: boolean;
  hasGitHub: boolean;
  hasManifest: boolean;
  driveFolderId: string | null;
  driveFolderName: string | null;
  driveFolderUrl: string | null;
  githubRepoSlug: string | null;
  githubBranch: string;
  githubRepoUrl: string | null;
  manifestUrl: string | null;
  updaterEnabled: boolean;
  sourceMode: ThemeUpdaterSourceMode;
  primarySource: ThemeUpdaterPrimarySource;
  lastRelease: ThemeReleaseRecord | null;
  lastPublishedAt: string | null;
  lastPublishedVersion: string | null;
  lastPublishedTarget: ThemeReleaseTarget | null;
  lastReleaseZipName: string | null;
  releaseNotes: string;
  releaseCount: number;
  releaseHistory: ThemeReleaseRecord[];
  needsVersionBump: boolean;
  suggestedNextVersion: string;
}

export function bumpPatchVersion(version: string): string {
  const clean = sanitizeVersion(version, '1.0.0');
  const match = clean.match(/^(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!match) return '1.0.1';
  const major = Number.parseInt(match[1], 10);
  const minor = Number.parseInt(match[2], 10);
  const patch = match[3] ? Number.parseInt(match[3], 10) : 0;
  return `${major}.${minor}.${patch + 1}`;
}

export function bumpMinorVersion(version: string): string {
  const clean = sanitizeVersion(version, '1.0.0');
  const match = clean.match(/^(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!match) return '1.1.0';
  const major = Number.parseInt(match[1], 10);
  const minor = Number.parseInt(match[2], 10);
  return `${major}.${minor + 1}.0`;
}

export function getThemeTrackingSummary(bp: WordPressThemeBlueprint): ThemeTrackingSummary {
  const updater = resolveThemeUpdaterConfig(bp.themeUpdater);
  const ghCheck = normalizeGitHubThemeRepoUrl(updater.githubRepoUrl);
  const driveCheck = normalizeGoogleDriveFolderUrl(updater.googleDriveFolderUrl);
  const manifestCheck = normalizeThemeUpdateManifestUrl(updater.manifestUrl);

  const history = Array.isArray(updater.releaseHistory) ? updater.releaseHistory : [];
  const lastRelease = history[0] ?? null;
  const lastPublishedVersion = updater.lastPublishedVersion ?? lastRelease?.version ?? null;
  const lastPublishedAt = updater.lastPublishedAt ?? lastRelease?.publishedAt ?? null;
  const lastPublishedTarget = updater.lastPublishedTarget ?? lastRelease?.target ?? null;
  const lastReleaseZipName = updater.lastReleaseZipName ?? lastRelease?.zipFilename ?? null;

  const currentVersion = sanitizeVersion(bp.version, '1.0.0');
  const needsVersionBump = Boolean(lastPublishedVersion && lastPublishedVersion === currentVersion);

  return {
    hasDrive: driveCheck.valid,
    hasGitHub: ghCheck.valid,
    hasManifest: manifestCheck.valid,
    driveFolderId: driveCheck.valid ? driveCheck.folderId : null,
    driveFolderName: driveCheck.valid ? updater.googleDriveFolderName?.trim() || null : null,
    driveFolderUrl: driveCheck.valid ? driveCheck.canonicalUrl : null,
    githubRepoSlug: ghCheck.valid ? `${ghCheck.owner}/${ghCheck.repo}` : null,
    githubBranch: ghCheck.detectedBranch || updater.githubBranch || 'main',
    githubRepoUrl: ghCheck.valid ? ghCheck.canonicalUrl : null,
    manifestUrl: manifestCheck.valid ? manifestCheck.normalizedUrl : null,
    updaterEnabled: updater.enabled,
    sourceMode: updater.sourceMode,
    primarySource: updater.primarySource,
    lastRelease,
    lastPublishedAt,
    lastPublishedVersion,
    lastPublishedTarget,
    lastReleaseZipName,
    releaseNotes: updater.releaseNotes?.trim() || '',
    releaseCount: history.length,
    releaseHistory: history,
    needsVersionBump,
    suggestedNextVersion: needsVersionBump ? bumpPatchVersion(currentVersion) : currentVersion,
  };
}

export interface UpdateThemeSourcesPatch {
  googleDriveFolderUrl?: string;
  googleDriveFolderName?: string;
  githubRepoUrl?: string;
  githubBranch?: string;
  manifestUrl?: string;
  primarySource?: ThemeUpdaterPrimarySource;
  releaseNotes?: string;
  enabled?: boolean;
}

export function updateThemeUpdateSources(
  bp: WordPressThemeBlueprint,
  patch: UpdateThemeSourcesPatch,
): WordPressThemeBlueprint {
  const current = resolveThemeUpdaterConfig(bp.themeUpdater);

  const nextDriveRaw =
    patch.googleDriveFolderUrl !== undefined
      ? patch.googleDriveFolderUrl.trim()
      : current.googleDriveFolderUrl;
  const driveCheck = normalizeGoogleDriveFolderUrl(nextDriveRaw);
  const safeDriveUrl = driveCheck.valid ? driveCheck.canonicalUrl : nextDriveRaw === '' ? '' : current.googleDriveFolderUrl;

  const nextDriveName =
    patch.googleDriveFolderName !== undefined
      ? patch.googleDriveFolderName.trim().slice(0, 120)
      : current.googleDriveFolderName?.trim() || '';

  const nextGhRaw =
    patch.githubRepoUrl !== undefined ? patch.githubRepoUrl.trim() : current.githubRepoUrl;
  const ghCheck = normalizeGitHubThemeRepoUrl(nextGhRaw);
  const safeGhUrl = ghCheck.valid ? ghCheck.canonicalUrl : nextGhRaw === '' ? '' : current.githubRepoUrl;

  const nextBranch = sanitizeGitHubBranch(
    patch.githubBranch !== undefined
      ? patch.githubBranch
      : ghCheck.detectedBranch || current.githubBranch,
    'main',
  );

  const nextManifestRaw =
    patch.manifestUrl !== undefined ? patch.manifestUrl.trim() : current.manifestUrl;
  const manifestCheck = normalizeThemeUpdateManifestUrl(nextManifestRaw);
  const safeManifestUrl = manifestCheck.valid
    ? manifestCheck.normalizedUrl
    : nextManifestRaw === ''
      ? ''
      : current.manifestUrl;

  let nextSourceMode: ThemeUpdaterSourceMode = current.sourceMode;
  if (driveCheck.valid && ghCheck.valid) {
    nextSourceMode = 'github-and-drive';
  } else if (driveCheck.valid && !ghCheck.valid) {
    nextSourceMode = 'google-drive';
  } else if (ghCheck.valid && !driveCheck.valid) {
    nextSourceMode = 'github';
  } else if (manifestCheck.valid) {
    nextSourceMode = 'json-manifest';
  }

  const nextPrimarySource: ThemeUpdaterPrimarySource =
    patch.primarySource ??
    (nextSourceMode === 'google-drive'
      ? 'google-drive'
      : nextSourceMode === 'github'
        ? 'github'
        : current.primarySource);

  const hasAnySource = driveCheck.valid || ghCheck.valid || manifestCheck.valid;
  const nextEnabled = patch.enabled !== undefined ? patch.enabled : hasAnySource ? true : current.enabled;

  const nextNotes =
    patch.releaseNotes !== undefined
      ? patch.releaseNotes.trim().slice(0, 400)
      : current.releaseNotes?.trim() || '';

  return {
    ...bp,
    themeUpdater: resolveThemeUpdaterConfig({
      ...current,
      enabled: nextEnabled,
      sourceMode: nextSourceMode,
      primarySource: nextPrimarySource,
      googleDriveFolderUrl: safeDriveUrl,
      googleDriveFolderName: safeDriveUrl ? nextDriveName : '',
      githubRepoUrl: safeGhUrl,
      githubBranch: nextBranch,
      manifestUrl: safeManifestUrl,
      releaseNotes: nextNotes,
    }),
    updatedAt: new Date().toISOString(),
  };
}

export interface RecordReleaseInput {
  target: ThemeReleaseTarget;
  zipFilename: string;
  version?: string;
  publishedAt?: string;
  folderName?: string;
  folderUrl?: string;
  githubRepoUrl?: string;
  note?: string;
}

export function recordThemeRelease(
  bp: WordPressThemeBlueprint,
  entry: RecordReleaseInput,
): WordPressThemeBlueprint {
  const current = resolveThemeUpdaterConfig(bp.themeUpdater);
  const version = sanitizeVersion(entry.version ?? bp.version, '1.0.0');
  const publishedAt = entry.publishedAt ?? new Date().toISOString();
  const zipFilename = entry.zipFilename.trim().slice(0, 100) || `${sanitizeSlug(bp.slug)}-v${version}.zip`;

  const driveCheck = normalizeGoogleDriveFolderUrl(entry.folderUrl ?? current.googleDriveFolderUrl);
  const ghCheck = normalizeGitHubThemeRepoUrl(entry.githubRepoUrl ?? current.githubRepoUrl);

  const record: ThemeReleaseRecord = {
    version,
    target: entry.target,
    zipFilename,
    publishedAt,
    ...(entry.folderName?.trim()
      ? { folderName: entry.folderName.trim().slice(0, 120) }
      : current.googleDriveFolderName
        ? { folderName: current.googleDriveFolderName }
        : {}),
    ...(driveCheck.valid ? { folderUrl: driveCheck.canonicalUrl } : {}),
    ...(ghCheck.valid ? { githubRepoUrl: ghCheck.canonicalUrl } : {}),
    ...(entry.note?.trim() ? { note: entry.note.trim().slice(0, 200) } : {}),
  };

  const existingHistory = Array.isArray(current.releaseHistory) ? current.releaseHistory : [];
  const nextHistory = [record, ...existingHistory].slice(0, MAX_RELEASE_HISTORY);

  return {
    ...bp,
    version,
    themeUpdater: resolveThemeUpdaterConfig({
      ...current,
      ...(record.folderName ? { googleDriveFolderName: record.folderName } : {}),
      ...(record.folderUrl ? { googleDriveFolderUrl: record.folderUrl } : {}),
      lastPublishedAt: publishedAt,
      lastPublishedVersion: version,
      lastPublishedTarget: entry.target,
      lastReleaseZipName: zipFilename,
      releaseHistory: nextHistory,
    }),
    updatedAt: publishedAt,
  };
}

function generateUniqueThemeId(slug: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${sanitizeSlug(slug).slice(0, 24)}-${Date.now().toString(36)}-${rand}`;
}

export function createDuplicateThemeBlueprint(
  source: WordPressThemeBlueprint,
  options?: { themeName?: string; preserveSources?: boolean },
): WordPressThemeBlueprint {
  const cleanName = (options?.themeName?.trim() || `${source.themeName} Copy`).slice(0, 64);
  const slug = sanitizeSlug(cleanName);
  const now = new Date().toISOString();
  const baseUpdater = resolveThemeUpdaterConfig(source.themeUpdater);

  return {
    ...source,
    id: generateUniqueThemeId(slug),
    themeName: cleanName,
    slug,
    version: '1.0.0',
    themeUpdater: options?.preserveSources
      ? resolveThemeUpdaterConfig({
          ...baseUpdater,
          lastPublishedAt: undefined,
          lastPublishedVersion: undefined,
          lastPublishedTarget: undefined,
          lastReleaseZipName: undefined,
          releaseHistory: [],
        })
      : resolveThemeUpdaterConfig({
          enabled: false,
          sourceMode: 'github',
          githubRepoUrl: '',
          githubBranch: 'main',
          googleDriveFolderUrl: '',
          manifestUrl: '',
          primarySource: 'github',
          releaseHistory: [],
        }),
    updatedAt: now,
  };
}

export function createFreshThemeBlueprint(
  baseTemplate: WordPressThemeBlueprint,
  existingThemes: WordPressThemeBlueprint[],
): WordPressThemeBlueprint {
  const existingNames = new Set(existingThemes.map((t) => t.themeName.toLowerCase()));
  let idx = existingThemes.length + 1;
  let candidateName = `New Theme ${idx}`;
  while (existingNames.has(candidateName.toLowerCase())) {
    idx += 1;
    candidateName = `New Theme ${idx}`;
  }
  return createDuplicateThemeBlueprint(baseTemplate, {
    themeName: candidateName,
    preserveSources: false,
  });
}

export function filterTrackedThemes(
  themes: WordPressThemeBlueprint[],
  searchQuery: string,
  filter: TrackedThemeFilter,
): WordPressThemeBlueprint[] {
  const q = searchQuery.trim().toLowerCase();
  return themes.filter((theme) => {
    const summary = getThemeTrackingSummary(theme);

    if (filter === 'drive' && !summary.hasDrive) return false;
    if (filter === 'github' && !summary.hasGitHub) return false;
    if (filter === 'both' && !(summary.hasDrive && summary.hasGitHub)) return false;
    if (filter === 'unconfigured' && (summary.hasDrive || summary.hasGitHub || summary.hasManifest)) {
      return false;
    }

    if (!q) return true;
    const haystack = [
      theme.themeName,
      theme.slug,
      theme.version,
      summary.driveFolderName ?? '',
      summary.driveFolderUrl ?? '',
      summary.githubRepoSlug ?? '',
      summary.githubRepoUrl ?? '',
      summary.releaseNotes,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function mergeTrackedThemes(
  localThemes: WordPressThemeBlueprint[],
  cloudThemes: WordPressThemeBlueprint[],
): WordPressThemeBlueprint[] {
  if (cloudThemes.length === 0) return localThemes;
  const seen = new Set<string>();
  const merged: WordPressThemeBlueprint[] = [];

  for (const theme of cloudThemes) {
    if (!seen.has(theme.id)) {
      seen.add(theme.id);
      merged.push(theme);
    }
  }
  for (const theme of localThemes) {
    if (!seen.has(theme.id)) {
      seen.add(theme.id);
      merged.push(theme);
    }
  }

  merged.sort((a, b) => {
    const aMs = Date.parse(a.updatedAt) || 0;
    const bMs = Date.parse(b.updatedAt) || 0;
    return bMs - aMs;
  });

  return merged;
}

export function formatReleaseTargetLabel(target: ThemeReleaseTarget | null): string {
  switch (target) {
    case 'google-drive':
      return 'Google Drive';
    case 'github-and-drive':
      return 'GitHub + Drive';
    case 'github':
      return 'GitHub';
    case 'zip':
      return 'ZIP Export';
    default:
      return 'Not released yet';
  }
}

export function formatReleaseDateShort(iso: string | null | undefined): string {
  if (!iso) return 'Never';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  const date = new Date(ms);
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
