import type {
  ContentContainerMode,
  CustomFieldsCompatConfig,
  DarkModeStrategy,
  EcosystemCompatConfig,
  FontDeliveryStrategy,
  HeaderBehavior,
  HeaderHideOnScrollConfig,
  HeaderLayout,
  HeaderScrollBehavior,
  KadenceArchitectureConfig,
  LayoutStyle,
  LogoDisplayMode,
  ManagedPluginEntry,
  PluginCompatConfig,
  PluginInstallerConfig,
  PluginInstallerSourceType,
  RecentPostSampleItem,
  RecentPostsGridConfig,
  SeoCompatConfig,
  SidebarLayoutMode,
  StudioDefaultStack,
  ThemeChromeConfig,
  ThemeColors,
  ThemeDarkModeConfig,
  ThemeReleaseRecord,
  ThemeReleaseTarget,
  ThemeUpdaterConfig,
  ThemeUpdaterPrimarySource,
  ThemeUpdaterSourceMode,
  WordPressThemeBlueprint,
} from '../types/theme';
import { deriveDarkPaletteFromLight } from './contrast';
import { sanitizeFooterWidgets, sanitizeHeaderWidgets } from './chromeWidgets';
import {
  buildDefaultMegaMenuFromBlueprint,
  extractTopLevelNavLabels,
  sanitizeMegaMenuConfig,
} from './megaMenu';
import { ALLOWED_FONT_FAMILIES_LIST } from './typographyPairings';

const SAFE_HEX_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const ALLOWED_LAYOUTS: LayoutStyle[] = [
  'editorial-grid',
  'asymmetric-split',
  'minimal-studio',
  'magazine-hub',
];

const ALLOWED_FONT_FAMILIES = new Set<string>(ALLOWED_FONT_FAMILIES_LIST);

