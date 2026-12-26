import type { WordPressThemeBlueprint } from '../types/theme';
import {
  normalizeGitHubThemeRepoUrl,
  resolveThemeUpdaterConfig,
  sanitizeSlug,
  sanitizeVersion,
} from './sanitizers';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
const FOLDER_MIME_TYPE = 'application/vnd.google-apps.folder';
const SAFE_DRIVE_ID_RE = /^[a-zA-Z0-9_-]{4,128}$/;

export interface DriveFolderItem {
  id: string;
  name: string;
  parents?: string[];
  webViewLink?: string;
  modifiedTime?: string;
  shared?: boolean;
}

export interface DriveReleaseFileItem {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  modifiedTime?: string;
  webViewLink?: string;
}

export class DriveAuthError extends Error {
  constructor(message = 'Your Google Drive session expired. Please reconnect to continue.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

export class DriveApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'DriveApiError';
    this.status = status;
  }
}

function escapeDriveQueryString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function assertValidDriveId(id: string, label = 'Google Drive ID'): string {
  const trimmed = (id || '').trim();
  if (trimmed === 'root') return 'root';
  if (!SAFE_DRIVE_ID_RE.test(trimmed)) {
    throw new Error(`Invalid ${label}.`);
  }
  return trimmed;
}

export function getCanonicalDriveFolderUrl(folderId: string): string {
  const cleanId = assertValidDriveId(folderId, 'folder ID');
  return `https://drive.google.com/drive/folders/${encodeURIComponent(cleanId)}`;
}

async function parseDriveErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as {
      error?: { message?: string; errors?: Array<{ reason?: string; message?: string }> };
    };
    const msg = body?.error?.message || body?.error?.errors?.[0]?.message;
    if (typeof msg === 'string' && msg.trim()) {
      return msg.trim();
    }
  } catch {
    // Fallback below
  }
  return fallback;
}

async function driveFetch(url: string, token: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 401) {
    throw new DriveAuthError();
  }

  return res;
}

export async function listDriveFolders(
  token: string,
  parentId = 'root',
  searchQuery = '',
): Promise<DriveFolderItem[]> {
  const cleanSearch = searchQuery.trim().slice(0, 80);
  const queryParts: string[] = [
    `mimeType = '${FOLDER_MIME_TYPE}'`,
    'trashed = false',
  ];

  if (cleanSearch) {
    queryParts.push(`name contains '${escapeDriveQueryString(cleanSearch)}'`);
  } else {
    const cleanParent = assertValidDriveId(parentId, 'parent folder ID');
    queryParts.push(`'${escapeDriveQueryString(cleanParent)}' in parents`);
  }

  const params = new URLSearchParams({
    q: queryParts.join(' and '),
    fields: 'files(id,name,parents,webViewLink,modifiedTime,shared)',
    orderBy: 'name_natural',
    pageSize: '100',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });

  const res = await driveFetch(`${DRIVE_API_BASE}/files?${params.toString()}`, token);
  if (!res.ok) {
    throw new DriveApiError(
      await parseDriveErrorMessage(res, 'Could not load folders from Google Drive.'),
      res.status,
    );
  }

  const data = (await res.json()) as { files?: DriveFolderItem[] };
  return Array.isArray(data.files) ? data.files : [];
}

