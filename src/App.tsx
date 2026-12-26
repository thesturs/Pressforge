/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  Cloud,
  Compass,
  HelpCircle,
  LogIn,
  LogOut,
  Sparkles,
  X,
} from 'lucide-react';
import {
  APP_VERSION,
  type AiAuditTip,
  type BrandLogoState,
  type BuilderMode,
  type BundledHeroImageAsset,
  type BundledLogoAsset,
  type BundledPluginZipAsset,
  type GenerationMode,
  type MegaMenuConfig,
  type MobileNavView,
  type PreviewColorMode,
  type PreviewPage,
  type PreviewViewport,
  type ReferenceImageState,
  type StreamProgressState,
  type StudioDefaultStack,
  type ThemeUpgradeOptions,
  type UploadedThemeAnalysis,
  type WizardSiteType,
  type WordPressThemeBlueprint,
  type WorkspaceTab,
} from './types/theme';
import { DEFAULT_THEME_BLUEPRINT, STARTER_BRIEF_PRESETS } from './utils/themePresets';
import { normalizeBlueprint } from './utils/sanitizers';
import { extractTopLevelNavLabels } from './utils/megaMenu';
import {
  applyDefaultStackToBlueprint,
  clearLocalDefaultStack,
  extractDefaultStackFromBlueprint,
  loadLocalDefaultStack,
  saveLocalDefaultStack,
} from './utils/defaultStack';
import { mergeBlueprintPatch, type BlueprintPatch } from './utils/aiOptimization';
import { applyInlineFieldEdit } from './utils/previewBridge';
import { getHeroAssetRelativePath, getLogoAssetRelativePath } from './utils/imageValidation';
import { getActiveInstallerPlugins } from './utils/pluginInstaller';
import { generateWordPressThemeFiles } from './utils/wpThemeGenerator';
import { downloadWordPressThemeZip } from './utils/zipExporter';
import {
  analyzeThemeZip,
  buildCompactAuditPayload,
  buildThemeUpgradePlan,
  createDefaultUpgradeOptions,
  createSampleLegacyThemeZip,
  createSampleParentAndChildZips,
  exportUpgradedThemeZip,
} from './utils/themeZipUpgrader';
import { useCloudAuth } from './context/CloudAuthContext';
import { TopBar } from './components/TopBar';
import { GeneratorSidebar } from './components/GeneratorSidebar';
import { ThemeWizardPanel } from './components/ThemeWizardPanel';
import { ThemeUpgraderPanel } from './components/ThemeUpgraderPanel';
import { ThemeUpgradeWorkbench } from './components/ThemeUpgradeWorkbench';
import { LivePreviewStage } from './components/LivePreviewStage';
import { CssTokensPanel } from './components/CssTokensPanel';
import { ThemeFilesPanel } from './components/ThemeFilesPanel';
import { PluginCompatPanel } from './components/PluginCompatPanel';
import { OptionsGuidePanel } from './components/OptionsGuidePanel';
import { HelpModal } from './components/HelpModal';
import { SaveToDriveModal } from './components/SaveToDriveModal';
import { ThemesLibraryPanel } from './components/ThemesLibraryPanel';
import {
  createDuplicateThemeBlueprint,
  createFreshThemeBlueprint,
  MAX_LOCAL_THEMES,
  mergeTrackedThemes,
  recordThemeRelease,
} from './utils/themeTracker';

const STORAGE_KEY = 'pressforge_saved_themes_v1';
const BUILDER_MODE_STORAGE_KEY = 'pressforge_builder_mode_v1';

function loadInitialBuilderMode(): BuilderMode {
  try {
    const stored = window.localStorage.getItem(BUILDER_MODE_STORAGE_KEY);
    if (stored === 'wizard' || stored === 'upgrade' || stored === 'advanced-ai') {
      return stored;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'wizard';
}

function loadSavedThemes(): WordPressThemeBlueprint[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [DEFAULT_THEME_BLUEPRINT];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.themeName) {
      return parsed.map((item) => normalizeBlueprint(item, DEFAULT_THEME_BLUEPRINT));
    }
  } catch {
    // Ignore storage read errors
  }
  return [DEFAULT_THEME_BLUEPRINT];
}

function getBlueprintSyncFingerprint(bp: WordPressThemeBlueprint): string {
  const { updatedAt: _ignored, ...rest } = bp;
  return JSON.stringify(rest);
}