export function sanitizeSlug(input: string, fallback = 'pressforge-theme'): string {
  const cleaned = (input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

export function sanitizePhpPrefix(slug: string): string {
  const base = sanitizeSlug(slug, 'pressforge')
    .replace(/-/g, '_')
    .replace(/[^a-z0-9_]/g, '');
  if (!base) return 'pressforge';
  return /^[0-9]/.test(base) ? `pf_${base}` : base;
}

export function escapePhpSingleQuoted(input: string): string {
  return (input || '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r?\n/g, ' ');
}

export function escapeHtml(input: string): string {
  return (input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeHeaderCommentText(input: string, fallback = ''): string {
  const cleaned = (input || '')
    .replace(/\*\//g, '')
    .replace(/[\r\n]+/g, ' ')
    .trim();
  return cleaned || fallback;
}

export function sanitizeShortcodeTag(input: string, fallback: string): string {
  const cleaned = (input || '')
    .trim()
    .replace(/^\[+|\]+$/g, '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 40);
  return cleaned || fallback;
}

export function sanitizeCssClassPrefix(input: string, fallback: string): string {
  const cleaned = (input || '')
    .trim()
    .replace(/^\.+/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 32);
  if (!cleaned || /^[0-9]/.test(cleaned)) {
    return fallback;
  }
  return cleaned;
}

export function sanitizeHexColor(input: string, fallback: string): string {
  const trimmed = (input || '').trim();
  if (SAFE_HEX_PATTERN.test(trimmed)) {
    if (trimmed.length === 4) {
      const r = trimmed[1];
      const g = trimmed[2];
      const b = trimmed[3];
      return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
    }
    return trimmed.toUpperCase();
  }
  return fallback;
}

export function sanitizeFontFamily(input: string, fallback: string): string {
  const trimmed = (input || '').trim();
  if (ALLOWED_FONT_FAMILIES.has(trimmed)) {
    return trimmed;
  }
  return fallback;
}

export function sanitizeVersion(input: string, fallback = '1.0.0'): string {
  const trimmed = (input || '').trim();
  return /^\d+\.\d+(?:\.\d+)?$/.test(trimmed) ? trimmed : fallback;
}

export function sanitizeCustomCss(css: string): string {
  if (!css || typeof css !== 'string') return '';
  return css
    .replace(/<\/?style[^>]*>/gi, '')
    .replace(/<\/?script[^>]*>/gi, '')
    .replace(/expression\s*\(/gi, '/* blocked */(')
    .replace(/javascript\s*:/gi, '')
    .replace(/@import\s+[^;]+;?/gi, '')
    .replace(/url\(\s*['"]?\s*(?:javascript:|data:text\/html)/gi, 'url(#')
    .slice(0, 12000)
    .trim();
}

export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

export function sanitizeLayoutStyle(input: unknown, fallback: LayoutStyle): LayoutStyle {
  if (typeof input === 'string' && ALLOWED_LAYOUTS.includes(input as LayoutStyle)) {
    return input as LayoutStyle;
  }
  return fallback;
}

export function sanitizeColors(
  partial: Partial<ThemeColors> | undefined,
  fallback: ThemeColors,
): ThemeColors {
  return {
    background: sanitizeHexColor(partial?.background ?? '', fallback.background),
    surface: sanitizeHexColor(partial?.surface ?? '', fallback.surface),
    ink: sanitizeHexColor(partial?.ink ?? '', fallback.ink),
    muted: sanitizeHexColor(partial?.muted ?? '', fallback.muted),
    primary: sanitizeHexColor(partial?.primary ?? '', fallback.primary),
    accent: sanitizeHexColor(partial?.accent ?? '', fallback.accent),
    border: sanitizeHexColor(partial?.border ?? '', fallback.border),
  };
}

export const DEFAULT_MANAGED_PLUGINS: ManagedPluginEntry[] = [
  {
    id: 'slidestudio-pro',
    name: 'SlideStudio Pro',
    slug: 'slidestudio-pro',
    pluginFile: 'slidestudio-pro/slidestudio-pro.php',
    description: 'Full-width homepage hero slider and campaign showcase.',
    sourceType: 'url',
    sourceUrl: '',
    required: false,
    enabled: true,
    isCoreSuite: true,
  },
  {
    id: 'formaforge',
    name: 'FormaForge',
    slug: 'formaforge',
    pluginFile: 'formaforge/formaforge.php',
    description: 'Theme-matched lead capture, consultation, and multi-step forms.',
    sourceType: 'url',
    sourceUrl: '',
    required: false,
    enabled: true,
    isCoreSuite: true,
  },
  {
    id: 'blockcraft-pro',
    name: 'Blockcraft Pro',
    slug: 'blockcraft-pro',
    pluginFile: 'blockcraft-pro/blockcraft-pro.php',
    description: 'Advanced WordPress block library and section builder.',
    sourceType: 'url',
    sourceUrl: '',
    required: false,
    enabled: true,
    isCoreSuite: true,
  },
];

export const DEFAULT_PLUGIN_INSTALLER_CONFIG: PluginInstallerConfig = {
  enabled: true,
  plugins: DEFAULT_MANAGED_PLUGINS,
};

export const DEFAULT_RECENT_POSTS_CONFIG: RecentPostsGridConfig = {
  enabled: true,
  columns: 3,
  cardDensity: 'balanced',
  postCount: 3,
  showCategory: true,
  showExcerpt: true,
};

export function resolveRecentPostsConfig(
  raw?: Partial<RecentPostsGridConfig> | null,
  legacyBulkCraft?: { enabled?: boolean; gridColumns?: number; cardDensity?: string } | null,
): RecentPostsGridConfig {
  const rawCols = raw?.columns ?? legacyBulkCraft?.gridColumns;
  const columns: 2 | 3 | 4 = rawCols === 2 || rawCols === 3 || rawCols === 4 ? rawCols : 3;

  const rawDensity = raw?.cardDensity ?? legacyBulkCraft?.cardDensity;
  const cardDensity: 'airy' | 'balanced' | 'compact' =
    rawDensity === 'airy' || rawDensity === 'balanced' || rawDensity === 'compact'
      ? rawDensity
      : 'balanced';

  const enabled =
    typeof raw?.enabled === 'boolean'
      ? raw.enabled
      : typeof legacyBulkCraft?.enabled === 'boolean'
        ? legacyBulkCraft.enabled
        : DEFAULT_RECENT_POSTS_CONFIG.enabled;

  return {
    enabled,
    columns,
    cardDensity,
    postCount: clampNumber(raw?.postCount, 2, 6, DEFAULT_RECENT_POSTS_CONFIG.postCount),
    showCategory:
      typeof raw?.showCategory === 'boolean'
        ? raw.showCategory
        : DEFAULT_RECENT_POSTS_CONFIG.showCategory,
    showExcerpt:
      typeof raw?.showExcerpt === 'boolean'
        ? raw.showExcerpt
        : DEFAULT_RECENT_POSTS_CONFIG.showExcerpt,
  };
}

export const MAX_MANAGED_PLUGINS = 12;

export function sanitizePluginFilePath(input: string, slug: string): string {
  const safeSlug = sanitizeSlug(slug, 'custom-plugin');
  const trimmed = (input || '').trim().replace(/\\/g, '/').replace(/^\/+/, '');
  if (!trimmed) {
    return `${safeSlug}/${safeSlug}.php`;
  }
  const parts = trimmed.split('/').filter(Boolean);
  if (parts.length === 2) {
    const dir = sanitizeSlug(parts[0], safeSlug);
    const file = parts[1].replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 64);
    if (file.endsWith('.php') && file.length > 4) {
      return `${dir}/${file}`;
    }
  } else if (parts.length === 1) {
    const file = parts[0].replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 64);
    if (file.endsWith('.php') && file.length > 4) {
      return `${safeSlug}/${file}`;
    }
  }
  return `${safeSlug}/${safeSlug}.php`;
}

export function normalizePluginPackageUrl(rawUrl: string): {
  valid: boolean;
  normalizedUrl: string;
  isGitHubRepo: boolean;
  error?: string;
} {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { valid: true, normalizedUrl: '', isGitHubRepo: false };
  }
  if (trimmed.length > 500) {
    return {
      valid: false,
      normalizedUrl: '',
      isGitHubRepo: false,
      error: 'Plugin URL must be 500 characters or fewer.',
    };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      normalizedUrl: '',
      isGitHubRepo: false,
      error: 'Enter a valid https:// plugin ZIP or GitHub repository URL.',
    };
  }
  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      normalizedUrl: '',
      isGitHubRepo: false,
      error: 'Plugin download URLs must use https:// for WordPress security.',
    };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.endsWith('.local') ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    /^169\.254\./.test(host)
  ) {
    return {
      valid: false,
      normalizedUrl: '',
      isGitHubRepo: false,
      error: 'Local or private network URLs cannot be fetched by remote WordPress sites. Upload a local ZIP instead.',
    };
  }

  // Normalize standard GitHub repository / branch URLs into downloadable archive ZIP URLs
  if (host === 'github.com' || host === 'www.github.com') {
    const cleanPath = parsed.pathname.replace(/\/+$/, '').replace(/\.git$/i, '');
    const segments = cleanPath.split('/').filter(Boolean);

    // Direct .zip or archive / release download URLs stay intact
    if (
      cleanPath.toLowerCase().endsWith('.zip') ||
      (segments.length >= 4 && segments[2] === 'releases' && segments[3] === 'download')
    ) {
      return { valid: true, normalizedUrl: parsed.toString(), isGitHubRepo: true };
    }

    // https://github.com/{owner}/{repo} -> main branch archive ZIP
    if (segments.length === 2) {
      return {
        valid: true,
        normalizedUrl: `https://github.com/${segments[0]}/${segments[1]}/archive/refs/heads/main.zip`,
        isGitHubRepo: true,
      };
    }

    // https://github.com/{owner}/{repo}/tree/{branch} -> branch archive ZIP
    if (segments.length >= 4 && segments[2] === 'tree') {
      const branch = segments.slice(3).join('/');
      return {
        valid: true,
        normalizedUrl: `https://github.com/${segments[0]}/${segments[1]}/archive/refs/heads/${branch}.zip`,
        isGitHubRepo: true,
      };
    }

    // https://github.com/{owner}/{repo}/releases/tag/{tag} -> tag archive ZIP
    if (segments.length >= 5 && segments[2] === 'releases' && segments[3] === 'tag') {
      const tag = segments.slice(4).join('/');
      return {
        valid: true,
        normalizedUrl: `https://github.com/${segments[0]}/${segments[1]}/archive/refs/tags/${tag}.zip`,
        isGitHubRepo: true,
      };
    }

    return {
      valid: false,
      normalizedUrl: '',
      isGitHubRepo: true,
      error:
        'Paste a GitHub repo link (github.com/owner/repo), branch link, tag link, or direct release .zip URL.',
    };
  }

  return { valid: true, normalizedUrl: parsed.toString(), isGitHubRepo: false };
}

export const DEFAULT_THEME_UPDATER_CONFIG: ThemeUpdaterConfig = {
  enabled: false,
  sourceMode: 'github',
  githubRepoUrl: '',
  githubBranch: 'main',
  googleDriveFolderUrl: '',
  manifestUrl: '',
  primarySource: 'github',
};

function isBlockedPrivateHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    /^169\.254\./.test(host)
  );
}

export function sanitizeGitHubBranch(raw: string | undefined, fallback = 'main'): string {
  const cleaned = (raw ?? '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/[^a-zA-Z0-9._/-]/g, '')
    .replace(/\.{2,}/g, '')
    .slice(0, 80);
  return cleaned || fallback;
}

export interface NormalizedGitHubThemeRepoResult {
  valid: boolean;
  canonicalUrl: string;
  owner: string;
  repo: string;
  detectedBranch: string;
  error?: string;
}

export function normalizeGitHubThemeRepoUrl(rawUrl: string): NormalizedGitHubThemeRepoResult {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { valid: false, canonicalUrl: '', owner: '', repo: '', detectedBranch: '' };
  }
  if (trimmed.length > 500) {
    return {
      valid: false,
      canonicalUrl: '',
      owner: '',
      repo: '',
      detectedBranch: '',
      error: 'GitHub repository URL must be 500 characters or fewer.',
    };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      canonicalUrl: '',
      owner: '',
      repo: '',
      detectedBranch: '',
      error: 'Enter a valid https://github.com/owner/repo URL.',
    };
  }
  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      canonicalUrl: '',
      owner: '',
      repo: '',
      detectedBranch: '',
      error: 'GitHub repository URLs must use https://.',
    };
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== 'github.com' && host !== 'www.github.com') {
    return {
      valid: false,
      canonicalUrl: '',
      owner: '',
      repo: '',
      detectedBranch: '',
      error: 'Enter a github.com repository link (e.g. https://github.com/owner/theme-repo).',
    };
  }
  const cleanPath = parsed.pathname.replace(/\/+$/, '').replace(/\.git$/i, '');
  const segments = cleanPath.split('/').filter(Boolean);
  if (segments.length < 2) {
    return {
      valid: false,
      canonicalUrl: '',
      owner: '',
      repo: '',
      detectedBranch: '',
      error: 'Include both owner and repository name (e.g. https://github.com/owner/theme-repo).',
    };
  }
  const [owner, repo] = segments;
  if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})$/.test(owner) || !/^[a-zA-Z0-9._-]{1,100}$/.test(repo)) {
    return {
      valid: false,
      canonicalUrl: '',
      owner: '',
      repo: '',
      detectedBranch: '',
      error: 'GitHub owner or repository name contains unsupported characters.',
    };
  }
  let detectedBranch = '';
  if (segments.length >= 4 && segments[2] === 'tree') {
    detectedBranch = sanitizeGitHubBranch(segments.slice(3).join('/'), '');
  }
  return {
    valid: true,
    canonicalUrl: `https://github.com/${owner}/${repo}`,
    owner,
    repo,
    detectedBranch,
  };
}

export interface NormalizedGoogleDriveFolderResult {
  valid: boolean;
  canonicalUrl: string;
  folderId: string;
  error?: string;
}

