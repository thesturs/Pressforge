import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Download,
  ExternalLink,
  FileArchive,
  FileJson,
  Folder,
  FolderOpen,
  FolderPlus,
  Loader2,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  BundledHeroImageAsset,
  BundledLogoAsset,
  BundledPluginZipAsset,
  WordPressThemeBlueprint,
} from '../types/theme';
import { useCloudAuth } from '../context/CloudAuthContext';
import {
  buildBlueprintWithDriveUpdater,
  buildDriveReleaseManifestJson,
  bumpSemver,
  checkFolderHasPublicLinkSharing,
  createDriveFolder,
  DriveAuthError,
  enableFolderPublicLinkSharing,
  getCanonicalDriveFolderUrl,
  getDriveFolderMetadata,
  listDriveFolderReleaseFiles,
  listDriveFolders,
  uploadOrUpdateDriveFile,
  type DriveFolderItem,
  type DriveReleaseFileItem,
} from '../utils/googleDrive';
import {
  normalizeGitHubThemeRepoUrl,
  normalizeGoogleDriveFolderUrl,
  resolveThemeUpdaterConfig,
  sanitizeSlug,
  sanitizeVersion,
} from '../utils/sanitizers';
import { createWordPressThemeZip } from '../utils/zipExporter';
import { formatBytesCompact } from '../utils/pluginInstaller';

interface SaveToDriveModalProps {
  open: boolean;
  onClose: () => void;
  blueprint: WordPressThemeBlueprint;
  bundledHeroAsset: BundledHeroImageAsset | null;
  bundledLogoAsset: BundledLogoAsset | null;
  bundledPluginAssets: Record<string, BundledPluginZipAsset>;
  onApplyPublishedBlueprint: (updated: WordPressThemeBlueprint) => void;
}

type ModalStep = 'browse' | 'confirm' | 'publishing' | 'done';

interface BreadcrumbEntry {
  id: string;
  name: string;
}

interface ProgressStep {
  id: 'blueprint' | 'zip' | 'uploadZip' | 'uploadManifest' | 'share';
  label: string;
  status: 'pending' | 'active' | 'done' | 'skipped' | 'warning';
  detail?: string;
}

interface PublishedSummary {
  folderId: string;
  folderName: string;
  folderUrl: string;
  zipFilename: string;
  zipSizeBytes: number;
  zipOverwrote: boolean;
  manifestUpdated: boolean;
  shareStatus: 'enabled' | 'already-shared' | 'manual' | 'warning';
  shareWarning?: string;
  updaterMode: 'google-drive' | 'github-and-drive';
  version: string;
  localZipBytes: Uint8Array;
}