export default function App() {
  const {
    user,
    authReady,
    isSigningIn,
    authError,
    cloudThemes,
    cloudDefaultStack,
    cloudSyncStatus,
    signInWithGoogle,
    signOutUser,
    saveThemeToCloud,
    deleteThemeFromCloud,
    saveDefaultStackToCloud,
    deleteDefaultStackFromCloud,
    importLocalThemesToCloud,
    clearAuthError,
  } = useCloudAuth();

  const [localThemes, setLocalThemes] = useState<WordPressThemeBlueprint[]>(loadSavedThemes);
  const [localDefaultStack, setLocalDefaultStack] = useState<StudioDefaultStack | null>(
    loadLocalDefaultStack,
  );
  const [blueprint, setBlueprint] = useState<WordPressThemeBlueprint>(() => loadSavedThemes()[0]);
  const [brief, setBrief] = useState<string>(STARTER_BRIEF_PRESETS[0].brief);
  const [builderMode, setBuilderMode] = useState<BuilderMode>(loadInitialBuilderMode);
  const [wizardSiteType, setWizardSiteType] = useState<WizardSiteType>('portfolio');
  const [wizardStep, setWizardStep] = useState<number>(0);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('preview');
  const [mobileView, setMobileView] = useState<MobileNavView>('generator');
  const [viewport, setViewport] = useState<PreviewViewport>('desktop');
  const [previewPage, setPreviewPage] = useState<PreviewPage>('home');
  const [previewColorMode, setPreviewColorMode] = useState<PreviewColorMode>('light');
  const [showPluginRegions, setShowPluginRegions] = useState<boolean>(false);
  const [directEditMode, setDirectEditMode] = useState<boolean>(false);
  const [pinnedMegaMenuId, setPinnedMegaMenuId] = useState<string | null>(null);
  const [cssSplitPreviewOpen, setCssSplitPreviewOpen] = useState<boolean>(true);
  const [streamProgress, setStreamProgress] = useState<StreamProgressState | null>(null);

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isRefining, setIsRefining] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState<boolean>(false);
  const [saveToDriveOpen, setSaveToDriveOpen] = useState<boolean>(false);
  const [requestedFilePath, setRequestedFilePath] = useState<string | null>(null);
  const [generationMode, setGenerationMode] = useState<GenerationMode>('fast');
  const [referenceImage, setReferenceImage] = useState<ReferenceImageState | null>(null);
  const [brandLogo, setBrandLogo] = useState<BrandLogoState | null>(null);
  const [bundledPluginAssets, setBundledPluginAssets] = useState<
    Record<string, BundledPluginZipAsset>
  >({});

  // Theme ZIP Upgrader state (100% local in-browser by default)
  const [uploadedThemeAnalysis, setUploadedThemeAnalysis] =
    useState<UploadedThemeAnalysis | null>(null);
  const [childThemeAnalysis, setChildThemeAnalysis] =
    useState<UploadedThemeAnalysis | null>(null);
  const [isMergeWorkflow, setIsMergeWorkflow] = useState<boolean>(false);
  const [upgradeOptions, setUpgradeOptions] = useState<ThemeUpgradeOptions | null>(null);
  const [upgradeError, setUpgradeError] = useState<string | null>(null);
  const [isAnalyzingZip, setIsAnalyzingZip] = useState<boolean>(false);
  const [isDownloadingUpgradedZip, setIsDownloadingUpgradedZip] = useState<boolean>(false);
  const [aiAuditTips, setAiAuditTips] = useState<AiAuditTip[] | null>(null);
  const [aiAuditTipsError, setAiAuditTipsError] = useState<string | null>(null);
  const [isLoadingAiAuditTips, setIsLoadingAiAuditTips] = useState<boolean>(false);

  const isSignedIn = Boolean(authReady && user?.uid && user.emailVerified);
  const lastCloudFingerprintRef = useRef<string>('');
  const dirtyForCloudRef = useRef<boolean>(false);
  const streamAbortRef = useRef<AbortController | null>(null);
  const preStreamBlueprintRef = useRef<WordPressThemeBlueprint | null>(null);

  // Merge cloud & local library when signed in so no local-only theme is ever hidden
  const displayedSavedThemes = useMemo(() => {
    if (!isSignedIn) return localThemes;
    return mergeTrackedThemes(localThemes, cloudThemes);
  }, [isSignedIn, cloudThemes, localThemes]);

  const localOnlyThemeIds = useMemo(() => {
    if (!isSignedIn) return new Set<string>();
    const cloudIds = new Set(cloudThemes.map((t) => t.id));
    return new Set(localThemes.filter((t) => !cloudIds.has(t.id)).map((t) => t.id));
  }, [isSignedIn, cloudThemes, localThemes]);

  const localOnlyThemeCount = localOnlyThemeIds.size;

  const effectiveDefaultStack = useMemo<StudioDefaultStack | null>(() => {
    if (isSignedIn && cloudDefaultStack) return cloudDefaultStack;
    return localDefaultStack;
  }, [isSignedIn, cloudDefaultStack, localDefaultStack]);

  const isCloudStackSynced = Boolean(isSignedIn && cloudDefaultStack);

  // Mirror cloud default stack into localStorage whenever signed-in sync delivers updates
  useEffect(() => {
    if (isSignedIn && cloudDefaultStack) {
      saveLocalDefaultStack(cloudDefaultStack);
      setLocalDefaultStack(cloudDefaultStack);
    }
  }, [isSignedIn, cloudDefaultStack]);

  // Keep preview color mode aligned when user toggles strategy to default-dark or off
  useEffect(() => {
    if (blueprint.darkMode.strategy === 'off') {
      setPreviewColorMode('light');
    } else if (blueprint.darkMode.strategy === 'default-dark') {
      setPreviewColorMode('dark');
    }
  }, [blueprint.darkMode.strategy]);

  const bundledHeroAsset = useMemo<BundledHeroImageAsset | null>(() => {
    if (!referenceImage || !referenceImage.bundleAsHero) return null;
    return {
      relativePath: getHeroAssetRelativePath(referenceImage.mimeType),
      mimeType: referenceImage.mimeType,
      base64Data: referenceImage.base64Data,
      dataUrl: referenceImage.dataUrl,
      sizeBytes: referenceImage.sizeBytes,
    };
  }, [referenceImage]);

  const bundledLogoAsset = useMemo<BundledLogoAsset | null>(() => {
    if (!brandLogo) return null;
    return {
      relativePath: getLogoAssetRelativePath(brandLogo.mimeType),
      mimeType: brandLogo.mimeType,
      base64Data: brandLogo.base64Data,
      dataUrl: brandLogo.dataUrl,
      sizeBytes: brandLogo.sizeBytes,
      maxHeightPx: brandLogo.maxHeightPx,
    };
  }, [brandLogo]);

  const generatedFiles = useMemo(
    () =>
      generateWordPressThemeFiles(blueprint, {
        heroAsset: bundledHeroAsset,
        logoAsset: bundledLogoAsset,
        bundledPluginAssets,
      }),
    [blueprint, bundledHeroAsset, bundledLogoAsset, bundledPluginAssets],
  );

  const handleAttachPluginZip = useCallback((pluginId: string, asset: BundledPluginZipAsset) => {
    setBundledPluginAssets((prev) => ({
      ...prev,
      [pluginId]: asset,
    }));
  }, []);

  const handleRemovePluginZip = useCallback((pluginId: string) => {
    setBundledPluginAssets((prev) => {
      if (!(pluginId in prev)) return prev;
      const next = { ...prev };
      delete next[pluginId];
      return next;
    });
  }, []);

  const upgradePlan = useMemo(() => {
    if (!uploadedThemeAnalysis || !upgradeOptions) return null;
    if (isMergeWorkflow && !childThemeAnalysis) return null;
    return buildThemeUpgradePlan(
      uploadedThemeAnalysis,
      upgradeOptions,
      isMergeWorkflow ? childThemeAnalysis : null,
    );
  }, [uploadedThemeAnalysis, upgradeOptions, isMergeWorkflow, childThemeAnalysis]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(localThemes.slice(0, MAX_LOCAL_THEMES)),
      );
    } catch {
      // Ignore storage quota issues
    }
  }, [localThemes]);

  useEffect(() => {
    try {
      window.localStorage.setItem(BUILDER_MODE_STORAGE_KEY, builderMode);
    } catch {
      // Ignore storage quota issues
    }
  }, [builderMode]);

  // Debounced cloud sync (>= 1800ms) only for user-initiated edits, skipping no-op writes
  useEffect(() => {
    if (!isSignedIn || !dirtyForCloudRef.current) return;
    const fingerprint = getBlueprintSyncFingerprint(blueprint);
    if (fingerprint === lastCloudFingerprintRef.current) return;

    const timer = window.setTimeout(() => {
      dirtyForCloudRef.current = false;
      lastCloudFingerprintRef.current = fingerprint;
      void saveThemeToCloud(blueprint).catch(() => {
        // Error surfaced by CloudAuthContext / ErrorBoundary
      });
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [blueprint, isSignedIn, saveThemeToCloud]);

  const upsertLocalTheme = useCallback((nextTheme: WordPressThemeBlueprint) => {
    setLocalThemes((prev) => {
      const filtered = prev.filter((t) => t.id !== nextTheme.id);
      return [nextTheme, ...filtered].slice(0, MAX_LOCAL_THEMES);
    });
  }, []);

  const handleUpdateBlueprint = useCallback(
    (updater: (prev: WordPressThemeBlueprint) => WordPressThemeBlueprint) => {
      dirtyForCloudRef.current = true;
      setBlueprint((prev) => {
        const updated = { ...updater(prev), updatedAt: new Date().toISOString() };
        upsertLocalTheme(updated);
        return updated;
      });
    },
    [upsertLocalTheme],
  );

  const handleInlineFieldEdit = useCallback(
    (fieldKey: string, value: string) => {
      handleUpdateBlueprint((prev) => applyInlineFieldEdit(prev, fieldKey, value));
    },
    [handleUpdateBlueprint],
  );

  const handleUpdateMegaMenu = useCallback(
    (nextMegaMenu: MegaMenuConfig) => {
      handleUpdateBlueprint((prev) => {
        const syncedNavItems = extractTopLevelNavLabels(nextMegaMenu.items, prev.navItems);
        const updatedHeaderWidgets = prev.chrome.headerWidgets?.map((widget) =>
          widget.type === 'nav-menu' ? { ...widget, items: syncedNavItems } : widget,
        );
        return {
          ...prev,
          navItems: syncedNavItems,
          megaMenu: nextMegaMenu,
          chrome: updatedHeaderWidgets
            ? { ...prev.chrome, headerWidgets: updatedHeaderWidgets }
            : prev.chrome,
        };
      });
    },
    [handleUpdateBlueprint],
  );

  const handleSaveDefaultStack = useCallback(async () => {
    const stack = extractDefaultStackFromBlueprint(blueprint);
    saveLocalDefaultStack(stack);
    setLocalDefaultStack(stack);
    if (isSignedIn) {
      try {
        await saveDefaultStackToCloud(stack);
      } catch {
        setErrorMessage(
          'Saved your default stack locally, but cloud sync could not complete right now.',
        );
      }
    }
  }, [blueprint, isSignedIn, saveDefaultStackToCloud]);

  const handleApplyDefaultStack = useCallback(() => {
    if (!effectiveDefaultStack) return;
    handleUpdateBlueprint((prev) => applyDefaultStackToBlueprint(prev, effectiveDefaultStack));
  }, [effectiveDefaultStack, handleUpdateBlueprint]);

  const handleClearDefaultStack = useCallback(async () => {
    clearLocalDefaultStack();
    setLocalDefaultStack(null);
    if (isSignedIn) {
      try {
        await deleteDefaultStackFromCloud();
      } catch {
        setErrorMessage('Cleared local default stack, but could not clear cloud copy right now.');
      }
    }
  }, [deleteDefaultStackFromCloud, isSignedIn]);

  const handleBrandLogoChange = useCallback(
    (next: BrandLogoState | null) => {
      setErrorMessage(null);
      setBrandLogo(next);
      if (next && blueprint.chrome.logoDisplayMode === 'text-only') {
        handleUpdateBlueprint((prev) => ({
          ...prev,
          chrome: {
            ...prev.chrome,
            logoDisplayMode: 'logo-or-placeholder',
          },
        }));
      }
    },
    [blueprint.chrome.logoDisplayMode, handleUpdateBlueprint],
  );

  const handleCancelStream = useCallback(() => {
    if (streamAbortRef.current) {
      streamAbortRef.current.abort();
      streamAbortRef.current = null;
    }
    if (preStreamBlueprintRef.current) {
      setBlueprint(preStreamBlueprintRef.current);
      preStreamBlueprintRef.current = null;
    }
    setStreamProgress(null);
    setIsGenerating(false);
    setIsRefining(false);
  }, []);

  const consumeThemeSseStream = useCallback(
    async (
      url: string,
      payload: Record<string, unknown>,
      kind: 'generate' | 'refine',
      onComplete: (finalBlueprint: WordPressThemeBlueprint) => void,
    ) => {
      if (streamAbortRef.current) {
        streamAbortRef.current.abort();
      }
      const controller = new AbortController();
      streamAbortRef.current = controller;
      preStreamBlueprintRef.current = blueprint;

      setStreamProgress({
        active: true,
        kind,
        stageLabel:
          kind === 'refine' ? 'Analyzing theme refinement' : 'Starting AI theme synthesis',
        completedFields: [],
      });

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const contentType = res.headers.get('content-type') || '';
      if (!res.ok) {
        const errData = contentType.includes('application/json') ? await res.json() : null;
        throw new Error(errData?.error || 'Could not stream theme update. Please try again.');
      }

      if (!res.body || !contentType.includes('text/event-stream')) {
        const data = await res.json();
        const finalBp = normalizeBlueprint(
          data.blueprint as WordPressThemeBlueprint,
          DEFAULT_THEME_BLUEPRINT,
        );
        preStreamBlueprintRef.current = null;
        onComplete(finalBp);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let receivedDone = false;

      const handleEventBlock = (block: string) => {
        const lines = block.split('\n');
        let eventType = 'message';
        const dataLines: string[] = [];
        for (const line of lines) {
          if (line.startsWith('event:')) {
            eventType = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataLines.push(line.slice(5).trim());
          }
        }
        if (dataLines.length === 0) return;
        const rawData = dataLines.join('\n');
        const parsed = JSON.parse(rawData) as Record<string, unknown>;

        if (eventType === 'stage') {
          setStreamProgress({
            active: true,
            kind,
            stageLabel: String(parsed.stageLabel || 'Streaming theme...'),
            completedFields: Array.isArray(parsed.completedFields)
              ? (parsed.completedFields as string[])
              : [],
          });
          return;
        }

        if (eventType === 'partial' && parsed.patch && typeof parsed.patch === 'object') {
          const patch = parsed.patch as BlueprintPatch;
          setBlueprint((prev) => mergeBlueprintPatch(prev, patch));
          setStreamProgress({
            active: true,
            kind,
            stageLabel: String(parsed.stageLabel || 'Streaming theme tokens...'),
            completedFields: Array.isArray(parsed.completedFields)
              ? (parsed.completedFields as string[])
              : [],
          });
          return;
        }

        if (eventType === 'error') {
          throw new Error(String(parsed.error || 'AI streaming encountered an error.'));
        }

        if (eventType === 'done' && parsed.blueprint) {
          receivedDone = true;
          const finalBp = normalizeBlueprint(
            parsed.blueprint as WordPressThemeBlueprint,
            DEFAULT_THEME_BLUEPRINT,
          );
          preStreamBlueprintRef.current = null;
          onComplete(finalBp);
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop() ?? '';
        for (const part of parts) {
          if (part.trim()) handleEventBlock(part);
        }
      }

      if (buffer.trim()) {
        handleEventBlock(buffer);
      }

      if (!receivedDone && !controller.signal.aborted) {
        throw new Error('The AI stream ended unexpectedly. Please try again.');
      }
    },
    [blueprint],
  );

  const handleGenerate = useCallback(
    async (briefText: string) => {
      const trimmed = briefText.trim();
      if (trimmed.length < 12) {
        setErrorMessage(
          referenceImage
            ? 'Please enter a theme brief of at least 12 characters alongside your uploaded reference image.'
            : 'Please describe your desired WordPress theme in at least 12 characters before generating.',
        );
        return;
      }

      setErrorMessage(null);
      setIsGenerating(true);
      if (activeTab !== 'preview' && activeTab !== 'css') {
        setActiveTab('preview');
      }
      setMobileView('preview');

      try {
        await consumeThemeSseStream(
          '/api/themes/generate-stream',
          {
            brief: trimmed,
            author: blueprint.author,
            layoutStyle: blueprint.layoutStyle,
            chrome: blueprint.chrome,
            darkMode: blueprint.darkMode,
            plugins: blueprint.plugins,
            ecosystem: blueprint.ecosystem,
            generationMode,
            referenceImage: referenceImage
              ? {
                  mimeType: referenceImage.aiMimeType,
                  base64Data: referenceImage.aiBase64Data,
                  influenceMode: referenceImage.influenceMode,
                }
              : undefined,
          },
          'generate',
          (created) => {
            dirtyForCloudRef.current = true;
            setBlueprint(created);
            upsertLocalTheme(created);
          },
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        if (preStreamBlueprintRef.current) {
          setBlueprint(preStreamBlueprintRef.current);
          preStreamBlueprintRef.current = null;
        }
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'An unexpected error occurred while generating the theme.',
        );
      } finally {
        streamAbortRef.current = null;
        setStreamProgress(null);
        setIsGenerating(false);
      }
    },
    [
      activeTab,
      blueprint.author,
      blueprint.chrome,
      blueprint.darkMode,
      blueprint.ecosystem,
      blueprint.layoutStyle,
      blueprint.plugins,
      consumeThemeSseStream,
      generationMode,
      referenceImage,
      upsertLocalTheme,
    ],
  );

  const handleRefine = useCallback(
    async (instruction: string) => {
      setErrorMessage(null);
      setIsRefining(true);
      if (activeTab !== 'preview' && activeTab !== 'css') {
        setActiveTab('preview');
      }

      try {
        await consumeThemeSseStream(
          '/api/themes/refine-stream',
          {
            currentBlueprint: blueprint,
            instruction,
            generationMode,
          },
          'refine',
          (refined) => {
            dirtyForCloudRef.current = true;
            setBlueprint(refined);
            upsertLocalTheme(refined);
          },
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        if (preStreamBlueprintRef.current) {
          setBlueprint(preStreamBlueprintRef.current);
          preStreamBlueprintRef.current = null;
        }
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to refine theme right now.',
        );
      } finally {
        streamAbortRef.current = null;
        setStreamProgress(null);
        setIsRefining(false);
      }
    },
    [activeTab, blueprint, consumeThemeSseStream, generationMode, upsertLocalTheme],
  );

  const handleExportThemeZip = useCallback(
    async (targetTheme: WordPressThemeBlueprint) => {
      setIsExporting(true);
      setErrorMessage(null);
      try {
        const isCurrent = targetTheme.id === blueprint.id;
        const result = await downloadWordPressThemeZip(targetTheme, {
          heroAsset: isCurrent ? bundledHeroAsset : null,
          logoAsset: isCurrent ? bundledLogoAsset : null,
          bundledPluginAssets: isCurrent ? bundledPluginAssets : {},
        });
        const logged = recordThemeRelease(targetTheme, {
          target: 'zip',
          zipFilename: result.filename,
          version: targetTheme.version,
        });
        upsertLocalTheme(logged);
        if (isCurrent) {
          setBlueprint(logged);
        }
        if (isSignedIn) {
          void saveThemeToCloud(logged).catch(() => {});
        }
        setExportNotice(
          `Exported ${result.filename} (${result.fileCount} files, ${(result.totalBytes / 1024).toFixed(1)} KB) · Logged in My Themes`,
        );
        window.setTimeout(() => setExportNotice(null), 5000);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Failed to package WordPress theme ZIP.',
        );
      } finally {
        setIsExporting(false);
      }
    },
    [blueprint.id, bundledHeroAsset, bundledLogoAsset, bundledPluginAssets, isSignedIn, saveThemeToCloud, upsertLocalTheme],
  );

  const handleExportZip = useCallback(
    () => handleExportThemeZip(blueprint),
    [blueprint, handleExportThemeZip],
  );

  const handleSelectDesktopTab = useCallback((tab: WorkspaceTab) => {
    setActiveTab(tab);
    if (tab === 'preview' || tab === 'css') setMobileView('preview');
    if (tab === 'files') setMobileView('files');
    if (tab === 'themes') setMobileView('themes');
    if (tab === 'plugins') setMobileView('plugins');
    if (tab === 'guide') setMobileView('guide');
  }, []);

  const handleSelectMobileNav = useCallback((nav: MobileNavView) => {
    setMobileView(nav);
    if (nav === 'preview') setActiveTab('preview');
    if (nav === 'files') setActiveTab('files');
    if (nav === 'themes') setActiveTab('themes');
    if (nav === 'plugins') setActiveTab('plugins');
    if (nav === 'guide') setActiveTab('guide');
  }, []);

  const handleSelectSavedTheme = useCallback(
    (theme: WordPressThemeBlueprint, switchToPreview = false) => {
      dirtyForCloudRef.current = false;
      lastCloudFingerprintRef.current = getBlueprintSyncFingerprint(theme);
      setBlueprint(theme);
      setErrorMessage(null);
      if (switchToPreview) {
        setActiveTab('preview');
        setMobileView('preview');
      }
    },
    [],
  );

  const handleCreateNewTheme = useCallback(() => {
    const fresh = createFreshThemeBlueprint(DEFAULT_THEME_BLUEPRINT, displayedSavedThemes);
    dirtyForCloudRef.current = true;
    upsertLocalTheme(fresh);
    setBlueprint(fresh);
    setErrorMessage(null);
    if (isSignedIn) {
      void saveThemeToCloud(fresh).catch(() => {});
    }
    setExportNotice(`Created "${fresh.themeName}" · Ready to edit and track separately`);
    window.setTimeout(() => setExportNotice(null), 4000);
  }, [displayedSavedThemes, isSignedIn, saveThemeToCloud, upsertLocalTheme]);

  const handleDuplicateTheme = useCallback(
    (source: WordPressThemeBlueprint) => {
      const copy = createDuplicateThemeBlueprint(source, { preserveSources: false });
      dirtyForCloudRef.current = true;
      upsertLocalTheme(copy);
      setBlueprint(copy);
      setErrorMessage(null);
      if (isSignedIn) {
        void saveThemeToCloud(copy).catch(() => {});
      }
      setExportNotice(`Duplicated "${source.themeName}" as "${copy.themeName}"`);
      window.setTimeout(() => setExportNotice(null), 4000);
    },
    [isSignedIn, saveThemeToCloud, upsertLocalTheme],
  );

  const handleUpdateThemeRecord = useCallback(
    (updated: WordPressThemeBlueprint, notice?: string) => {
      upsertLocalTheme(updated);
      if (updated.id === blueprint.id) {
        setBlueprint(updated);
        lastCloudFingerprintRef.current = getBlueprintSyncFingerprint(updated);
      }
      if (isSignedIn) {
        void saveThemeToCloud(updated).catch(() => {});
      }
      if (notice) {
        setExportNotice(notice);
        window.setTimeout(() => setExportNotice(null), 4000);
      }
    },
    [blueprint.id, isSignedIn, saveThemeToCloud, upsertLocalTheme],
  );

  const handleOpenSaveToDriveForTheme = useCallback(
    (theme: WordPressThemeBlueprint) => {
      if (theme.id !== blueprint.id) {
        dirtyForCloudRef.current = false;
        lastCloudFingerprintRef.current = getBlueprintSyncFingerprint(theme);
        setBlueprint(theme);
      }
      setSaveToDriveOpen(true);
    },
    [blueprint.id],
  );

  const handleDeleteSavedTheme = useCallback(
    (id: string) => {
      if (isSignedIn && cloudThemes.some((t) => t.id === id)) {
        void deleteThemeFromCloud(id).catch(() => {
          // Handled via CloudAuthContext
        });
      }
      setLocalThemes((prev) => {
        const remaining = prev.filter((item) => item.id !== id);
        if (remaining.length === 0) return [DEFAULT_THEME_BLUEPRINT];
        if (blueprint.id === id) {
          setBlueprint(remaining[0]);
        }
        return remaining;
      });
    },
    [blueprint.id, cloudThemes, deleteThemeFromCloud, isSignedIn],
  );

  const handleManualSaveToCloud = useCallback(async () => {
    if (!isSignedIn) return;
    dirtyForCloudRef.current = false;
    const prevFingerprint = lastCloudFingerprintRef.current;
    lastCloudFingerprintRef.current = getBlueprintSyncFingerprint(blueprint);
    try {
      await saveThemeToCloud(blueprint);
      setExportNotice(`Saved "${blueprint.themeName}" to your cloud library`);
      window.setTimeout(() => setExportNotice(null), 3500);
    } catch {
      dirtyForCloudRef.current = true;
      lastCloudFingerprintRef.current = prevFingerprint;
      setErrorMessage(
        'Could not save this theme to your cloud library. Your local copy is safe—please try again.',
      );
    }
  }, [blueprint, isSignedIn, saveThemeToCloud]);

  const handleImportLocalToCloud = useCallback(async () => {
    if (!isSignedIn) return;
    const imported = await importLocalThemesToCloud(localThemes);
    if (imported > 0) {
      setExportNotice(`Imported ${imported} local ${imported === 1 ? 'theme' : 'themes'} to your cloud library`);
      window.setTimeout(() => setExportNotice(null), 4000);
    }
  }, [importLocalThemesToCloud, isSignedIn, localThemes]);

  const handleSaveThemeFromWizard = useCallback(() => {
    const stamped = { ...blueprint, updatedAt: new Date().toISOString() };
    upsertLocalTheme(stamped);
    if (isSignedIn) {
      void handleManualSaveToCloud();
    } else {
      setExportNotice(`Saved "${blueprint.themeName}" to your browser library`);
      window.setTimeout(() => setExportNotice(null), 3500);
    }
  }, [blueprint, handleManualSaveToCloud, isSignedIn, upsertLocalTheme]);

  const handleSelectUpgradeWorkflowMode = useCallback(
    (mode: 'upgrade' | 'merge') => {
      setUpgradeError(null);
      setAiAuditTips(null);
      setAiAuditTipsError(null);
      if (mode === 'merge') {
        setIsMergeWorkflow(true);
        if (uploadedThemeAnalysis?.checks.isChildTheme && !childThemeAnalysis) {
          setChildThemeAnalysis(uploadedThemeAnalysis);
          setUploadedThemeAnalysis(null);
          setUpgradeOptions(null);
          return;
        }
        if (uploadedThemeAnalysis && childThemeAnalysis) {
          setUpgradeOptions((prev) =>
            prev
              ? {
                  ...prev,
                  strategy: 'merge-child-parent',
                  mergedThemeName:
                    prev.mergedThemeName ||
                    `${childThemeAnalysis.headers.themeName} Standalone`,
                }
              : createDefaultUpgradeOptions(uploadedThemeAnalysis, childThemeAnalysis),
          );
        } else if (upgradeOptions) {
          setUpgradeOptions((prev) =>
            prev ? { ...prev, strategy: 'merge-child-parent' } : prev,
          );
        }
      } else {
        setIsMergeWorkflow(false);
        if (!uploadedThemeAnalysis && childThemeAnalysis) {
          setUploadedThemeAnalysis(childThemeAnalysis);
          setChildThemeAnalysis(null);
          setUpgradeOptions(createDefaultUpgradeOptions(childThemeAnalysis));
          return;
        }
        if (uploadedThemeAnalysis) {
          setUpgradeOptions((prev) =>
            prev
              ? {
                  ...prev,
                  strategy:
                    prev.strategy === 'merge-child-parent' ? 'in-place' : prev.strategy,
                }
              : createDefaultUpgradeOptions(uploadedThemeAnalysis),
          );
        }
      }
    },
    [uploadedThemeAnalysis, childThemeAnalysis, upgradeOptions],
  );

  const handleUploadThemeZip = useCallback(
    async (file: File, slot: 'parent' | 'child' = 'parent') => {
      setUpgradeError(null);
      setAiAuditTips(null);
      setAiAuditTipsError(null);
      setIsAnalyzingZip(true);
      try {
        const buffer = await file.arrayBuffer();
        const analysis = await analyzeThemeZip(buffer, file.name);
        if (slot === 'child') {
          setIsMergeWorkflow(true);
          setChildThemeAnalysis(analysis);
          if (uploadedThemeAnalysis) {
            setUpgradeOptions(createDefaultUpgradeOptions(uploadedThemeAnalysis, analysis));
          }
        } else {
          setUploadedThemeAnalysis(analysis);
          if (isMergeWorkflow) {
            if (childThemeAnalysis) {
              setUpgradeOptions(createDefaultUpgradeOptions(analysis, childThemeAnalysis));
            } else {
              setUpgradeOptions({
                ...createDefaultUpgradeOptions(analysis),
                strategy: 'merge-child-parent',
              });
            }
          } else {
            setUpgradeOptions(createDefaultUpgradeOptions(analysis));
          }
        }
      } catch (err) {
        setUpgradeError(
          err instanceof Error
            ? err.message
            : 'Could not inspect this ZIP file. Please upload a valid WordPress theme archive.',
        );
      } finally {
        setIsAnalyzingZip(false);
      }
    },
    [uploadedThemeAnalysis, childThemeAnalysis, isMergeWorkflow],
  );

  const handleLoadSampleLegacyZip = useCallback(async () => {
    setUpgradeError(null);
    setAiAuditTips(null);
    setAiAuditTipsError(null);
    setIsAnalyzingZip(true);
    try {
      const sample = await createSampleLegacyThemeZip();
      const analysis = await analyzeThemeZip(sample.buffer, sample.fileName);
      setIsMergeWorkflow(false);
      setChildThemeAnalysis(null);
      setUploadedThemeAnalysis(analysis);
      setUpgradeOptions(createDefaultUpgradeOptions(analysis));
    } catch (err) {
      setUpgradeError(
        err instanceof Error ? err.message : 'Could not load the sample legacy theme archive.',
      );
    } finally {
      setIsAnalyzingZip(false);
    }
  }, []);

  const handleLoadSampleParentChildPair = useCallback(async () => {
    setUpgradeError(null);
    setAiAuditTips(null);
    setAiAuditTipsError(null);
    setIsAnalyzingZip(true);
    try {
      const { parent, child } = await createSampleParentAndChildZips();
      const [parentAnalysis, childAnalysis] = await Promise.all([
        analyzeThemeZip(parent.buffer, parent.fileName),
        analyzeThemeZip(child.buffer, child.fileName),
      ]);
      setIsMergeWorkflow(true);
      setUploadedThemeAnalysis(parentAnalysis);
      setChildThemeAnalysis(childAnalysis);
      setUpgradeOptions(createDefaultUpgradeOptions(parentAnalysis, childAnalysis));
    } catch (err) {
      setUpgradeError(
        err instanceof Error
          ? err.message
          : 'Could not load the sample Parent + Child theme pair.',
      );
    } finally {
      setIsAnalyzingZip(false);
    }
  }, []);

  const handleSwapParentAndChild = useCallback(() => {
    setUpgradeError(null);
    setAiAuditTips(null);
    setAiAuditTipsError(null);
    const nextParent = childThemeAnalysis;
    const nextChild = uploadedThemeAnalysis;
    setUploadedThemeAnalysis(nextParent);
    setChildThemeAnalysis(nextChild);
    if (nextParent && nextChild) {
      setUpgradeOptions(createDefaultUpgradeOptions(nextParent, nextChild));
    } else if (nextParent) {
      setUpgradeOptions({
        ...createDefaultUpgradeOptions(nextParent),
        strategy: 'merge-child-parent',
      });
    } else {
      setUpgradeOptions(null);
    }
  }, [uploadedThemeAnalysis, childThemeAnalysis]);

  const handleClearUpgradeAnalysis = useCallback(
    (slot: 'all' | 'parent' | 'child' = 'all') => {
      setUpgradeError(null);
      setAiAuditTips(null);
      setAiAuditTipsError(null);
      if (slot === 'parent') {
        setUploadedThemeAnalysis(null);
        setUpgradeOptions(null);
      } else if (slot === 'child') {
        setChildThemeAnalysis(null);
        if (uploadedThemeAnalysis && !isMergeWorkflow) {
          setUpgradeOptions(createDefaultUpgradeOptions(uploadedThemeAnalysis));
        }
      } else {
        setUploadedThemeAnalysis(null);
        setChildThemeAnalysis(null);
        setUpgradeOptions(null);
      }
    },
    [uploadedThemeAnalysis, isMergeWorkflow],
  );

  const handleUpdateUpgradeOptions = useCallback(
    (updater: (prev: ThemeUpgradeOptions) => ThemeUpgradeOptions) => {
      setUpgradeOptions((prev) => (prev ? updater(prev) : prev));
    },
    [],
  );

  const handleDownloadUpgradedZip = useCallback(async () => {
    if (!uploadedThemeAnalysis || !upgradePlan) return;
    if (isMergeWorkflow && !childThemeAnalysis) return;
    setIsDownloadingUpgradedZip(true);
    setUpgradeError(null);
    try {
      const blob = await exportUpgradedThemeZip(
        uploadedThemeAnalysis,
        upgradePlan,
        isMergeWorkflow ? childThemeAnalysis : null,
      );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = upgradePlan.outputZipName;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setExportNotice(
        `Exported ${upgradePlan.outputZipName} (+${upgradePlan.addedFiles.length} added, ${upgradePlan.modifiedFiles.length} ${upgradePlan.strategy === 'merge-child-parent' ? 'merged' : 'updated'}, ${upgradePlan.removedPaths.length} cleaned)`,
      );
      window.setTimeout(() => setExportNotice(null), 5000);
    } catch (err) {
      setUpgradeError(
        err instanceof Error ? err.message : 'Could not build the upgraded WordPress theme ZIP.',
      );
    } finally {
      setIsDownloadingUpgradedZip(false);
    }
  }, [uploadedThemeAnalysis, childThemeAnalysis, isMergeWorkflow, upgradePlan]);

  const handleRequestAiAuditTips = useCallback(async () => {
    if (!uploadedThemeAnalysis || !upgradeOptions) return;
    setIsLoadingAiAuditTips(true);
    setAiAuditTipsError(null);
    try {
      const res = await fetch('/api/themes/audit-tips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildCompactAuditPayload(uploadedThemeAnalysis, upgradeOptions)),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not generate AI modernization tips right now.');
      }
      setAiAuditTips(Array.isArray(data.tips) ? (data.tips as AiAuditTip[]) : []);
    } catch (err) {
      setAiAuditTipsError(
        err instanceof Error ? err.message : 'Could not reach the AI audit tips endpoint.',
      );
    } finally {
      setIsLoadingAiAuditTips(false);
    }
  }, [uploadedThemeAnalysis, upgradeOptions]);

  const combinedError = errorMessage || authError;
  const activeBundledPluginZipCount = useMemo(() => {
    const active = getActiveInstallerPlugins(blueprint);
    return active.filter(
      (p) =>
        p.sourceType === 'bundled' &&
        Boolean(
          bundledPluginAssets[p.id] ??
            Object.values(bundledPluginAssets).find((a) => a.slug === p.slug),
        ),
    ).length;
  }, [blueprint, bundledPluginAssets]);
  const bundledBinaryCount =
    1 + (bundledHeroAsset ? 1 : 0) + (bundledLogoAsset ? 1 : 0) + activeBundledPluginZipCount;
  const canExportUpgrade = Boolean(
    builderMode === 'upgrade' &&
      uploadedThemeAnalysis &&
      upgradePlan &&
      (!isMergeWorkflow || childThemeAnalysis),
  );
  const topBarExportHandler = canExportUpgrade ? handleDownloadUpgradedZip : handleExportZip;
  const topBarExporting = canExportUpgrade ? isDownloadingUpgradedZip : isExporting;

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#F8F9FA] text-slate-900">
      <TopBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          if (builderMode === 'upgrade') {
            setBuilderMode('wizard');
          }
          handleSelectDesktopTab(tab);
        }}
        onExportZip={topBarExportHandler}
        isExporting={topBarExporting}
        onSaveToDrive={() => setSaveToDriveOpen(true)}
        showSaveToDrive={!canExportUpgrade}
      />

      {/* Mobile / Tablet Single-Row Section Switcher (fits 390px with zero clipping) */}
      <div className="lg:hidden bg-white border-b border-slate-200 px-3 py-2">
        {builderMode === 'upgrade' ? (
          <div role="tablist" aria-label="Theme upgrader mobile views" className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              role="tab"
              aria-selected={mobileView === 'generator'}
              onClick={() => handleSelectMobileNav('generator')}
              className={`min-h-[40px] px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mobileView === 'generator'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Upload &amp; Options
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileView !== 'generator'}
              onClick={() => handleSelectMobileNav('preview')}
              className={`min-h-[40px] px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mobileView !== 'generator'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Audit &amp; Diffs
            </button>
          </div>
        ) : (
          <div role="tablist" aria-label="Studio views" className="grid grid-cols-6 gap-1">
            {(
              [
                { id: 'generator', label: 'Build' },
                { id: 'themes', label: 'Themes' },
                { id: 'preview', label: 'Preview' },
                { id: 'files', label: 'Files' },
                { id: 'plugins', label: 'Plugins' },
                { id: 'guide', label: 'Guide' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={mobileView === tab.id}
                onClick={() => handleSelectMobileNav(tab.id)}
                className={`min-h-[40px] px-1 py-1.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap truncate cursor-pointer ${
                  mobileView === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Export / Sync Confirmation Bar */}
      {exportNotice && (
        <div
          role="status"
          aria-live="polite"
          className="bg-emerald-50 border-b border-emerald-200 px-4 lg:px-6 py-2.5 text-xs text-emerald-900 flex items-center justify-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
          <span className="font-medium tabular-nums">{exportNotice}</span>
        </div>
      )}

      {/* Main Split Studio Workspace */}
      <main className="flex-1 flex flex-col lg:flex-row max-w-[1600px] w-full mx-auto min-h-0">
        {/* Left Builder Rail: Guided Wizard (default, zero AI) + Advanced AI mode switch */}
        <aside
          aria-label="Theme builder controls"
          className={`${mobileView === 'generator' ? 'flex' : 'hidden'} lg:flex w-full lg:w-[380px] xl:w-[400px] shrink-0 bg-white lg:border-r border-slate-200 flex-col lg:max-h-[calc(100vh-110px)] lg:sticky lg:top-[65px]`}
        >
          {/* Mode Switcher: Wizard (No AI) | Upgrade ZIP (Local) | Adv. AI */}
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 shrink-0">
            <div
              role="tablist"
              aria-label="Theme creation mode"
              className="grid grid-cols-3 gap-1 p-1 bg-slate-200/75 rounded-lg"
            >
              <button
                type="button"
                role="tab"
                aria-selected={builderMode === 'wizard'}
                onClick={() => setBuilderMode('wizard')}
                className={`min-h-[36px] px-2 py-1.5 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  builderMode === 'wizard'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Compass
                  className={`w-3.5 h-3.5 shrink-0 ${
                    builderMode === 'wizard' ? 'text-blue-600' : 'text-slate-500'
                  }`}
                  aria-hidden="true"
                />
                <span>Wizard</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={builderMode === 'upgrade'}
                onClick={() => setBuilderMode('upgrade')}
                className={`min-h-[36px] px-2 py-1.5 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  builderMode === 'upgrade'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Archive
                  className={`w-3.5 h-3.5 shrink-0 ${
                    builderMode === 'upgrade' ? 'text-blue-600' : 'text-slate-500'
                  }`}
                  aria-hidden="true"
                />
                <span>Upgrade ZIP</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={builderMode === 'advanced-ai'}
                onClick={() => setBuilderMode('advanced-ai')}
                className={`min-h-[36px] px-2 py-1.5 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  builderMode === 'advanced-ai'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sparkles
                  className={`w-3.5 h-3.5 shrink-0 ${
                    builderMode === 'advanced-ai' ? 'text-blue-600' : 'text-slate-500'
                  }`}
                  aria-hidden="true"
                />
                <span>Adv. AI</span>
              </button>
            </div>
          </div>

          {builderMode === 'wizard' && combinedError && (
            <div
              role="alert"
              className="mx-4 mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 flex items-start justify-between gap-2 shrink-0"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{combinedError}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null);
                  clearAuthError();
                }}
                aria-label="Dismiss error"
                className="text-red-500 hover:text-red-700 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {builderMode === 'wizard' && (
            <ThemeWizardPanel
              blueprint={blueprint}
              siteType={wizardSiteType}
              currentStep={wizardStep}
              onSiteTypeChange={setWizardSiteType}
              onStepChange={setWizardStep}
              onUpdateBlueprint={handleUpdateBlueprint}
              onPreviewPageChange={setPreviewPage}
              onPreviewColorModeChange={setPreviewColorMode}
              brandLogo={brandLogo}
              onBrandLogoChange={handleBrandLogoChange}
              onLogoError={(msg) => setErrorMessage(msg)}
              onExportZip={handleExportZip}
              isExporting={isExporting}
              onSaveTheme={handleSaveThemeFromWizard}
              onOpenCssTokens={() => handleSelectDesktopTab('css')}
              onSwitchToAdvancedAi={() => setBuilderMode('advanced-ai')}
              totalFilesCount={generatedFiles.length + bundledBinaryCount}
              savedThemes={displayedSavedThemes}
              onSelectSavedTheme={handleSelectSavedTheme}
              onDeleteSavedTheme={handleDeleteSavedTheme}
              isSignedIn={isSignedIn}
              bundledPluginAssets={bundledPluginAssets}
              onAttachPluginZip={handleAttachPluginZip}
              onRemovePluginZip={handleRemovePluginZip}
              savedDefaultStack={effectiveDefaultStack}
              isCloudStackSynced={isCloudStackSynced}
              onSaveDefaultStack={handleSaveDefaultStack}
              onApplyDefaultStack={handleApplyDefaultStack}
              onClearDefaultStack={handleClearDefaultStack}
              onUpdateMegaMenu={handleUpdateMegaMenu}
              pinnedMegaMenuId={pinnedMegaMenuId}
              onPinMegaMenu={setPinnedMegaMenuId}
              onOpenSaveToDrive={() => setSaveToDriveOpen(true)}
              onOpenThemesLibrary={() => handleSelectDesktopTab('themes')}
            />
          )}

          {builderMode === 'upgrade' && (
            <ThemeUpgraderPanel
              analysis={uploadedThemeAnalysis}
              childAnalysis={childThemeAnalysis}
              options={upgradeOptions}
              plan={upgradePlan}
              isMergeWorkflow={isMergeWorkflow}
              isAnalyzing={isAnalyzingZip}
              isDownloading={isDownloadingUpgradedZip}
              errorMessage={upgradeError}
              onSelectWorkflowMode={handleSelectUpgradeWorkflowMode}
              onUploadFile={handleUploadThemeZip}
              onLoadSampleLegacyZip={handleLoadSampleLegacyZip}
              onLoadSampleParentChildPair={handleLoadSampleParentChildPair}
              onSwapParentAndChild={handleSwapParentAndChild}
              onClearAnalysis={handleClearUpgradeAnalysis}
              onUpdateOptions={handleUpdateUpgradeOptions}
              onDownloadUpgradedZip={handleDownloadUpgradedZip}
              onRequestAiTips={handleRequestAiAuditTips}
              isLoadingAiTips={isLoadingAiAuditTips}
            />
          )}

          {builderMode === 'advanced-ai' && (
            <GeneratorSidebar
              blueprint={blueprint}
              savedThemes={displayedSavedThemes}
              brief={brief}
              onBriefChange={setBrief}
              onGenerate={handleGenerate}
              onRefine={handleRefine}
              onUpdateBlueprint={handleUpdateBlueprint}
              onSelectSavedTheme={handleSelectSavedTheme}
              onDeleteSavedTheme={handleDeleteSavedTheme}
              isGenerating={isGenerating}
              isRefining={isRefining}
              errorMessage={combinedError}
              onClearError={() => {
                setErrorMessage(null);
                clearAuthError();
              }}
              onOpenOptionsGuide={() => handleSelectDesktopTab('guide')}
              generationMode={generationMode}
              onGenerationModeChange={setGenerationMode}
              referenceImage={referenceImage}
              onReferenceImageChange={(next) => {
                setErrorMessage(null);
                setReferenceImage(next);
              }}
              onReferenceImageError={(msg) => setErrorMessage(msg)}
              brandLogo={brandLogo}
              onBrandLogoChange={handleBrandLogoChange}
              isSignedIn={isSignedIn}
              cloudSyncStatus={cloudSyncStatus}
              localOnlyThemeCount={localOnlyThemeCount}
              onSaveToCloud={handleManualSaveToCloud}
              onImportLocalToCloud={handleImportLocalToCloud}
              bundledPluginAssets={bundledPluginAssets}
              onAttachPluginZip={handleAttachPluginZip}
              onRemovePluginZip={handleRemovePluginZip}
              savedDefaultStack={effectiveDefaultStack}
              isCloudStackSynced={isCloudStackSynced}
              onSaveDefaultStack={handleSaveDefaultStack}
              onApplyDefaultStack={handleApplyDefaultStack}
              onClearDefaultStack={handleClearDefaultStack}
              onUpdateMegaMenu={handleUpdateMegaMenu}
              pinnedMegaMenuId={pinnedMegaMenuId}
              onPinMegaMenu={setPinnedMegaMenuId}
              onOpenFullMegaMenu={() => handleSelectDesktopTab('css')}
              onOpenSaveToDrive={() => setSaveToDriveOpen(true)}
              onOpenThemesLibrary={() => handleSelectDesktopTab('themes')}
            />
          )}
        </aside>

        {/* Right Interactive Stage */}
        <section
          aria-label="Theme workspace output"
          className={`${mobileView === 'generator' ? 'hidden' : 'flex'} lg:flex flex-1 flex-col min-w-0 min-h-[680px]`}
        >
          {/* Workspace Sub-Toolbar (Tabs + Quiet Google Account Cloud Sync Control) */}
          <div className="px-4 sm:px-6 py-2.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            {builderMode === 'upgrade' ? (
              <div className="flex items-center gap-2 text-xs">
                <Archive className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                <span className="font-semibold text-slate-900">
                  Theme ZIP Upgrader &amp; Audit Workbench
                </span>
                <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                  ·
                </span>
                <span className="text-slate-500 hidden sm:inline">
                  100% Local Processing · Non-Destructive
                </span>
              </div>
            ) : (
              <div
                role="tablist"
                aria-label="Output inspector tabs"
                className="inline-flex items-center p-1 bg-slate-100 rounded-lg max-w-full overflow-x-auto"
              >
                {(
                  [
                    { id: 'preview', label: 'Live Preview' },
                    { id: 'css', label: 'CSS & Tokens' },
                    {
                      id: 'files',
                      label: `Theme Files (${generatedFiles.length + bundledBinaryCount})`,
                    },
                    { id: 'themes', label: `My Themes (${displayedSavedThemes.length})` },
                    { id: 'plugins', label: 'Plugin Compatibility' },
                    { id: 'guide', label: 'Options Guide' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    onClick={() => handleSelectDesktopTab(tab.id)}
                    className={`min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTab === tab.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            {/* Quiet Account & Cloud Sync Control (keeps Top Bar strictly 3-zone) */}
            <div className="flex items-center gap-2.5 text-xs text-slate-600 shrink-0">
              {isSignedIn && user ? (
                <>
                  <span className="hidden sm:inline-flex items-center gap-1.5 text-slate-700 font-medium">
                    <Cloud className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                    <span className="max-w-[140px] truncate">
                      {user.displayName || user.email}
                    </span>
                  </span>
                  <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => void signOutUser()}
                    className="min-h-[34px] px-2.5 py-1 inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Sign out</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  disabled={isSigningIn}
                  className="min-h-[34px] px-3 py-1 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-xs font-medium text-slate-800 cursor-pointer whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                  <span>{isSigningIn ? 'Signing in...' : 'Sign in to Sync'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Active Output Panel */}
          {builderMode === 'upgrade' ? (
            <ThemeUpgradeWorkbench
              analysis={uploadedThemeAnalysis}
              childAnalysis={childThemeAnalysis}
              isMergeWorkflow={isMergeWorkflow}
              plan={upgradePlan}
              aiTips={aiAuditTips}
              aiTipsError={aiAuditTipsError}
              isLoadingAiTips={isLoadingAiAuditTips}
              onRequestAiTips={handleRequestAiAuditTips}
              onLoadSampleLegacyZip={handleLoadSampleLegacyZip}
              onLoadSampleParentChildPair={handleLoadSampleParentChildPair}
            />
          ) : (
            <>
              {activeTab === 'preview' && (
                <LivePreviewStage
                  blueprint={blueprint}
                  viewport={viewport}
                  onViewportChange={setViewport}
                  previewPage={previewPage}
                  onPreviewPageChange={setPreviewPage}
                  colorMode={previewColorMode}
                  onColorModeChange={setPreviewColorMode}
                  showPluginRegions={showPluginRegions}
                  onTogglePluginRegions={() => setShowPluginRegions((prev) => !prev)}
                  directEditMode={directEditMode}
                  onToggleDirectEditMode={() => setDirectEditMode((prev) => !prev)}
                  onInlineFieldEdit={handleInlineFieldEdit}
                  streamProgress={streamProgress}
                  onCancelStream={handleCancelStream}
                  isGenerating={isGenerating || isRefining}
                  heroImageDataUrl={bundledHeroAsset?.dataUrl ?? null}
                  logoAsset={bundledLogoAsset}
                  pinnedMegaMenuId={pinnedMegaMenuId}
                />
              )}

          {activeTab === 'css' && (
            <CssTokensPanel
              blueprint={blueprint}
              onUpdateBlueprint={handleUpdateBlueprint}
              onUpdateMegaMenu={handleUpdateMegaMenu}
              pinnedMegaMenuId={pinnedMegaMenuId}
              onPinMegaMenu={setPinnedMegaMenuId}
              splitPreviewOpen={cssSplitPreviewOpen}
              onToggleSplitPreview={() => setCssSplitPreviewOpen((prev) => !prev)}
              onPaletteModeChange={setPreviewColorMode}
              previewNode={
                <LivePreviewStage
                  compact
                  blueprint={blueprint}
                  viewport={viewport}
                  onViewportChange={setViewport}
                  previewPage={previewPage}
                  onPreviewPageChange={setPreviewPage}
                  colorMode={previewColorMode}
                  onColorModeChange={setPreviewColorMode}
                  showPluginRegions={showPluginRegions}
                  onTogglePluginRegions={() => setShowPluginRegions((prev) => !prev)}
                  directEditMode={directEditMode}
                  onToggleDirectEditMode={() => setDirectEditMode((prev) => !prev)}
                  onInlineFieldEdit={handleInlineFieldEdit}
                  streamProgress={streamProgress}
                  onCancelStream={handleCancelStream}
                  isGenerating={isGenerating || isRefining}
                  heroImageDataUrl={bundledHeroAsset?.dataUrl ?? null}
                  logoAsset={bundledLogoAsset}
                  pinnedMegaMenuId={pinnedMegaMenuId}
                />
              }
            />
          )}

          {activeTab === 'files' && (
            <ThemeFilesPanel
              slug={blueprint.slug}
              files={generatedFiles}
              requestedPath={requestedFilePath}
              bundledHeroAsset={bundledHeroAsset}
              bundledLogoAsset={bundledLogoAsset}
              bundledPluginAssets={
                blueprint.plugins.installer?.enabled !== false
                  ? (blueprint.plugins.installer?.plugins ?? [])
                      .filter((p) => p.enabled && p.sourceType === 'bundled')
                      .map((p) => bundledPluginAssets[p.id])
                      .filter((a): a is NonNullable<typeof a> => Boolean(a))
                  : []
              }
            />
          )}

          {activeTab === 'themes' && (
            <ThemesLibraryPanel
              themes={displayedSavedThemes}
              activeThemeId={blueprint.id}
              isSignedIn={isSignedIn}
              cloudSyncStatus={cloudSyncStatus}
              localOnlyThemeIds={localOnlyThemeIds}
              isExporting={isExporting}
              onSelectTheme={handleSelectSavedTheme}
              onCreateNewTheme={handleCreateNewTheme}
              onDuplicateTheme={handleDuplicateTheme}
              onDeleteTheme={handleDeleteSavedTheme}
              onUpdateThemeRecord={handleUpdateThemeRecord}
              onOpenSaveToDriveForTheme={handleOpenSaveToDriveForTheme}
              onExportThemeZip={(t) => void handleExportThemeZip(t)}
              onImportLocalToCloud={() => void handleImportLocalToCloud()}
            />
          )}

          {activeTab === 'plugins' && (
            <PluginCompatPanel
              blueprint={blueprint}
              bundledPluginAssets={bundledPluginAssets}
              onInspectFile={(filePath) => {
                setRequestedFilePath(filePath);
                setActiveTab('files');
                setMobileView('files');
              }}
            />
          )}

              {activeTab === 'guide' && (
                <OptionsGuidePanel
                  blueprint={blueprint}
                  generationMode={generationMode}
                  referenceImage={referenceImage}
                  onJumpToTab={handleSelectDesktopTab}
                  onInspectFile={(filePath) => {
                    setRequestedFilePath(filePath);
                    setActiveTab('files');
                    setMobileView('files');
                  }}
                />
              )}
            </>
          )}
        </section>
      </main>

      {/* Quiet Portal Footer with Version & Documentation */}
      <footer className="bg-white border-t border-slate-200 px-4 lg:px-6 py-3">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-slate-700">PressForge Studio</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Version {APP_VERSION}</span>
            <span aria-hidden="true">·</span>
            <span>WooCommerce, LearnDash 3.0, Dark Mode &amp; Cloud Sync Ready</span>
          </div>

          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-blue-600 cursor-pointer min-h-[32px]"
          >
            <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Help &amp; Documentation</span>
          </button>
        </div>
      </footer>

      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
      <SaveToDriveModal
        open={saveToDriveOpen}
        onClose={() => setSaveToDriveOpen(false)}
        blueprint={blueprint}
        bundledHeroAsset={bundledHeroAsset}
        bundledLogoAsset={bundledLogoAsset}
        bundledPluginAssets={bundledPluginAssets}
        onApplyPublishedBlueprint={(updated) => {
          setBlueprint(updated);
          upsertLocalTheme(updated);
          dirtyForCloudRef.current = true;
          if (isSignedIn) {
            void saveThemeToCloud(updated).catch(() => {});
          }
          setExportNotice(
            `Saved ${updated.slug}-v${updated.version}.zip to Google Drive & updated Theme Auto-Updates`,
          );
          window.setTimeout(() => setExportNotice(null), 5000);
        }}
      />
    </div>
  );
}