export function normalizeGoogleDriveFolderUrl(rawUrl: string): NormalizedGoogleDriveFolderResult {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { valid: false, canonicalUrl: '', folderId: '' };
  }
  if (trimmed.length > 500) {
    return {
      valid: false,
      canonicalUrl: '',
      folderId: '',
      error: 'Google Drive folder URL must be 500 characters or fewer.',
    };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      canonicalUrl: '',
      folderId: '',
      error: 'Enter a valid https://drive.google.com/drive/folders/... link.',
    };
  }
  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      canonicalUrl: '',
      folderId: '',
      error: 'Google Drive folder URLs must use https://.',
    };
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== 'drive.google.com' && host !== 'www.drive.google.com') {
    return {
      valid: false,
      canonicalUrl: '',
      folderId: '',
      error: 'Paste a shared Google Drive folder link from drive.google.com.',
    };
  }

  let folderId = '';
  const folderMatch = parsed.pathname.match(
    /^\/drive\/(?:u\/\d+\/|mobile\/)?folders\/([a-zA-Z0-9_-]{10,128})(?:\/|$)/,
  );
  if (folderMatch?.[1]) {
    folderId = folderMatch[1];
  } else if (
    parsed.pathname === '/open' ||
    parsed.pathname === '/embeddedfolderview' ||
    parsed.pathname.startsWith('/drive/folders')
  ) {
    const queryId = (parsed.searchParams.get('id') || '').trim();
    if (/^[a-zA-Z0-9_-]{10,128}$/.test(queryId)) {
      folderId = queryId;
    }
  }

  if (!folderId) {
    return {
      valid: false,
      canonicalUrl: '',
      folderId: '',
      error:
        'Could not detect a Google Drive folder ID. Paste a link like https://drive.google.com/drive/folders/YOUR_FOLDER_ID.',
    };
  }

  return {
    valid: true,
    canonicalUrl: `https://drive.google.com/drive/folders/${folderId}`,
    folderId,
  };
}

export interface NormalizedThemeManifestResult {
  valid: boolean;
  normalizedUrl: string;
  error?: string;
}

export function normalizeThemeUpdateManifestUrl(rawUrl: string): NormalizedThemeManifestResult {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { valid: false, normalizedUrl: '' };
  }
  if (trimmed.length > 500) {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'Manifest URL must be 500 characters or fewer.',
    };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'Enter a valid https:// URL pointing to your theme update JSON manifest.',
    };
  }
  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'Theme update manifest URLs must use https:// for WordPress security.',
    };
  }
  if (isBlockedPrivateHostname(parsed.hostname)) {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'Local or private network URLs cannot be fetched by remote WordPress sites.',
    };
  }
  return { valid: true, normalizedUrl: parsed.toString() };
}

export function resolveThemeUpdaterConfig(
  raw?: Partial<ThemeUpdaterConfig> | null,
  fallback?: Partial<ThemeUpdaterConfig> | null,
): ThemeUpdaterConfig {
  const base = {
    ...DEFAULT_THEME_UPDATER_CONFIG,
    ...(fallback ?? {}),
  };
  const src = raw ?? {};

  const sourceMode: ThemeUpdaterSourceMode =
    src.sourceMode === 'github' ||
    src.sourceMode === 'google-drive' ||
    src.sourceMode === 'github-and-drive' ||
    src.sourceMode === 'json-manifest'
      ? src.sourceMode
      : base.sourceMode;

  const primarySource: ThemeUpdaterPrimarySource =
    src.primarySource === 'google-drive' || src.primarySource === 'github'
      ? src.primarySource
      : base.primarySource;

  const rawGhUrl = typeof src.githubRepoUrl === 'string' ? src.githubRepoUrl.trim().slice(0, 500) : base.githubRepoUrl;
  const ghCheck = normalizeGitHubThemeRepoUrl(rawGhUrl);
  const safeGhUrl = ghCheck.valid ? ghCheck.canonicalUrl : rawGhUrl === '' ? '' : base.githubRepoUrl;

  const branchInput =
    typeof src.githubBranch === 'string' && src.githubBranch.trim()
      ? src.githubBranch
      : ghCheck.detectedBranch || base.githubBranch;

  const rawDriveUrl =
    typeof src.googleDriveFolderUrl === 'string'
      ? src.googleDriveFolderUrl.trim().slice(0, 500)
      : base.googleDriveFolderUrl;
  const driveCheck = normalizeGoogleDriveFolderUrl(rawDriveUrl);
  const safeDriveUrl = driveCheck.valid
    ? driveCheck.canonicalUrl
    : rawDriveUrl === ''
      ? ''
      : base.googleDriveFolderUrl;

  const rawManifestUrl =
    typeof src.manifestUrl === 'string' ? src.manifestUrl.trim().slice(0, 500) : base.manifestUrl;
  const manifestCheck = normalizeThemeUpdateManifestUrl(rawManifestUrl);
  const safeManifestUrl = manifestCheck.valid
    ? manifestCheck.normalizedUrl
    : rawManifestUrl === ''
      ? ''
      : base.manifestUrl;

  const cleanFolderName =
    typeof src.googleDriveFolderName === 'string'
      ? src.googleDriveFolderName.trim().slice(0, 120)
      : typeof base.googleDriveFolderName === 'string'
        ? base.googleDriveFolderName.trim().slice(0, 120)
        : '';

  const validTarget = (value: unknown): value is ThemeReleaseTarget =>
    value === 'google-drive' ||
    value === 'github' ||
    value === 'github-and-drive' ||
    value === 'zip';

  const lastPublishedAt =
    typeof src.lastPublishedAt === 'string' && src.lastPublishedAt.trim()
      ? src.lastPublishedAt.trim().slice(0, 40)
      : typeof base.lastPublishedAt === 'string' && base.lastPublishedAt.trim()
        ? base.lastPublishedAt.trim().slice(0, 40)
        : undefined;

  const lastPublishedVersion =
    typeof src.lastPublishedVersion === 'string' && src.lastPublishedVersion.trim()
      ? sanitizeVersion(src.lastPublishedVersion, '1.0.0')
      : typeof base.lastPublishedVersion === 'string' && base.lastPublishedVersion.trim()
        ? sanitizeVersion(base.lastPublishedVersion, '1.0.0')
        : undefined;

  const lastPublishedTarget = validTarget(src.lastPublishedTarget)
    ? src.lastPublishedTarget
    : validTarget(base.lastPublishedTarget)
      ? base.lastPublishedTarget
      : undefined;

  const lastReleaseZipName =
    typeof src.lastReleaseZipName === 'string' && src.lastReleaseZipName.trim()
      ? src.lastReleaseZipName.trim().slice(0, 100)
      : typeof base.lastReleaseZipName === 'string' && base.lastReleaseZipName.trim()
        ? base.lastReleaseZipName.trim().slice(0, 100)
        : undefined;

  const releaseNotes =
    typeof src.releaseNotes === 'string'
      ? src.releaseNotes.trim().slice(0, 400)
      : typeof base.releaseNotes === 'string'
        ? base.releaseNotes.trim().slice(0, 400)
        : '';

  const rawHistory = Array.isArray(src.releaseHistory)
    ? src.releaseHistory
    : Array.isArray(base.releaseHistory)
      ? base.releaseHistory
      : [];

  const releaseHistory: ThemeReleaseRecord[] = rawHistory
    .filter((entry): entry is ThemeReleaseRecord => Boolean(entry && typeof entry === 'object'))
    .slice(0, 12)
    .map((entry) => {
      const entryDriveCheck = normalizeGoogleDriveFolderUrl(
        typeof entry.folderUrl === 'string' ? entry.folderUrl : '',
      );
      const entryGhCheck = normalizeGitHubThemeRepoUrl(
        typeof entry.githubRepoUrl === 'string' ? entry.githubRepoUrl : '',
      );
      const cleanRecord: ThemeReleaseRecord = {
        version: sanitizeVersion(typeof entry.version === 'string' ? entry.version : '1.0.0', '1.0.0'),
        target: validTarget(entry.target) ? entry.target : 'zip',
        zipFilename:
          typeof entry.zipFilename === 'string' && entry.zipFilename.trim()
            ? entry.zipFilename.trim().slice(0, 100)
            : 'theme.zip',
        publishedAt:
          typeof entry.publishedAt === 'string' && entry.publishedAt.trim()
            ? entry.publishedAt.trim().slice(0, 40)
            : new Date().toISOString(),
      };
      if (typeof entry.folderName === 'string' && entry.folderName.trim()) {
        cleanRecord.folderName = entry.folderName.trim().slice(0, 120);
      }
      if (entryDriveCheck.valid) {
        cleanRecord.folderUrl = entryDriveCheck.canonicalUrl;
      }
      if (entryGhCheck.valid) {
        cleanRecord.githubRepoUrl = entryGhCheck.canonicalUrl;
      }
      if (typeof entry.note === 'string' && entry.note.trim()) {
        cleanRecord.note = entry.note.trim().slice(0, 200);
      }
      return cleanRecord;
    });

  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : base.enabled,
    sourceMode,
    githubRepoUrl: safeGhUrl,
    githubBranch: sanitizeGitHubBranch(branchInput, 'main'),
    googleDriveFolderUrl: safeDriveUrl,
    ...(cleanFolderName ? { googleDriveFolderName: cleanFolderName } : {}),
    manifestUrl: safeManifestUrl,
    primarySource,
    ...(lastPublishedAt ? { lastPublishedAt } : {}),
    ...(lastPublishedVersion ? { lastPublishedVersion } : {}),
    ...(lastPublishedTarget ? { lastPublishedTarget } : {}),
    ...(lastReleaseZipName ? { lastReleaseZipName } : {}),
    ...(releaseNotes ? { releaseNotes } : {}),
    ...(releaseHistory.length > 0 ? { releaseHistory } : {}),
  };
}