export async function getDriveFolderMetadata(
  token: string,
  folderId: string,
): Promise<DriveFolderItem> {
  const cleanId = assertValidDriveId(folderId, 'folder ID');
  const params = new URLSearchParams({
    fields: 'id,name,parents,webViewLink,modifiedTime,shared,mimeType',
    supportsAllDrives: 'true',
  });

  const res = await driveFetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(cleanId)}?${params.toString()}`,
    token,
  );
  if (!res.ok) {
    throw new DriveApiError(
      await parseDriveErrorMessage(res, 'Could not read details for that Google Drive folder.'),
      res.status,
    );
  }

  const data = (await res.json()) as DriveFolderItem & { mimeType?: string };
  if (data.mimeType && data.mimeType !== FOLDER_MIME_TYPE) {
    throw new DriveApiError('The linked Google Drive item is not a folder.', 400);
  }
  return {
    id: data.id,
    name: data.name,
    parents: data.parents,
    webViewLink: data.webViewLink || getCanonicalDriveFolderUrl(data.id),
    modifiedTime: data.modifiedTime,
    shared: data.shared,
  };
}

export async function listDriveFolderReleaseFiles(
  token: string,
  folderId: string,
): Promise<DriveReleaseFileItem[]> {
  const cleanId = assertValidDriveId(folderId, 'folder ID');
  const params = new URLSearchParams({
    q: `'${escapeDriveQueryString(cleanId)}' in parents and trashed = false and mimeType != '${FOLDER_MIME_TYPE}'`,
    fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink)',
    orderBy: 'modifiedTime desc',
    pageSize: '100',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });

  const res = await driveFetch(`${DRIVE_API_BASE}/files?${params.toString()}`, token);
  if (!res.ok) {
    throw new DriveApiError(
      await parseDriveErrorMessage(res, 'Could not inspect existing files inside this folder.'),
      res.status,
    );
  }

  const data = (await res.json()) as {
    files?: Array<{
      id: string;
      name: string;
      mimeType: string;
      size?: string;
      modifiedTime?: string;
      webViewLink?: string;
    }>;
  };

  return (Array.isArray(data.files) ? data.files : [])
    .filter((f) => {
      const lower = (f.name || '').toLowerCase();
      return lower.endsWith('.zip') || lower === 'theme-update.json' || lower === 'update.json';
    })
    .map((f) => ({
      id: f.id,
      name: f.name,
      mimeType: f.mimeType,
      sizeBytes: f.size ? Number.parseInt(f.size, 10) || 0 : 0,
      modifiedTime: f.modifiedTime,
      webViewLink: f.webViewLink,
    }));
}

export async function createDriveFolder(
  token: string,
  folderName: string,
  parentId = 'root',
): Promise<DriveFolderItem> {
  const trimmedName = folderName.trim().slice(0, 120);
  if (!trimmedName) {
    throw new Error('Enter a folder name.');
  }
  const cleanParent = assertValidDriveId(parentId, 'parent folder ID');

  const res = await driveFetch(
    `${DRIVE_API_BASE}/files?fields=id,name,parents,webViewLink,modifiedTime,shared&supportsAllDrives=true`,
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: trimmedName,
        mimeType: FOLDER_MIME_TYPE,
        parents: cleanParent === 'root' ? undefined : [cleanParent],
      }),
    },
  );

  if (!res.ok) {
    throw new DriveApiError(
      await parseDriveErrorMessage(res, 'Could not create the Google Drive folder.'),
      res.status,
    );
  }

  const created = (await res.json()) as DriveFolderItem;
  return {
    ...created,
    webViewLink: created.webViewLink || getCanonicalDriveFolderUrl(created.id),
  };
}

export interface UploadDriveFileParams {
  folderId: string;
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
  existingFileId?: string;
}

export async function uploadOrUpdateDriveFile(
  token: string,
  params: UploadDriveFileParams,
): Promise<DriveReleaseFileItem> {
  const cleanFolderId = assertValidDriveId(params.folderId, 'folder ID');
  const safeName = params.fileName.trim().slice(0, 160);
  if (!safeName) {
    throw new Error('File name cannot be empty.');
  }

  const isUpdate = Boolean(params.existingFileId);
  const metadata = isUpdate
    ? { name: safeName }
    : {
        name: safeName,
        parents: [cleanFolderId],
      };

  const boundary = `pressforge_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const encoder = new TextEncoder();
  const preamble = encoder.encode(
    `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: ${params.mimeType}\r\n\r\n`,
  );
  const closing = encoder.encode(`\r\n--${boundary}--`);

  const multipartBody = new Uint8Array(
    preamble.byteLength + params.bytes.byteLength + closing.byteLength,
  );
  multipartBody.set(preamble, 0);
  multipartBody.set(params.bytes, preamble.byteLength);
  multipartBody.set(closing, preamble.byteLength + params.bytes.byteLength);

  let url: string;
  let method: 'POST' | 'PATCH';
  if (params.existingFileId) {
    const cleanFileId = assertValidDriveId(params.existingFileId, 'file ID');
    url = `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(cleanFileId)}?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink&supportsAllDrives=true`;
    method = 'PATCH';
  } else {
    url = `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink&supportsAllDrives=true`;
    method = 'POST';
  }

  const res = await driveFetch(url, token, {
    method,
    headers: {
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  if (!res.ok) {
    throw new DriveApiError(
      await parseDriveErrorMessage(res, `Could not upload "${safeName}" to Google Drive.`),
      res.status,
    );
  }

  const data = (await res.json()) as {
    id: string;
    name: string;
    mimeType: string;
    size?: string;
    modifiedTime?: string;
    webViewLink?: string;
  };

  return {
    id: data.id,
    name: data.name,
    mimeType: data.mimeType,
    sizeBytes: data.size ? Number.parseInt(data.size, 10) || params.bytes.byteLength : params.bytes.byteLength,
    modifiedTime: data.modifiedTime,
    webViewLink: data.webViewLink,
  };
}

export async function checkFolderHasPublicLinkSharing(
  token: string,
  folderId: string,
): Promise<boolean> {
  const cleanId = assertValidDriveId(folderId, 'folder ID');
  const params = new URLSearchParams({
    fields: 'permissions(id,type,role)',
    supportsAllDrives: 'true',
  });
  const res = await driveFetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(cleanId)}/permissions?${params.toString()}`,
    token,
  );
  if (!res.ok) {
    return false;
  }
  const data = (await res.json()) as {
    permissions?: Array<{ type?: string; role?: string }>;
  };
  return Boolean(
    data.permissions?.some(
      (p) =>
        p.type === 'anyone' &&
        (p.role === 'reader' || p.role === 'commenter' || p.role === 'writer'),
    ),
  );
}

export async function enableFolderPublicLinkSharing(
  token: string,
  folderId: string,
): Promise<void> {
  const cleanId = assertValidDriveId(folderId, 'folder ID');
  const res = await driveFetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(cleanId)}/permissions?supportsAllDrives=true&sendNotificationEmail=false`,
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        role: 'reader',
        type: 'anyone',
      }),
    },
  );
  if (!res.ok) {
    throw new DriveApiError(
      await parseDriveErrorMessage(
        res,
        'Could not enable "Anyone with the link" sharing on this folder. Your Workspace policy may require sharing it manually in Google Drive.',
      ),
      res.status,
    );
  }
}