export function SaveToDriveModal({
  open,
  onClose,
  blueprint,
  bundledHeroAsset,
  bundledLogoAsset,
  bundledPluginAssets,
  onApplyPublishedBlueprint,
}: SaveToDriveModalProps) {
  const {
    driveAccessToken,
    driveUserEmail,
    isConnectingDrive,
    driveAuthError,
    connectGoogleDrive,
    clearDriveToken,
  } = useCloudAuth();

  const [step, setStep] = useState<ModalStep>('browse');
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbEntry[]>([
    { id: 'root', name: 'My Drive' },
  ]);
  const [folders, setFolders] = useState<DriveFolderItem[]>([]);
  const [loadingFolders, setLoadingFolders] = useState(false);
  const [folderError, setFolderError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFolder, setSelectedFolder] = useState<DriveFolderItem>({
    id: 'root',
    name: 'My Drive',
    webViewLink: 'https://drive.google.com/drive/my-drive',
  });
  const [linkedFolderMeta, setLinkedFolderMeta] = useState<DriveFolderItem | null>(null);
  const [existingFiles, setExistingFiles] = useState<DriveReleaseFileItem[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [folderAlreadyShared, setFolderAlreadyShared] = useState(false);
  const [checkingSharing, setCheckingSharing] = useState(false);

  const [showNewFolderForm, setShowNewFolderForm] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);

  const [releaseVersion, setReleaseVersion] = useState(blueprint.version);
  const [enablePublicShare, setEnablePublicShare] = useState(true);

  const [progressSteps, setProgressSteps] = useState<ProgressStep[]>([]);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishedSummary, setPublishedSummary] = useState<PublishedSummary | null>(null);

  const isPublishing = step === 'publishing';
  const currentParentId = breadcrumbs[breadcrumbs.length - 1]?.id ?? 'root';
  const activeSearchRef = useRef(searchQuery);
  activeSearchRef.current = searchQuery;

  const slug = sanitizeSlug(blueprint.slug || blueprint.themeName);
  const normalizedVersion = sanitizeVersion(releaseVersion, blueprint.version);
  const targetZipFilename = `${slug}-v${normalizedVersion}.zip`;

  const rememberedFolderName = useMemo(() => {
    const updater = resolveThemeUpdaterConfig(blueprint.themeUpdater);
    return updater.googleDriveFolderName?.trim() || '';
  }, [blueprint.themeUpdater]);

  const existingDriveLink = useMemo(() => {
    const updater = resolveThemeUpdaterConfig(blueprint.themeUpdater);
    const parsed = normalizeGoogleDriveFolderUrl(updater.googleDriveFolderUrl);
    return parsed.valid ? parsed : null;
  }, [blueprint.themeUpdater]);

  const existingGitHubLink = useMemo(() => {
    const updater = resolveThemeUpdaterConfig(blueprint.themeUpdater);
    const parsed = normalizeGitHubThemeRepoUrl(updater.githubRepoUrl);
    return parsed.valid &&
      (updater.sourceMode === 'github' || updater.sourceMode === 'github-and-drive')
      ? parsed
      : null;
  }, [blueprint.themeUpdater]);

  const matchingExistingZip = useMemo(
    () =>
      existingFiles.find(
        (f) => f.name.toLowerCase() === targetZipFilename.toLowerCase(),
      ) ?? null,
    [existingFiles, targetZipFilename],
  );

  const matchingExistingManifest = useMemo(
    () =>
      existingFiles.find((f) => {
        const lower = f.name.toLowerCase();
        return lower === 'theme-update.json' || lower === 'update.json';
      }) ?? null,
    [existingFiles],
  );

  // Reset transient modal state whenever opened and pre-target the theme's remembered Drive folder
  useEffect(() => {
    if (!open) return;
    setStep('browse');
    setReleaseVersion(blueprint.version);
    setEnablePublicShare(true);
    setPublishError(null);
    setPublishedSummary(null);
    setShowNewFolderForm(false);
    setNewFolderName('');
    setFolderError(null);
    if (existingDriveLink) {
      setSelectedFolder({
        id: existingDriveLink.folderId,
        name: rememberedFolderName || 'Saved Drive Folder',
        webViewLink: existingDriveLink.canonicalUrl,
      });
    } else {
      setSelectedFolder({
        id: 'root',
        name: 'My Drive',
        webViewLink: 'https://drive.google.com/drive/my-drive',
      });
    }
  }, [open, blueprint.id, blueprint.version, existingDriveLink, rememberedFolderName]);

  // Escape key dismissal (disabled during active upload)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPublishing) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, isPublishing, onClose]);

  const handleAuthError = useCallback(
    (err: unknown): boolean => {
      if (err instanceof DriveAuthError) {
        clearDriveToken();
        setFolderError(err.message);
        setPublishError(err.message);
        return true;
      }
      return false;
    },
    [clearDriveToken],
  );

  const loadFolderContents = useCallback(
    async (token: string, parentId: string, queryText: string) => {
      setLoadingFolders(true);
      setFolderError(null);
      try {
        const list = await listDriveFolders(token, parentId, queryText);
        if (activeSearchRef.current !== queryText) return;
        setFolders(list);
      } catch (err) {
        if (!handleAuthError(err)) {
          setFolderError(
            err instanceof Error ? err.message : 'Unable to browse Google Drive folders.',
          );
        }
      } finally {
        setLoadingFolders(false);
      }
    },
    [handleAuthError],
  );

  const inspectSelectedFolder = useCallback(
    async (token: string, folderId: string) => {
      if (folderId === 'root') {
        setExistingFiles([]);
        setFolderAlreadyShared(false);
        return;
      }
      setLoadingFiles(true);
      setCheckingSharing(true);
      try {
        const [files, isShared] = await Promise.all([
          listDriveFolderReleaseFiles(token, folderId),
          checkFolderHasPublicLinkSharing(token, folderId),
        ]);
        setExistingFiles(files);
        setFolderAlreadyShared(isShared);
      } catch (err) {
        if (!handleAuthError(err)) {
          setExistingFiles([]);
          setFolderAlreadyShared(false);
        }
      } finally {
        setLoadingFiles(false);
        setCheckingSharing(false);
      }
    },
    [handleAuthError],
  );

  // Load linked folder metadata once when authenticated and modal opens
  useEffect(() => {
    if (!open || !driveAccessToken || !existingDriveLink) {
      setLinkedFolderMeta(null);
      return;
    }
    let cancelled = false;
    getDriveFolderMetadata(driveAccessToken, existingDriveLink.folderId)
      .then((meta) => {
        if (cancelled) return;
        setLinkedFolderMeta(meta);
        setSelectedFolder((prev) => (prev.id === 'root' ? meta : prev));
      })
      .catch(() => {
        if (!cancelled) setLinkedFolderMeta(null);
      });
    return () => {
      cancelled = true;
    };
  }, [open, driveAccessToken, existingDriveLink]);

  // Debounced folder listing
  useEffect(() => {
    if (!open || !driveAccessToken || step !== 'browse') return;
    const timer = window.setTimeout(() => {
      void loadFolderContents(driveAccessToken, currentParentId, searchQuery);
    }, searchQuery.trim() ? 220 : 0);
    return () => window.clearTimeout(timer);
  }, [open, driveAccessToken, step, currentParentId, searchQuery, loadFolderContents]);

  // Inspect existing files & sharing status whenever the selected folder changes
  useEffect(() => {
    if (!open || !driveAccessToken || step !== 'browse') return;
    void inspectSelectedFolder(driveAccessToken, selectedFolder.id);
  }, [open, driveAccessToken, step, selectedFolder.id, inspectSelectedFolder]);

  if (!open) return null;

  const canReviewAndPublish = selectedFolder.id !== 'root';

  const handleOpenFolder = (folder: DriveFolderItem) => {
    setSearchQuery('');
    setSelectedFolder(folder);
    setBreadcrumbs((prev) => {
      const idx = prev.findIndex((b) => b.id === folder.id);
      if (idx >= 0) return prev.slice(0, idx + 1);
      return [...prev, { id: folder.id, name: folder.name }];
    });
  };

  const handleJumpToBreadcrumb = (index: number) => {
    const target = breadcrumbs[index];
    if (!target) return;
    setSearchQuery('');
    setBreadcrumbs(breadcrumbs.slice(0, index + 1));
    setSelectedFolder({
      id: target.id,
      name: target.name,
      webViewLink:
        target.id === 'root'
          ? 'https://drive.google.com/drive/my-drive'
          : getCanonicalDriveFolderUrl(target.id),
    });
  };

  const handleCreateFolder = async (e: FormEvent) => {
    e.preventDefault();
    if (!driveAccessToken) return;
    const cleanName = newFolderName.trim();
    if (!cleanName) return;

    setCreatingFolder(true);
    setFolderError(null);
    try {
      const created = await createDriveFolder(driveAccessToken, cleanName, currentParentId);
      setFolders((prev) => [created, ...prev]);
      setSelectedFolder(created);
      setNewFolderName('');
      setShowNewFolderForm(false);
    } catch (err) {
      if (!handleAuthError(err)) {
        setFolderError(
          err instanceof Error ? err.message : 'Could not create folder in Google Drive.',
        );
      }
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleConfirmPublish = async () => {
    if (!driveAccessToken || selectedFolder.id === 'root') return;

    const folderId = selectedFolder.id;
    const folderName = selectedFolder.name;
    const folderUrl = getCanonicalDriveFolderUrl(folderId);
    const shouldShare = enablePublicShare && !folderAlreadyShared;

    const initialSteps: ProgressStep[] = [
      { id: 'blueprint', label: 'Fill in Theme Auto-Updater settings', status: 'active' },
      { id: 'zip', label: `Package ${targetZipFilename} with embedded Drive updater`, status: 'pending' },
      {
        id: 'uploadZip',
        label: matchingExistingZip
          ? `Overwrite ${targetZipFilename} in "${folderName}"`
          : `Upload ${targetZipFilename} to "${folderName}"`,
        status: 'pending',
      },
      {
        id: 'uploadManifest',
        label: matchingExistingManifest
          ? `Update ${matchingExistingManifest.name} in place`
          : 'Create theme-update.json manifest',
        status: 'pending',
      },
      {
        id: 'share',
        label: folderAlreadyShared
          ? 'Folder already shared for WordPress updates'
          : shouldShare
            ? 'Enable "Anyone with the link can view" sharing'
            : 'Keep existing folder sharing permissions',
        status: folderAlreadyShared || !shouldShare ? 'skipped' : 'pending',
      },
    ];

    const patchStep = (
      id: ProgressStep['id'],
      status: ProgressStep['status'],
      detail?: string,
    ) => {
      setProgressSteps((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status, detail } : item)),
      );
    };

    setStep('publishing');
    setPublishError(null);
    setProgressSteps(initialSteps);

    try {
      // 1. Auto-fill blueprint Theme Auto-Updater BEFORE generating the ZIP
      const updatedBlueprint = buildBlueprintWithDriveUpdater(
        blueprint,
        folderId,
        normalizedVersion,
        {
          folderName,
          zipFilename: targetZipFilename,
          recordRelease: true,
        },
      );
      patchStep('blueprint', 'done');

      // 2. Package theme ZIP with the updated Drive URL & version embedded inside style.css & inc/theme-updater.php
      patchStep('zip', 'active');
      const packaged = await createWordPressThemeZip(updatedBlueprint, {
        heroAsset: bundledHeroAsset,
        logoAsset: bundledLogoAsset,
        bundledPluginAssets,
      });
      patchStep('zip', 'done', `${packaged.fileCount} files · ${formatBytesCompact(packaged.bytes.byteLength)}`);

      // 3. Upload (or overwrite) the versioned theme ZIP
      patchStep('uploadZip', 'active');
      await uploadOrUpdateDriveFile(driveAccessToken, {
        folderId,
        fileName: packaged.filename,
        mimeType: 'application/zip',
        bytes: packaged.bytes,
        existingFileId: matchingExistingZip?.id,
      });
      patchStep('uploadZip', 'done');

      // 4. Create or update theme-update.json in place
      patchStep('uploadManifest', 'active');
      const manifestName = matchingExistingManifest?.name || 'theme-update.json';
      const manifestJson = buildDriveReleaseManifestJson(
        updatedBlueprint,
        packaged.filename,
        folderId,
      );
      const manifestBytes = new TextEncoder().encode(manifestJson);
      await uploadOrUpdateDriveFile(driveAccessToken, {
        folderId,
        fileName: manifestName,
        mimeType: 'application/json',
        bytes: manifestBytes,
        existingFileId: matchingExistingManifest?.id,
      });
      patchStep('uploadManifest', 'done');

      // 5. Optional link-sharing for zero-API-key WordPress updates
      let shareStatus: PublishedSummary['shareStatus'] = folderAlreadyShared
        ? 'already-shared'
        : 'manual';
      let shareWarning: string | undefined;

      if (shouldShare) {
        patchStep('share', 'active');
        try {
          await enableFolderPublicLinkSharing(driveAccessToken, folderId);
          shareStatus = 'enabled';
          patchStep('share', 'done');
        } catch (shareErr) {
          if (shareErr instanceof DriveAuthError) {
            throw shareErr;
          }
          shareStatus = 'warning';
          shareWarning =
            shareErr instanceof Error
              ? shareErr.message
              : 'Files uploaded, but automatic link sharing was blocked. Share the folder manually in Google Drive.';
          patchStep('share', 'warning', 'Share manually in Google Drive');
        }
      }

      // Apply the updated blueprint to Studio state (auto-filling Theme Auto-Updates!)
      onApplyPublishedBlueprint(updatedBlueprint);

      setPublishedSummary({
        folderId,
        folderName,
        folderUrl,
        zipFilename: packaged.filename,
        zipSizeBytes: packaged.bytes.byteLength,
        zipOverwrote: Boolean(matchingExistingZip),
        manifestUpdated: Boolean(matchingExistingManifest),
        shareStatus,
        shareWarning,
        updaterMode:
          updatedBlueprint.themeUpdater?.sourceMode === 'github-and-drive'
            ? 'github-and-drive'
            : 'google-drive',
        version: updatedBlueprint.version,
        localZipBytes: packaged.bytes,
      });
      setStep('done');
    } catch (err) {
      if (!handleAuthError(err)) {
        setPublishError(
          err instanceof Error
            ? err.message
            : 'Could not finish saving the release to Google Drive.',
        );
      }
      setProgressSteps((prev) =>
        prev.map((item) => (item.status === 'active' ? { ...item, status: 'warning' } : item)),
      );
    }
  };

  const handleDownloadLocalCopy = () => {
    if (!publishedSummary) return;
    const copy = new Uint8Array(publishedSummary.localZipBytes.byteLength);
    copy.set(publishedSummary.localZipBytes);
    const blob = new Blob([copy.buffer], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    try {
      const a = document.createElement('a');
      a.href = url;
      a.download = publishedSummary.zipFilename;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } finally {
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-drive-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isPublishing) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3 shrink-0">
          <div>
            <h2
              id="save-drive-modal-title"
              className="font-display text-base sm:text-lg font-bold text-slate-900"
            >
              Save Theme Release to Google Drive
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Upload <span className="font-mono text-slate-700">{targetZipFilename}</span> &amp;{' '}
              <span className="font-mono text-slate-700">theme-update.json</span> and auto-fill
              WordPress Theme Auto-Updates.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isPublishing}
            aria-label="Close Google Drive dialog"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Unauthenticated / Expired Auth Gate */}
          {!driveAccessToken && (
            <div className="py-6 px-4 text-center space-y-4">
              <div className="mx-auto w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center">
                <FolderOpen className="w-6 h-6 text-blue-600" />
              </div>
              <div className="max-w-md mx-auto space-y-1.5">
                <h3 className="text-base font-semibold text-slate-900">
                  Connect Google Drive to publish releases
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  With your permission, PressForge Studio will browse your Drive folders, let you
                  create a dedicated release folder, upload your theme ZIP and{' '}
                  <code className="font-mono text-[11px]">theme-update.json</code>, and optionally
                  enable link-sharing for automatic WordPress updates.
                </p>
              </div>

              {(existingDriveLink || existingGitHubLink) && (
                <div className="max-w-md mx-auto rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-700">
                    Remembered for {blueprint.themeName} (v{blueprint.version})
                  </div>
                  {existingDriveLink && (
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-700">
                      <span className="truncate">
                        Drive: <strong className="text-slate-900">{rememberedFolderName || 'Saved Folder'}</strong>
                      </span>
                      <a
                        href={existingDriveLink.canonicalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-medium text-blue-700 hover:underline shrink-0 inline-flex items-center gap-1"
                      >
                        Open
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </div>
                  )}
                  {existingGitHubLink && (
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-700">
                      <span className="truncate">
                        GitHub: <strong className="text-slate-900">{existingGitHubLink.owner}/{existingGitHubLink.repo}</strong>
                      </span>
                      <a
                        href={existingGitHubLink.canonicalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-medium text-blue-700 hover:underline shrink-0 inline-flex items-center gap-1"
                      >
                        Open
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </div>
                  )}
                </div>
              )}

              {driveAuthError && (
                <div
                  role="alert"
                  className="max-w-md mx-auto rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 flex items-start gap-2 text-left"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <span>{driveAuthError}</span>
                </div>
              )}

              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => void connectGoogleDrive()}
                  disabled={isConnectingDrive}
                  className="inline-flex items-center gap-3 px-5 py-2.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isConnectingDrive ? (
                    <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                  ) : (
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      className="w-4 h-4 shrink-0"
                      aria-hidden="true"
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  )}
                  <span>{isConnectingDrive ? 'Connecting...' : 'Sign in with Google'}</span>
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                Your Drive connection stays in memory for this tab only and is never stored in
                exported theme ZIPs.
              </p>
            </div>
          )}

          {/* Step 1: Browse or Create Folder */}
          {driveAccessToken && step === 'browse' && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 text-slate-600 min-w-0">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate">
                    Connected{driveUserEmail ? ` as ${driveUserEmail}` : ' to Google Drive'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={clearDriveToken}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Disconnect
                </button>
              </div>

              {/* Linked Folder Quick Banner */}
              {linkedFolderMeta && selectedFolder.id !== linkedFolderMeta.id && (
                <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="text-blue-900 font-medium">Currently linked folder: </span>
                    <span className="text-blue-800 truncate">{linkedFolderMeta.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedFolder(linkedFolderMeta)}
                    className="shrink-0 text-[11px] font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
                  >
                    Use This Folder
                  </button>
                </div>
              )}

              {/* Search & Actions Bar */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search Google Drive folders..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 focus:bg-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewFolderForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  <FolderPlus className="w-3.5 h-3.5 text-blue-600" />
                  <span>New Folder</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void loadFolderContents(driveAccessToken, currentParentId, searchQuery)
                  }
                  disabled={loadingFolders}
                  aria-label="Refresh Drive folders"
                  className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingFolders ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {/* Inline New Folder Creator */}
              {showNewFolderForm && (
                <form
                  onSubmit={(e) => void handleCreateFolder(e)}
                  className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg border border-blue-200 bg-blue-50/40"
                >
                  <input
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder={`${slug}-releases`}
                    autoFocus
                    className="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                  />
                  <button
                    type="submit"
                    disabled={creatingFolder || !newFolderName.trim()}
                    className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    {creatingFolder && <Loader2 className="w-3 h-3 animate-spin" />}
                    <span>Create</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewFolderForm(false);
                      setNewFolderName('');
                    }}
                    className="px-2.5 py-1.5 rounded-md text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                </form>
              )}

              {/* Breadcrumbs */}
              <div className="flex flex-wrap items-center gap-1 text-xs text-slate-600 px-1">
                {breadcrumbs.map((crumb, idx) => (
                  <div key={crumb.id} className="inline-flex items-center gap-1">
                    {idx > 0 && <ChevronRight className="w-3 h-3 text-slate-400" />}
                    <button
                      type="button"
                      onClick={() => handleJumpToBreadcrumb(idx)}
                      className={`hover:text-blue-600 cursor-pointer ${
                        idx === breadcrumbs.length - 1 ? 'font-semibold text-slate-900' : ''
                      }`}
                    >
                      {crumb.name}
                    </button>
                  </div>
                ))}
              </div>

              {folderError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{folderError}</span>
                </div>
              )}

              {/* Folder List */}
              <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
                <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
                  {loadingFolders ? (
                    <div className="p-3 space-y-2">
                      {[1, 2, 3].map((n) => (
                        <div key={n} className="h-9 rounded bg-slate-100 animate-pulse" />
                      ))}
                    </div>
                  ) : folders.length === 0 ? (
                    <div className="py-8 px-4 text-center space-y-1">
                      <Folder className="w-6 h-6 text-slate-300 mx-auto" />
                      <p className="text-xs font-medium text-slate-600">
                        {searchQuery.trim()
                          ? 'No folders match your search'
                          : 'No subfolders in this location'}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {selectedFolder.id === 'root'
                          ? 'Click "New Folder" above to create a dedicated theme release folder.'
                          : `You can save directly into "${selectedFolder.name}" or create a subfolder.`}
                      </p>
                    </div>
                  ) : (
                    folders.map((folder) => {
                      const isSelected = selectedFolder.id === folder.id;
                      return (
                        <div
                          key={folder.id}
                          className={`px-3 py-2 flex items-center justify-between gap-2 transition-colors ${
                            isSelected ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedFolder(folder)}
                            onDoubleClick={() => handleOpenFolder(folder)}
                            className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
                          >
                            {isSelected ? (
                              <FolderOpen className="w-4 h-4 text-blue-600 shrink-0" />
                            ) : (
                              <Folder className="w-4 h-4 text-slate-400 shrink-0" />
                            )}
                            <span
                              className={`text-xs truncate ${
                                isSelected ? 'font-semibold text-blue-900' : 'text-slate-800'
                              }`}
                            >
                              {folder.name}
                            </span>
                            {linkedFolderMeta?.id === folder.id && (
                              <span className="text-[10px] font-medium text-emerald-700 shrink-0">
                                · Linked
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenFolder(folder)}
                            title={`Open ${folder.name}`}
                            aria-label={`Open ${folder.name}`}
                            className="px-2 py-1 rounded text-[11px] font-medium text-slate-500 hover:text-blue-700 hover:bg-blue-100/60 cursor-pointer shrink-0 inline-flex items-center gap-0.5"
                          >
                            <span>Open</span>
                            <ChevronRight className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Selected Folder Inspection + Version Control */}
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-700">
                      Selected Destination
                    </span>
                    {selectedFolder.id !== 'root' && !checkingSharing && (
                      <span
                        className={`text-[10px] font-medium ${
                          folderAlreadyShared ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {folderAlreadyShared ? 'Link-shared' : 'Private'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    {selectedFolder.name}
                  </p>
                  {selectedFolder.id === 'root' ? (
                    <p className="text-[11px] text-amber-700">
                      Choose an existing folder or create a new one so WordPress can read updates
                      cleanly.
                    </p>
                  ) : loadingFiles ? (
                    <p className="text-[11px] text-slate-400">Checking existing release files...</p>
                  ) : existingFiles.length === 0 ? (
                    <p className="text-[11px] text-slate-500">
                      No theme ZIP or manifest files in this folder yet.
                    </p>
                  ) : (
                    <ul className="space-y-1 pt-0.5">
                      {existingFiles.slice(0, 3).map((file) => (
                        <li
                          key={file.id}
                          className="flex items-center gap-1.5 text-[11px] text-slate-600 truncate"
                        >
                          {file.name.toLowerCase().endsWith('.json') ? (
                            <FileJson className="w-3 h-3 text-blue-500 shrink-0" />
                          ) : (
                            <FileArchive className="w-3 h-3 text-slate-400 shrink-0" />
                          )}
                          <span className="truncate font-mono text-[10px]">{file.name}</span>
                        </li>
                      ))}
                      {existingFiles.length > 3 && (
                        <li className="text-[10px] text-slate-400">
                          +{existingFiles.length - 3} more release file(s)
                        </li>
                      )}
                    </ul>
                  )}
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                  <label
                    htmlFor="drive-release-version"
                    className="block text-[11px] font-semibold text-slate-700"
                  >
                    Release Version
                  </label>
                  <input
                    id="drive-release-version"
                    type="text"
                    value={releaseVersion}
                    onChange={(e) => setReleaseVersion(e.target.value)}
                    placeholder="1.0.0"
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setReleaseVersion((v) => bumpSemver(v, 'patch'))}
                      className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[10px] font-medium text-slate-700 cursor-pointer"
                    >
                      Patch (+0.0.1)
                    </button>
                    <button
                      type="button"
                      onClick={() => setReleaseVersion((v) => bumpSemver(v, 'minor'))}
                      className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[10px] font-medium text-slate-700 cursor-pointer"
                    >
                      Minor (+0.1.0)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Mandatory Explicit Confirmation */}
          {driveAccessToken && step === 'confirm' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  Confirm Google Drive Release
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FolderOpen className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {selectedFolder.name}
                    </span>
                  </div>
                  <span className="text-xs font-mono font-semibold text-slate-700 shrink-0">
                    v{normalizedVersion}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-slate-500 break-all">
                  {getCanonicalDriveFolderUrl(selectedFolder.id)}
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-800">
                  Changes that will be made in your Google Drive &amp; theme:
                </div>
                <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white text-xs">
                  <li className="px-3.5 py-2.5 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <FileArchive className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-mono text-[11px] font-semibold text-slate-900">
                          {targetZipFilename}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {matchingExistingZip
                            ? 'A file with this exact name already exists and will be overwritten.'
                            : 'Uploads a new versioned WordPress theme archive with updater embedded.'}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-semibold shrink-0 px-2 py-0.5 rounded border ${
                        matchingExistingZip
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {matchingExistingZip ? 'Overwrite' : 'New File'}
                    </span>
                  </li>
                  <li className="px-3.5 py-2.5 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <FileJson className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-mono text-[11px] font-semibold text-slate-900">
                          {matchingExistingManifest?.name || 'theme-update.json'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {matchingExistingManifest
                            ? 'Updates the existing manifest in place to point WordPress at this release.'
                            : 'Creates the release manifest pointing WordPress at this ZIP.'}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-semibold shrink-0 px-2 py-0.5 rounded border ${
                        matchingExistingManifest
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {matchingExistingManifest ? 'Update' : 'New File'}
                    </span>
                  </li>
                  <li className="px-3.5 py-2.5 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <RefreshCw className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-slate-900">
                          Auto-fill Theme Auto-Updates
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {existingGitHubLink
                            ? `Upgrades updater to GitHub + Google Drive (${existingGitHubLink.owner}/${existingGitHubLink.repo} preserved).`
                            : 'Enables Google Drive Folder updates and writes Update URI in style.css.'}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold shrink-0 px-2 py-0.5 rounded border bg-blue-50 text-blue-700 border-blue-200">
                      Auto-Fill
                    </span>
                  </li>
                </ul>
              </div>

              {/* Link Sharing Toggle */}
              <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-3">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={folderAlreadyShared ? true : enablePublicShare}
                    disabled={folderAlreadyShared}
                    onChange={(e) => setEnablePublicShare(e.target.checked)}
                    className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <div className="text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                      <Share2 className="w-3.5 h-3.5 text-blue-600" />
                      <span>
                        {folderAlreadyShared
                          ? 'Folder already shared as "Anyone with the link can view"'
                          : 'Enable "Anyone with the link can view" on this folder'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                      Allows WordPress sites to check <code className="font-mono">theme-update.json</code>{' '}
                      and download theme updates with zero API key setup.
                    </p>
                  </div>
                </label>
              </div>
            </div>
          )}

          {/* Step 3: Live Publishing Progress */}
          {driveAccessToken && step === 'publishing' && (
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                {progressSteps.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50/60 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.status === 'active' && (
                        <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
                      )}
                      {item.status === 'done' && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      )}
                      {item.status === 'warning' && (
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      )}
                      {(item.status === 'pending' || item.status === 'skipped') && (
                        <div className="w-4 h-4 rounded-full border border-slate-300 shrink-0" />
                      )}
                      <span
                        className={`truncate ${
                          item.status === 'skipped'
                            ? 'text-slate-400'
                            : item.status === 'active'
                              ? 'font-semibold text-slate-900'
                              : 'text-slate-700'
                        }`}
                      >
                        {item.label}
                      </span>
                    </div>
                    {item.detail && (
                      <span className="text-[10px] font-mono text-slate-500 shrink-0">
                        {item.detail}
                      </span>
                    )}
                  </div>
                ))}
              </div>

              {publishError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{publishError}</span>
                </div>
              )}
            </div>
          )}

          {/* Step 4: Published Success Summary */}
          {step === 'done' && publishedSummary && (
            <div className="space-y-4 py-2">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <div className="text-sm font-semibold text-emerald-950">
                    Published v{publishedSummary.version} to &ldquo;{publishedSummary.folderName}
                    &rdquo;
                  </div>
                  <p className="text-emerald-900 leading-relaxed">
                    Uploaded <code className="font-mono">{publishedSummary.zipFilename}</code> (
                    {formatBytesCompact(publishedSummary.zipSizeBytes)}) and{' '}
                    <code className="font-mono">theme-update.json</code>. Your theme&apos;s{' '}
                    <strong>Auto-Updater</strong> is now filled in and active in{' '}
                    <strong>
                      {publishedSummary.updaterMode === 'github-and-drive'
                        ? 'GitHub + Google Drive'
                        : 'Google Drive Folder'}
                    </strong>{' '}
                    mode.
                  </p>
                </div>
              </div>

              {publishedSummary.shareStatus === 'warning' && publishedSummary.shareWarning && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{publishedSummary.shareWarning}</span>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                <a
                  href={publishedSummary.folderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-800"
                >
                  <ExternalLink className="w-4 h-4 text-blue-600" />
                  <span>Open Folder in Google Drive</span>
                </a>
                <button
                  type="button"
                  onClick={handleDownloadLocalCopy}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-800 cursor-pointer"
                >
                  <Download className="w-4 h-4 text-slate-600" />
                  <span>Download Local ZIP Copy</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3 shrink-0">
          {!driveAccessToken ? (
            <>
              <span className="text-[11px] text-slate-500">Google Drive v3</span>
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
            </>
          ) : step === 'browse' ? (
            <>
              <span className="text-[11px] text-slate-500 truncate">
                {canReviewAndPublish
                  ? `Destination: ${selectedFolder.name}`
                  : 'Select or create a destination folder'}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!canReviewAndPublish}
                  onClick={() => setStep('confirm')}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                >
                  Review &amp; Publish
                </button>
              </div>
            </>
          ) : step === 'confirm' ? (
            <>
              <button
                type="button"
                onClick={() => setStep('browse')}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Back
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmPublish()}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Confirm &amp; Publish to Drive
                </button>
              </div>
            </>
          ) : step === 'publishing' ? (
            publishError ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setPublishError(null);
                    setStep('browse');
                  }}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Back to Folder
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmPublish()}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Retry Publish
                </button>
              </>
            ) : (
              <span className="text-[11px] text-slate-500">Publishing release to Google Drive...</span>
            )
          ) : (
            <>
              <span className="text-[11px] text-emerald-700 font-medium">
                Theme Auto-Updates updated automatically
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
              >
                Done
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