export function resolvePluginInstallerConfig(
  plugins?: Partial<PluginCompatConfig>,
): PluginInstallerConfig {
  const raw = plugins?.installer;
  if (!raw) {
    return {
      enabled: DEFAULT_PLUGIN_INSTALLER_CONFIG.enabled,
      plugins: DEFAULT_MANAGED_PLUGINS.map((p) => ({ ...p })),
    };
  }

  const seenSlugs = new Set<string>();
  const sanitizedList: ManagedPluginEntry[] = [];

  if (Array.isArray(raw.plugins)) {
    for (const item of raw.plugins.slice(0, MAX_MANAGED_PLUGINS)) {
      if (!item || typeof item !== 'object') continue;
      const name = sanitizeHeaderCommentText(item.name ?? '', '').slice(0, 64);
      if (!name) continue;
      const slug = sanitizeSlug(item.slug || name, '');
      if (!slug || seenSlugs.has(slug)) continue;
      seenSlugs.add(slug);

      const sourceType: PluginInstallerSourceType =
        item.sourceType === 'url' || item.sourceType === 'bundled' || item.sourceType === 'manual'
          ? item.sourceType
          : 'url';

      const urlCheck = normalizePluginPackageUrl(item.sourceUrl ?? '');
      const safeSourceUrl = urlCheck.valid ? (item.sourceUrl ?? '').trim().slice(0, 500) : '';
      const bundledFileName =
        typeof item.bundledFileName === 'string' && item.bundledFileName.trim()
          ? item.bundledFileName.trim().replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 80)
          : undefined;

      sanitizedList.push({
        id: sanitizeSlug(item.id || slug, slug),
        name,
        slug,
        pluginFile: sanitizePluginFilePath(item.pluginFile ?? '', slug),
        description: sanitizeHeaderCommentText(item.description ?? '', '').slice(0, 140),
        sourceType,
        sourceUrl: safeSourceUrl,
        ...(bundledFileName ? { bundledFileName } : {}),
        required: Boolean(item.required),
        enabled: typeof item.enabled === 'boolean' ? item.enabled : true,
        isCoreSuite: Boolean(item.isCoreSuite),
      });
    }
  }

  const resolvedPlugins = Array.isArray(raw.plugins)
    ? sanitizedList
    : DEFAULT_MANAGED_PLUGINS.map((p) => ({ ...p }));

  if (Array.isArray(raw.plugins) && !seenSlugs.has('blockcraft-pro')) {
    const blockcraftDefault = DEFAULT_MANAGED_PLUGINS.find((p) => p.slug === 'blockcraft-pro');
    if (blockcraftDefault && resolvedPlugins.length < MAX_MANAGED_PLUGINS) {
      resolvedPlugins.push({ ...blockcraftDefault });
    }
  }

  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : DEFAULT_PLUGIN_INSTALLER_CONFIG.enabled,
    plugins: resolvedPlugins,
  };
}

export function sanitizePluginConfig(
  partial: Partial<PluginCompatConfig> | undefined,
  fallback: PluginCompatConfig,
): PluginCompatConfig {
  const ss = partial?.slideStudioPro;
  const ff = partial?.formaForge;

  const aspectRatio =
    ss?.aspectRatio === '16/9' || ss?.aspectRatio === '21/9' || ss?.aspectRatio === '4/3'
      ? ss.aspectRatio
      : fallback.slideStudioPro.aspectRatio;

  const heroHeightMode =
    ss?.heroHeightMode === 'framed' || ss?.heroHeightMode === 'full-bleed'
      ? ss.heroHeightMode
      : fallback.slideStudioPro.heroHeightMode;

  const formStyle =
    ff?.formStyle === 'outlined' || ff?.formStyle === 'filled' || ff?.formStyle === 'underline'
      ? ff.formStyle
      : fallback.formaForge.formStyle;

  const rawInstaller = resolvePluginInstallerConfig(
    partial?.installer ? partial : fallback,
  );
  // Filter out any legacy built-in WP BulkCraft core entry that had no custom user URL
  const cleanedPlugins = rawInstaller.plugins.filter(
    (entry) => !(entry.slug === 'wp-bulkcraft' && entry.isCoreSuite),
  );

  return {
    slideStudioPro: {
      enabled: typeof ss?.enabled === 'boolean' ? ss.enabled : fallback.slideStudioPro.enabled,
      shortcodeTag: sanitizeShortcodeTag(
        ss?.shortcodeTag ?? '',
        fallback.slideStudioPro.shortcodeTag,
      ),
      cssPrefix: sanitizeCssClassPrefix(ss?.cssPrefix ?? '', fallback.slideStudioPro.cssPrefix),
      aspectRatio,
      heroHeightMode,
    },
    formaForge: {
      enabled: typeof ff?.enabled === 'boolean' ? ff.enabled : fallback.formaForge.enabled,
      shortcodeTag: sanitizeShortcodeTag(ff?.shortcodeTag ?? '', fallback.formaForge.shortcodeTag),
      cssPrefix: sanitizeCssClassPrefix(ff?.cssPrefix ?? '', fallback.formaForge.cssPrefix),
      formStyle,
      enableMultiStepStyles:
        typeof ff?.enableMultiStepStyles === 'boolean'
          ? ff.enableMultiStepStyles
          : fallback.formaForge.enableMultiStepStyles,
    },
    installer: {
      enabled: rawInstaller.enabled,
      plugins: cleanedPlugins,
    },
  };
}

export const DEFAULT_KADENCE_CONFIG: KadenceArchitectureConfig = {
  dynamicStyles: true,
  modularComponents: true,
  postSettingsMetabox: true,
  hookedElements: true,
  fontDelivery: 'local-library',
  defaultSidebarLayout: 'no-sidebar',
  contentContainerMode: 'normal',
  zeroJqueryAssets: true,
  headerRows: {
    topRowEnabled: false,
    mainRowEnabled: true,
    bottomRowEnabled: false,
    mobileDrawerEnabled: true,
  },
  footerRows: {
    topRowEnabled: false,
    middleRowEnabled: true,
    bottomRowEnabled: true,
  },
};


export const DEFAULT_SEO_CONFIG: SeoCompatConfig = {
  enabled: true,
  renderBreadcrumbs: true,
  deduplicateSchema: true,
};

export const DEFAULT_CUSTOM_FIELDS_CONFIG: CustomFieldsCompatConfig = {
  enabled: true,
  registerCptHooks: true,
  fieldHelpers: true,
};

interface LegacyEcosystemShape extends Partial<EcosystemCompatConfig> {
  generatePressOne?: {
    dynamicCss?: boolean;
    modularStructureHooks?: boolean;
    layoutMetabox?: boolean;
    conditionalElements?: boolean;
    fontDelivery?: string;
    defaultSidebarLayout?: string;
    contentContainerMode?: string;
    zeroJqueryAssets?: boolean;
  };
  generateBlocks?: {
    enabled?: boolean;
    syncGlobalStyles?: boolean;
    registerStarterPatterns?: boolean;
  };
}