export function bumpSemver(version: string, part: 'patch' | 'minor'): string {
  const clean = sanitizeVersion(version, '1.0.0');
  const match = clean.match(/^(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!match) return '1.0.1';
  const major = Number.parseInt(match[1], 10);
  const minor = Number.parseInt(match[2], 10);
  const patch = match[3] ? Number.parseInt(match[3], 10) : 0;
  if (part === 'minor') {
    return `${major}.${minor + 1}.0`;
  }
  return `${major}.${minor}.${patch + 1}`;
}

export interface DriveUpdaterBlueprintOptions {
  folderName?: string;
  zipFilename?: string;
  note?: string;
  recordRelease?: boolean;
}

/**
 * Returns an updated blueprint wired to the chosen Google Drive folder.
 * Preserves an existing valid GitHub repository by upgrading to 'github-and-drive' dual mode,
 * remembers the human-readable Drive folder name, and optionally records a release entry.
 */
export function buildBlueprintWithDriveUpdater(
  bp: WordPressThemeBlueprint,
  folderId: string,
  nextVersion?: string,
  options?: DriveUpdaterBlueprintOptions,
): WordPressThemeBlueprint {
  const canonicalUrl = getCanonicalDriveFolderUrl(folderId);
  const currentUpdater = resolveThemeUpdaterConfig(bp.themeUpdater);
  const ghCheck = normalizeGitHubThemeRepoUrl(currentUpdater.githubRepoUrl);
  const hasExistingGitHub =
    ghCheck.valid &&
    (currentUpdater.sourceMode === 'github' || currentUpdater.sourceMode === 'github-and-drive');

  const resolvedVersion = nextVersion
    ? sanitizeVersion(nextVersion, bp.version)
    : sanitizeVersion(bp.version, '1.0.0');

  const resolvedSourceMode = hasExistingGitHub ? 'github-and-drive' : 'google-drive';
  const cleanFolderName = options?.folderName?.trim().slice(0, 120) || currentUpdater.googleDriveFolderName || '';
  const now = new Date().toISOString();

  const updated: WordPressThemeBlueprint = {
    ...bp,
    version: resolvedVersion,
    themeUpdater: {
      ...currentUpdater,
      enabled: true,
      sourceMode: resolvedSourceMode,
      googleDriveFolderUrl: canonicalUrl,
      ...(cleanFolderName ? { googleDriveFolderName: cleanFolderName } : {}),
      primarySource: hasExistingGitHub ? currentUpdater.primarySource : 'google-drive',
    },
    updatedAt: now,
  };

  if (options?.recordRelease) {
    const zipFilename =
      options.zipFilename?.trim().slice(0, 100) ||
      `${sanitizeSlug(bp.slug || bp.themeName)}-v${resolvedVersion}.zip`;
    const newEntry = {
      version: resolvedVersion,
      target: resolvedSourceMode as 'google-drive' | 'github-and-drive',
      zipFilename,
      publishedAt: now,
      ...(cleanFolderName ? { folderName: cleanFolderName } : {}),
      folderUrl: canonicalUrl,
      ...(hasExistingGitHub ? { githubRepoUrl: ghCheck.canonicalUrl } : {}),
      ...(options.note?.trim() ? { note: options.note.trim().slice(0, 200) } : {}),
    };
    const prevHistory = Array.isArray(currentUpdater.releaseHistory)
      ? currentUpdater.releaseHistory
      : [];
    return {
      ...updated,
      themeUpdater: {
        ...updated.themeUpdater!,
        lastPublishedAt: now,
        lastPublishedVersion: resolvedVersion,
        lastPublishedTarget: resolvedSourceMode,
        lastReleaseZipName: zipFilename,
        releaseHistory: [newEntry, ...prevHistory].slice(0, 12),
      },
    };
  }

  return updated;
}

/**
 * Builds the authoritative theme-update.json manifest uploaded alongside the theme ZIP
 * into the selected Google Drive folder. Uses the exact uploaded ZIP filename so the
 * WordPress theme updater matches and downloads it reliably.
 */
export function buildDriveReleaseManifestJson(
  bp: WordPressThemeBlueprint,
  zipFilename: string,
  folderId: string,
): string {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const version = sanitizeVersion(bp.version, '1.0.0');
  const folderUrl = getCanonicalDriveFolderUrl(folderId);

  const manifest = {
    theme: slug,
    version,
    package: zipFilename,
    url: folderUrl,
    requires: '6.5',
    tested: '6.7',
    requires_php: '8.0',
    updated_at: new Date().toISOString(),
    changelog: `Release ${version} of ${bp.themeName}. Published directly from PressForge Studio.`,
  };

  return `${JSON.stringify(manifest, null, 2)}\n`;
}