export function resolveKadenceConfig(
  ecosystem?: Partial<EcosystemCompatConfig>,
): KadenceArchitectureConfig {
  const eco = ecosystem as LegacyEcosystemShape | undefined;
  const k = eco?.kadence;
  const legacy = eco?.generatePressOne;

  const rawFont = k?.fontDelivery ?? legacy?.fontDelivery;
  const fontDelivery: FontDeliveryStrategy =
    rawFont === 'local-library' || rawFont === 'google-fonts' || rawFont === 'system-stack'
      ? rawFont
      : DEFAULT_KADENCE_CONFIG.fontDelivery;

  const rawSidebar = k?.defaultSidebarLayout ?? legacy?.defaultSidebarLayout;
  const defaultSidebarLayout: SidebarLayoutMode =
    rawSidebar === 'no-sidebar' || rawSidebar === 'right-sidebar' || rawSidebar === 'left-sidebar'
      ? rawSidebar
      : DEFAULT_KADENCE_CONFIG.defaultSidebarLayout;

  const rawContainer = k?.contentContainerMode ?? legacy?.contentContainerMode;
  const contentContainerMode: ContentContainerMode =
    rawContainer === 'normal' || rawContainer === 'narrow' || rawContainer === 'full-width'
      ? rawContainer
      : rawContainer === 'contained'
        ? 'normal'
        : DEFAULT_KADENCE_CONFIG.contentContainerMode;

  const hr = k?.headerRows;
  const fr = k?.footerRows;

  return {
    dynamicStyles:
      typeof k?.dynamicStyles === 'boolean'
        ? k.dynamicStyles
        : typeof legacy?.dynamicCss === 'boolean'
          ? legacy.dynamicCss
          : DEFAULT_KADENCE_CONFIG.dynamicStyles,
    modularComponents:
      typeof k?.modularComponents === 'boolean'
        ? k.modularComponents
        : typeof legacy?.modularStructureHooks === 'boolean'
          ? legacy.modularStructureHooks
          : DEFAULT_KADENCE_CONFIG.modularComponents,
    postSettingsMetabox:
      typeof k?.postSettingsMetabox === 'boolean'
        ? k.postSettingsMetabox
        : typeof legacy?.layoutMetabox === 'boolean'
          ? legacy.layoutMetabox
          : DEFAULT_KADENCE_CONFIG.postSettingsMetabox,
    hookedElements:
      typeof k?.hookedElements === 'boolean'
        ? k.hookedElements
        : typeof legacy?.conditionalElements === 'boolean'
          ? legacy.conditionalElements
          : DEFAULT_KADENCE_CONFIG.hookedElements,
    fontDelivery,
    defaultSidebarLayout,
    contentContainerMode,
    zeroJqueryAssets:
      typeof k?.zeroJqueryAssets === 'boolean'
        ? k.zeroJqueryAssets
        : typeof legacy?.zeroJqueryAssets === 'boolean'
          ? legacy.zeroJqueryAssets
          : DEFAULT_KADENCE_CONFIG.zeroJqueryAssets,
    headerRows: {
      topRowEnabled:
        typeof hr?.topRowEnabled === 'boolean'
          ? hr.topRowEnabled
          : DEFAULT_KADENCE_CONFIG.headerRows.topRowEnabled,
      mainRowEnabled:
        typeof hr?.mainRowEnabled === 'boolean'
          ? hr.mainRowEnabled
          : DEFAULT_KADENCE_CONFIG.headerRows.mainRowEnabled,
      bottomRowEnabled:
        typeof hr?.bottomRowEnabled === 'boolean'
          ? hr.bottomRowEnabled
          : DEFAULT_KADENCE_CONFIG.headerRows.bottomRowEnabled,
      mobileDrawerEnabled:
        typeof hr?.mobileDrawerEnabled === 'boolean'
          ? hr.mobileDrawerEnabled
          : DEFAULT_KADENCE_CONFIG.headerRows.mobileDrawerEnabled,
    },
    footerRows: {
      topRowEnabled:
        typeof fr?.topRowEnabled === 'boolean'
          ? fr.topRowEnabled
          : DEFAULT_KADENCE_CONFIG.footerRows.topRowEnabled,
      middleRowEnabled:
        typeof fr?.middleRowEnabled === 'boolean'
          ? fr.middleRowEnabled
          : DEFAULT_KADENCE_CONFIG.footerRows.middleRowEnabled,
      bottomRowEnabled:
        typeof fr?.bottomRowEnabled === 'boolean'
          ? fr.bottomRowEnabled
          : DEFAULT_KADENCE_CONFIG.footerRows.bottomRowEnabled,
    },
  };
}


export function resolveSeoConfig(ecosystem?: Partial<EcosystemCompatConfig>): SeoCompatConfig {
  const seo = ecosystem?.seo;
  return {
    enabled: typeof seo?.enabled === 'boolean' ? seo.enabled : DEFAULT_SEO_CONFIG.enabled,
    renderBreadcrumbs:
      typeof seo?.renderBreadcrumbs === 'boolean'
        ? seo.renderBreadcrumbs
        : DEFAULT_SEO_CONFIG.renderBreadcrumbs,
    deduplicateSchema:
      typeof seo?.deduplicateSchema === 'boolean'
        ? seo.deduplicateSchema
        : DEFAULT_SEO_CONFIG.deduplicateSchema,
  };
}

export function resolveCustomFieldsConfig(
  ecosystem?: Partial<EcosystemCompatConfig>,
): CustomFieldsCompatConfig {
  const cf = ecosystem?.customFields;
  return {
    enabled:
      typeof cf?.enabled === 'boolean' ? cf.enabled : DEFAULT_CUSTOM_FIELDS_CONFIG.enabled,
    registerCptHooks:
      typeof cf?.registerCptHooks === 'boolean'
        ? cf.registerCptHooks
        : DEFAULT_CUSTOM_FIELDS_CONFIG.registerCptHooks,
    fieldHelpers:
      typeof cf?.fieldHelpers === 'boolean'
        ? cf.fieldHelpers
        : DEFAULT_CUSTOM_FIELDS_CONFIG.fieldHelpers,
  };
}

export function sanitizeEcosystemConfig(
  partial: Partial<EcosystemCompatConfig> | undefined,
  fallback: EcosystemCompatConfig,
): EcosystemCompatConfig {
  const wc = partial?.woocommerce;
  const ld = partial?.learnDash;
  const ts = partial?.themeSystems;

  const shopColumns =
    wc?.shopColumns === 2 || wc?.shopColumns === 3 || wc?.shopColumns === 4
      ? wc.shopColumns
      : fallback.woocommerce.shopColumns;

  const courseColumns =
    ld?.courseColumns === 2 || ld?.courseColumns === 3
      ? ld.courseColumns
      : fallback.learnDash.courseColumns;

  const fallbackKadence = resolveKadenceConfig(fallback);
  const fallbackSeo = resolveSeoConfig(fallback);
  const fallbackCf = resolveCustomFieldsConfig(fallback);

  const partialKadence = resolveKadenceConfig(partial);
  const partialLegacy = partial as LegacyEcosystemShape | undefined;
  const hasKadenceInput = Boolean(partialLegacy?.kadence || partialLegacy?.generatePressOne);

  const seo = partial?.seo;
  const cf = partial?.customFields;

  return {
    woocommerce: {
      enabled: typeof wc?.enabled === 'boolean' ? wc.enabled : fallback.woocommerce.enabled,
      shopColumns,
      enableGalleryZoom:
        typeof wc?.enableGalleryZoom === 'boolean'
          ? wc.enableGalleryZoom
          : fallback.woocommerce.enableGalleryZoom,
      enableGalleryLightbox:
        typeof wc?.enableGalleryLightbox === 'boolean'
          ? wc.enableGalleryLightbox
          : fallback.woocommerce.enableGalleryLightbox,
      enableGallerySlider:
        typeof wc?.enableGallerySlider === 'boolean'
          ? wc.enableGallerySlider
          : fallback.woocommerce.enableGallerySlider,
    },
    learnDash: {
      enabled: typeof ld?.enabled === 'boolean' ? ld.enabled : fallback.learnDash.enabled,
      courseColumns,
      showProgressBars:
        typeof ld?.showProgressBars === 'boolean'
          ? ld.showProgressBars
          : fallback.learnDash.showProgressBars,
    },
    themeSystems: {
      gutenbergFse:
        typeof ts?.gutenbergFse === 'boolean'
          ? ts.gutenbergFse
          : fallback.themeSystems.gutenbergFse,
      elementorThemeBuilder:
        typeof ts?.elementorThemeBuilder === 'boolean'
          ? ts.elementorThemeBuilder
          : fallback.themeSystems.elementorThemeBuilder,
      pageBuilderCanvas:
        typeof ts?.pageBuilderCanvas === 'boolean'
          ? ts.pageBuilderCanvas
          : fallback.themeSystems.pageBuilderCanvas,
      themeHookBridge:
        typeof ts?.themeHookBridge === 'boolean'
          ? ts.themeHookBridge
          : fallback.themeSystems.themeHookBridge,
    },
    kadence: hasKadenceInput ? partialKadence : fallbackKadence,
    seo: resolveSeoConfig({
      seo: { ...fallbackSeo, ...(seo ?? {}) },
    }),
    customFields: resolveCustomFieldsConfig({
      customFields: { ...fallbackCf, ...(cf ?? {}) },
    }),
  };
}

export const HEADER_HEIGHT_LIMITS = {
  desktopMin: 56,
  desktopMax: 140,
  desktopDefault: 80,
  mobileMin: 48,
  mobileMax: 96,
  mobileDefault: 64,
  shrinkMin: 44,
  shrinkMax: 110,
  shrinkDefault: 56,
} as const;

export const DEFAULT_HEADER_HIDE_ON_SCROLL: HeaderHideOnScrollConfig = {
  announcementBar: true,
  secondaryRows: true,
  utilities: false,
  logo: false,
};

export interface ResolvedHeaderHeightConfig {
  desktopHeightPx: number;
  mobileHeightPx: number;
  scrollBehavior: HeaderScrollBehavior;
  shrinkHeightPx: number;
  mobileShrinkHeightPx: number;
  hideOnScroll: HeaderHideOnScrollConfig;
}

export function resolveHeaderHeightConfig(
  chrome?: Partial<ThemeChromeConfig>,
  fallback?: Partial<ThemeChromeConfig>,
): ResolvedHeaderHeightConfig {
  const desktopFallback = clampNumber(
    fallback?.headerHeightDesktopPx,
    HEADER_HEIGHT_LIMITS.desktopMin,
    HEADER_HEIGHT_LIMITS.desktopMax,
    HEADER_HEIGHT_LIMITS.desktopDefault,
  );
  const mobileFallback = clampNumber(
    fallback?.headerHeightMobilePx,
    HEADER_HEIGHT_LIMITS.mobileMin,
    HEADER_HEIGHT_LIMITS.mobileMax,
    HEADER_HEIGHT_LIMITS.mobileDefault,
  );
  const desktopHeightPx = clampNumber(
    chrome?.headerHeightDesktopPx,
    HEADER_HEIGHT_LIMITS.desktopMin,
    HEADER_HEIGHT_LIMITS.desktopMax,
    desktopFallback,
  );
  const mobileHeightPx = clampNumber(
    chrome?.headerHeightMobilePx,
    HEADER_HEIGHT_LIMITS.mobileMin,
    HEADER_HEIGHT_LIMITS.mobileMax,
    mobileFallback,
  );

  const fallbackScroll: HeaderScrollBehavior =
    fallback?.headerScrollBehavior === 'none' ||
    fallback?.headerScrollBehavior === 'shrink' ||
    fallback?.headerScrollBehavior === 'hide-on-scroll'
      ? fallback.headerScrollBehavior
      : 'none';
  const scrollBehavior: HeaderScrollBehavior =
    chrome?.headerScrollBehavior === 'none' ||
    chrome?.headerScrollBehavior === 'shrink' ||
    chrome?.headerScrollBehavior === 'hide-on-scroll'
      ? chrome.headerScrollBehavior
      : fallbackScroll;

  const shrinkCeiling = Math.min(HEADER_HEIGHT_LIMITS.shrinkMax, desktopHeightPx);
  const shrinkFallback = Math.min(
    clampNumber(
      fallback?.headerShrinkHeightPx,
      HEADER_HEIGHT_LIMITS.shrinkMin,
      HEADER_HEIGHT_LIMITS.shrinkMax,
      HEADER_HEIGHT_LIMITS.shrinkDefault,
    ),
    shrinkCeiling,
  );
  const shrinkHeightPx = clampNumber(
    chrome?.headerShrinkHeightPx,
    HEADER_HEIGHT_LIMITS.shrinkMin,
    shrinkCeiling,
    shrinkFallback,
  );
  const delta = Math.max(0, desktopHeightPx - shrinkHeightPx);
  const mobileShrinkHeightPx = Math.max(
    44,
    Math.min(mobileHeightPx, Math.round(mobileHeightPx - delta * 0.5)),
  );

  const fbHide = fallback?.headerHideOnScroll ?? DEFAULT_HEADER_HIDE_ON_SCROLL;
  const rawHide = chrome?.headerHideOnScroll;
  const hideOnScroll: HeaderHideOnScrollConfig = {
    announcementBar:
      typeof rawHide?.announcementBar === 'boolean'
        ? rawHide.announcementBar
        : fbHide.announcementBar,
    secondaryRows:
      typeof rawHide?.secondaryRows === 'boolean' ? rawHide.secondaryRows : fbHide.secondaryRows,
    utilities: typeof rawHide?.utilities === 'boolean' ? rawHide.utilities : fbHide.utilities,
    logo: typeof rawHide?.logo === 'boolean' ? rawHide.logo : fbHide.logo,
  };

  return {
    desktopHeightPx,
    mobileHeightPx,
    scrollBehavior,
    shrinkHeightPx,
    mobileShrinkHeightPx,
    hideOnScroll,
  };
}

export function sanitizeChromeConfig(
  partial: Partial<ThemeChromeConfig> | undefined,
  fallback: ThemeChromeConfig,
  navItems?: string[],
): ThemeChromeConfig {
  const headerLayout: HeaderLayout =
    partial?.headerLayout === 'left' ||
    partial?.headerLayout === 'center' ||
    partial?.headerLayout === 'split'
      ? partial.headerLayout
      : fallback.headerLayout;

  const headerBehavior: HeaderBehavior =
    partial?.headerBehavior === 'standard' ||
    partial?.headerBehavior === 'sticky' ||
    partial?.headerBehavior === 'transparent'
      ? partial.headerBehavior
      : fallback.headerBehavior;

  const resolvedHeader = resolveHeaderHeightConfig(partial, fallback);

  const footerColumns: 2 | 3 | 4 =
    partial?.footerColumns === 2 || partial?.footerColumns === 3 || partial?.footerColumns === 4
      ? partial.footerColumns
      : fallback.footerColumns;

  const announcementText = sanitizeHeaderCommentText(
    partial?.announcementText ?? '',
    fallback.announcementText,
  ).slice(0, 140);

  const showHeaderSearch =
    typeof partial?.showHeaderSearch === 'boolean'
      ? partial.showHeaderSearch
      : fallback.showHeaderSearch;

  const showHeaderCart =
    typeof partial?.showHeaderCart === 'boolean'
      ? partial.showHeaderCart
      : fallback.showHeaderCart;

  const showFooterNewsletter =
    typeof partial?.showFooterNewsletter === 'boolean'
      ? partial.showFooterNewsletter
      : fallback.showFooterNewsletter;

  const hasExplicitHeaderWidgets =
    partial && Object.prototype.hasOwnProperty.call(partial, 'headerWidgets');
  const rawHeaderWidgets = hasExplicitHeaderWidgets
    ? partial.headerWidgets
    : fallback.headerWidgets;
  const headerWidgets =
    Array.isArray(rawHeaderWidgets) && rawHeaderWidgets.length > 0
      ? sanitizeHeaderWidgets(
          rawHeaderWidgets,
          { headerLayout, showHeaderSearch, showHeaderCart },
          navItems,
        )
      : undefined;

  const hasExplicitFooterWidgets =
    partial && Object.prototype.hasOwnProperty.call(partial, 'footerWidgets');
  const rawFooterWidgets = hasExplicitFooterWidgets
    ? partial.footerWidgets
    : fallback.footerWidgets;
  const footerWidgets =
    Array.isArray(rawFooterWidgets) && rawFooterWidgets.length > 0
      ? sanitizeFooterWidgets(rawFooterWidgets, footerColumns, showFooterNewsletter, navItems)
      : undefined;

  const logoDisplayMode: LogoDisplayMode =
    partial?.logoDisplayMode === 'text-only' ||
    partial?.logoDisplayMode === 'logo-or-placeholder'
      ? partial.logoDisplayMode
      : fallback.logoDisplayMode === 'text-only'
        ? 'text-only'
        : 'logo-or-placeholder';

  const showSiteTagline =
    typeof partial?.showSiteTagline === 'boolean'
      ? partial.showSiteTagline
      : Boolean(fallback.showSiteTagline);

  return {
    headerLayout,
    headerBehavior,
    logoDisplayMode,
    showSiteTagline,
    headerHeightDesktopPx: resolvedHeader.desktopHeightPx,
    headerHeightMobilePx: resolvedHeader.mobileHeightPx,
    headerScrollBehavior: resolvedHeader.scrollBehavior,
    headerShrinkHeightPx: resolvedHeader.shrinkHeightPx,
    headerHideOnScroll: resolvedHeader.hideOnScroll,
    showAnnouncementBar:
      typeof partial?.showAnnouncementBar === 'boolean'
        ? partial.showAnnouncementBar
        : fallback.showAnnouncementBar,
    announcementText,
    showHeaderSearch,
    showHeaderCart,
    footerColumns,
    showFooterNewsletter,
    ...(headerWidgets ? { headerWidgets } : {}),
    ...(footerWidgets ? { footerWidgets } : {}),
  };
}

export function deriveBrandMonogram(siteName: string): string {
  const cleaned = (siteName || '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim();
  if (!cleaned) return 'S';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return words[0].slice(0, 2).toUpperCase();
}

export function resolveBrandLogoConfig(chrome?: Partial<ThemeChromeConfig>): {
  logoDisplayMode: LogoDisplayMode;
  showSiteTagline: boolean;
} {
  return {
    logoDisplayMode: chrome?.logoDisplayMode === 'text-only' ? 'text-only' : 'logo-or-placeholder',
    showSiteTagline: Boolean(chrome?.showSiteTagline),
  };
}

export function sanitizeDarkModeConfig(
  partial: Partial<ThemeDarkModeConfig> | undefined,
  fallback: ThemeDarkModeConfig,
  lightColors: ThemeColors,
): ThemeDarkModeConfig {
  const strategy: DarkModeStrategy =
    partial?.strategy === 'off' ||
    partial?.strategy === 'auto' ||
    partial?.strategy === 'default-dark'
      ? partial.strategy
      : fallback.strategy;

  const fallbackDark = fallback.colors ?? deriveDarkPaletteFromLight(lightColors);
  const colors = partial?.colors
    ? sanitizeColors(partial.colors, fallbackDark)
    : sanitizeColors(undefined, fallbackDark);

  return {
    strategy,
    colors,
  };
}

export function normalizeBlueprint(
  candidate: Partial<WordPressThemeBlueprint>,
  base: WordPressThemeBlueprint,
): WordPressThemeBlueprint {
  const themeName =
    sanitizeHeaderCommentText(candidate.themeName ?? '', base.themeName).slice(0, 64) ||
    base.themeName;
  const slug = sanitizeSlug(candidate.slug || themeName, base.slug);
  const navItems = Array.isArray(candidate.navItems)
    ? candidate.navItems
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim().slice(0, 24))
        .slice(0, 5)
    : base.navItems;

  const features =
    Array.isArray(candidate.features) && candidate.features.length >= 2
      ? candidate.features.slice(0, 3).map((feat, idx) => ({
          title: (feat?.title || base.features[idx]?.title || 'Core Capability').trim().slice(0, 60),
          description: (
            feat?.description ||
            base.features[idx]?.description ||
            'Built for clean WordPress performance.'
          )
            .trim()
            .slice(0, 180),
          metric: (feat?.metric || base.features[idx]?.metric || '01').trim().slice(0, 32),
        }))
      : base.features;

  const legacyCandidate = candidate as Partial<WordPressThemeBlueprint> & {
    bulkCraftHeading?: string;
    bulkCraftSubheading?: string;
    bulkCraftItems?: RecentPostSampleItem[];
    plugins?: { wpBulkCraft?: { enabled?: boolean; gridColumns?: number; cardDensity?: string } };
  };

  const rawRecentItems = Array.isArray(candidate.recentPostsItems)
    ? candidate.recentPostsItems
    : Array.isArray(legacyCandidate.bulkCraftItems)
      ? legacyCandidate.bulkCraftItems
      : null;

  const recentPostsItems =
    rawRecentItems && rawRecentItems.length >= 2
      ? rawRecentItems.slice(0, 6).map((item, idx) => ({
          category: (item?.category || 'Journal').trim().slice(0, 30),
          title: (item?.title || `Post ${idx + 1}`).trim().slice(0, 90),
          excerpt: (item?.excerpt || 'Published natively in WordPress with theme card typography.')
            .trim()
            .slice(0, 180),
          meta: (item?.meta || '4 min read').trim().slice(0, 36),
          imageIndex: idx % 3,
        }))
      : base.recentPostsItems;

  const recentPostsConfig = resolveRecentPostsConfig(
    candidate.recentPostsConfig ??
      (legacyCandidate.plugins?.wpBulkCraft ? undefined : base.recentPostsConfig),
    candidate.recentPostsConfig ? undefined : legacyCandidate.plugins?.wpBulkCraft,
  );

  const shopProducts =
    Array.isArray(candidate.shopProducts) && candidate.shopProducts.length >= 2
      ? candidate.shopProducts.slice(0, 6).map((prod, idx) => ({
          name: (prod?.name || `Product ${idx + 1}`).trim().slice(0, 80),
          category: (prod?.category || 'Collection').trim().slice(0, 36),
          price: (prod?.price || '$95').trim().slice(0, 20),
          salePrice:
            typeof prod?.salePrice === 'string' && prod.salePrice.trim()
              ? prod.salePrice.trim().slice(0, 20)
              : undefined,
          summary: (prod?.summary || 'Styled with WooCommerce theme tokens.')
            .trim()
            .slice(0, 160),
          imageIndex: idx % 3,
        }))
      : base.shopProducts;

  const courseItems =
    Array.isArray(candidate.courseItems) && candidate.courseItems.length >= 2
      ? candidate.courseItems.slice(0, 6).map((course, idx) => ({
          title: (course?.title || `Course ${idx + 1}`).trim().slice(0, 90),
          level: (course?.level || 'Intermediate').trim().slice(0, 28),
          lessons: clampNumber(course?.lessons, 1, 64, 12),
          duration: (course?.duration || '4h 30m').trim().slice(0, 24),
          progressPercent: clampNumber(course?.progressPercent, 0, 100, idx === 0 ? 65 : 0),
          summary: (course?.summary || 'Structured LearnDash 3.0 curriculum track.')
            .trim()
            .slice(0, 180),
          imageIndex: idx % 3,
        }))
      : base.courseItems;

  const rawFields = candidate.formaForgeSection?.fields;
  const fields =
    Array.isArray(rawFields) && rawFields.length >= 2
      ? rawFields.slice(0, 5).map((f, idx) => {
          const validType =
            f?.type === 'text' ||
            f?.type === 'email' ||
            f?.type === 'select' ||
            f?.type === 'textarea'
              ? f.type
              : 'text';
          return {
            label: (f?.label || `Field ${idx + 1}`).trim().slice(0, 48),
            name: sanitizeSlug(
              f?.name || f?.label || `field_${idx + 1}`,
              `field_${idx + 1}`,
            ).replace(/-/g, '_'),
            type: validType,
            placeholder: (f?.placeholder || '').trim().slice(0, 80),
            required: Boolean(f?.required),
            options:
              validType === 'select' && Array.isArray(f?.options)
                ? f.options
                    .filter((opt): opt is string => typeof opt === 'string' && opt.trim().length > 0)
                    .map((opt) => opt.trim().slice(0, 48))
                    .slice(0, 6)
                : undefined,
          };
        })
      : base.formaForgeSection.fields;

  const resolvedNavItems = navItems.length >= 2 ? navItems : base.navItems;
  const resolvedEcosystem = sanitizeEcosystemConfig(candidate.ecosystem, base.ecosystem);
  const resolvedFormaForgeSection = {
    heading: (candidate.formaForgeSection?.heading || base.formaForgeSection.heading)
      .trim()
      .slice(0, 80),
    subheading: (candidate.formaForgeSection?.subheading || base.formaForgeSection.subheading)
      .trim()
      .slice(0, 220),
    submitLabel: (candidate.formaForgeSection?.submitLabel || base.formaForgeSection.submitLabel)
      .trim()
      .slice(0, 36),
    consentNote: (candidate.formaForgeSection?.consentNote || base.formaForgeSection.consentNote)
      .trim()
      .slice(0, 140),
    fields,
  };
  const resolvedRecentHeading = (
    candidate.recentPostsHeading ||
    legacyCandidate.bulkCraftHeading ||
    base.recentPostsHeading
  )
    .trim()
    .slice(0, 80);
  const resolvedShopHeading = (candidate.shopHeading || base.shopHeading).trim().slice(0, 80);
  const resolvedCourseHeading = (candidate.courseHeading || base.courseHeading).trim().slice(0, 80);

  const megaContext = {
    themeName,
    navItems: resolvedNavItems,
    recentPostsHeading: resolvedRecentHeading,
    recentPostsItems,
    shopHeading: resolvedShopHeading,
    shopProducts,
    courseHeading: resolvedCourseHeading,
    courseItems,
    formaForgeSection: resolvedFormaForgeSection,
    ecosystem: resolvedEcosystem,
  };

  const hasExplicitMegaMenu =
    candidate.megaMenu &&
    Array.isArray(candidate.megaMenu.items) &&
    candidate.megaMenu.items.length > 0;
  const navChangedFromBase =
    Array.isArray(candidate.navItems) &&
    candidate.navItems.join('|') !== base.navItems.join('|');
  const resolvedMegaMenu = hasExplicitMegaMenu
    ? sanitizeMegaMenuConfig(candidate.megaMenu, megaContext)
    : !navChangedFromBase && base.megaMenu && base.megaMenu.items.length > 0
      ? sanitizeMegaMenuConfig(base.megaMenu, megaContext)
      : buildDefaultMegaMenuFromBlueprint(megaContext);

  const syncedNavItems = hasExplicitMegaMenu
    ? extractTopLevelNavLabels(resolvedMegaMenu.items, resolvedNavItems)
    : resolvedNavItems;

  return {
    id: candidate.id || base.id,
    themeName,
    slug,
    version: sanitizeVersion(candidate.version ?? '', base.version),
    author: sanitizeHeaderCommentText(candidate.author ?? '', base.author).slice(0, 64),
    description: sanitizeHeaderCommentText(candidate.description ?? '', base.description).slice(
      0,
      280,
    ),
    tags: Array.isArray(candidate.tags)
      ? candidate.tags
          .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
          .map((t) => sanitizeSlug(t, 'custom-theme'))
          .slice(0, 10)
      : base.tags,
    layoutStyle: sanitizeLayoutStyle(candidate.layoutStyle, base.layoutStyle),
    navItems: syncedNavItems,
    megaMenu: resolvedMegaMenu,
    colors: sanitizeColors(candidate.colors, base.colors),
    typography: {
      displayFont: sanitizeFontFamily(
        candidate.typography?.displayFont ?? '',
        base.typography.displayFont,
      ),
      bodyFont: sanitizeFontFamily(candidate.typography?.bodyFont ?? '', base.typography.bodyFont),
      baseSizePx: clampNumber(
        candidate.typography?.baseSizePx,
        14,
        19,
        base.typography.baseSizePx,
      ),
      headingWeight: clampNumber(
        candidate.typography?.headingWeight,
        500,
        700,
        base.typography.headingWeight,
      ),
      radiusPx: clampNumber(candidate.typography?.radiusPx, 0, 24, base.typography.radiusPx),
      containerMaxPx: clampNumber(
        candidate.typography?.containerMaxPx,
        960,
        1360,
        base.typography.containerMaxPx,
      ),
    },
    chrome: sanitizeChromeConfig(
      candidate.chrome,
      base.chrome,
      syncedNavItems,
    ),
    darkMode: sanitizeDarkModeConfig(
      candidate.darkMode,
      base.darkMode,
      sanitizeColors(candidate.colors, base.colors),
    ),
    hero: {
      eyebrow: (candidate.hero?.eyebrow || base.hero.eyebrow).trim().slice(0, 48),
      headline: (candidate.hero?.headline || base.hero.headline).trim().slice(0, 110),
      subheadline: (candidate.hero?.subheadline || base.hero.subheadline).trim().slice(0, 240),
      primaryCta: (candidate.hero?.primaryCta || base.hero.primaryCta).trim().slice(0, 32),
      secondaryCta: (candidate.hero?.secondaryCta || base.hero.secondaryCta).trim().slice(0, 32),
    },
    features,
    recentPostsConfig,
    recentPostsHeading: resolvedRecentHeading,
    recentPostsSubheading: (
      candidate.recentPostsSubheading ||
      legacyCandidate.bulkCraftSubheading ||
      base.recentPostsSubheading
    )
      .trim()
      .slice(0, 200),
    recentPostsItems,
    formaForgeSection: resolvedFormaForgeSection,
    shopHeading: resolvedShopHeading,
    shopSubheading: (candidate.shopSubheading || base.shopSubheading).trim().slice(0, 200),
    shopProducts,
    courseHeading: resolvedCourseHeading,
    courseSubheading: (candidate.courseSubheading || base.courseSubheading).trim().slice(0, 200),
    courseItems,
    footerTagline: (candidate.footerTagline || base.footerTagline).trim().slice(0, 140),
    customCss: sanitizeCustomCss(candidate.customCss ?? base.customCss),
    plugins: sanitizePluginConfig(candidate.plugins, base.plugins),
    themeUpdater: resolveThemeUpdaterConfig(candidate.themeUpdater, base.themeUpdater),
    ecosystem: resolvedEcosystem,
    updatedAt: new Date().toISOString(),
  };
}

export function sanitizeStudioDefaultStack(
  raw: Partial<StudioDefaultStack> | null | undefined,
  fallbackBlueprint: WordPressThemeBlueprint,
): StudioDefaultStack {
  const safePlugins = sanitizePluginConfig(
    {
      slideStudioPro: raw?.slideStudioPro,
      formaForge: raw?.formaForge,
      installer: raw?.pluginsInstaller,
    },
    fallbackBlueprint.plugins,
  );
  // Strip local-only bundledFileName when syncing stack metadata cleanly
  const installerPlugins = (safePlugins.installer?.plugins ?? DEFAULT_MANAGED_PLUGINS).map((p) => ({
    ...p,
    sourceType: p.sourceType === 'bundled' ? ('url' as const) : p.sourceType,
    bundledFileName: undefined,
  }));
  const safeThemeUpdater = resolveThemeUpdaterConfig(
    raw?.pluginsInstaller?.themeUpdater,
    fallbackBlueprint.themeUpdater,
  );

  const safeEco = sanitizeEcosystemConfig(
    {
      kadence: raw?.kadence,
      woocommerce: raw?.woocommerce,
      learnDash: raw?.learnDash,
      themeSystems: raw?.themeSystems,
    },
    fallbackBlueprint.ecosystem,
  );

  const safeChrome = sanitizeChromeConfig(raw?.chromeDefaults, fallbackBlueprint.chrome);
  const headerCfg = resolveHeaderHeightConfig(safeChrome);

  return {
    id: 'defaultStack',
    label: sanitizeHeaderCommentText(raw?.label ?? '', 'My Default Stack').slice(0, 64),
    updatedAt:
      typeof raw?.updatedAt === 'string' && raw.updatedAt.trim()
        ? raw.updatedAt.slice(0, 40)
        : new Date().toISOString(),
    pluginsInstaller: {
      enabled: safePlugins.installer?.enabled ?? true,
      plugins: installerPlugins,
      themeUpdater: safeThemeUpdater,
    },
    slideStudioPro: safePlugins.slideStudioPro,
    formaForge: safePlugins.formaForge,
    recentPostsConfig: resolveRecentPostsConfig(
      raw?.recentPostsConfig ?? fallbackBlueprint.recentPostsConfig,
    ),
    chromeDefaults: {
      headerLayout: safeChrome.headerLayout,
      headerBehavior: safeChrome.headerBehavior,
      logoDisplayMode: safeChrome.logoDisplayMode ?? 'logo-or-placeholder',
      showSiteTagline: Boolean(safeChrome.showSiteTagline),
      headerHeightDesktopPx: headerCfg.desktopHeightPx,
      headerHeightMobilePx: headerCfg.mobileHeightPx,
      headerScrollBehavior: headerCfg.scrollBehavior,
      headerShrinkHeightPx: headerCfg.shrinkHeightPx,
      headerHideOnScroll: headerCfg.hideOnScroll,
      footerColumns: safeChrome.footerColumns,
      showAnnouncementBar: safeChrome.showAnnouncementBar,
      showHeaderSearch: safeChrome.showHeaderSearch,
      showHeaderCart: safeChrome.showHeaderCart,
      showFooterNewsletter: safeChrome.showFooterNewsletter,
      megaMenuEnabled:
        typeof raw?.chromeDefaults?.megaMenuEnabled === 'boolean'
          ? raw.chromeDefaults.megaMenuEnabled
          : true,
      megaMenuTriggerMode:
        raw?.chromeDefaults?.megaMenuTriggerMode === 'click' ? 'click' : 'hover-click',
    },
    kadence: safeEco.kadence ?? DEFAULT_KADENCE_CONFIG,
    woocommerce: safeEco.woocommerce,
    learnDash: safeEco.learnDash,
    themeSystems: safeEco.themeSystems,
  };
}
