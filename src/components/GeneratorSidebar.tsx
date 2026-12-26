import { useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Cloud,
  CloudUpload,
  ImagePlus,
  Loader2,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AllowedReferenceImageMime,
  BrandLogoState,
  BundledPluginZipAsset,
  DarkModeStrategy,
  GenerationMode,
  HeaderBehavior,
  HeaderLayout,
  ImageInfluenceMode,
  LayoutStyle,
  LogoDisplayMode,
  ReferenceImageState,
  StudioDefaultStack,
  WordPressThemeBlueprint,
} from '../types/theme';
import { STARTER_BRIEF_PRESETS } from '../utils/themePresets';
import { TypographyPairingPicker } from './TypographyPairingPicker';
import { ChromeWidgetBuilder } from './ChromeWidgetBuilder';
import { MegaMenuBuilder } from './MegaMenuBuilder';
import type { MegaMenuConfig } from '../types/theme';
import { HeaderHeightScrollControls } from './HeaderHeightScrollControls';
import { KadenceArchitectureControls } from './KadenceArchitectureControls';
import { PluginInstallerControls } from './PluginInstallerControls';
import { ThemeUpdaterControls } from './ThemeUpdaterControls';
import { DefaultStackBar } from './DefaultStackBar';
import { updateChromeWithWidgetSync } from '../utils/chromeWidgets';
import {
  deriveBrandMonogram,
  resolveBrandLogoConfig,
  resolveRecentPostsConfig,
  sanitizeCssClassPrefix,
  sanitizeShortcodeTag,
  sanitizeSlug,
} from '../utils/sanitizers';
import {
  isAllowedReferenceImageMime,
  MAX_BRAND_LOGO_BYTES,
  MAX_REFERENCE_IMAGE_BYTES,
} from '../utils/imageValidation';

const AI_IMAGE_MAX_EDGE_PX = 768;
const AI_IMAGE_JPEG_QUALITY = 0.78;

function estimateBase64Bytes(base64: string): number {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

function createDownscaledAiCopy(
  img: HTMLImageElement,
  originalBase64: string,
  originalMime: AllowedReferenceImageMime,
  originalSizeBytes: number,
): {
  aiBase64Data: string;
  aiMimeType: AllowedReferenceImageMime;
  aiSizeBytes: number;
} {
  try {
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (srcW <= 0 || srcH <= 0) {
      return {
        aiBase64Data: originalBase64,
        aiMimeType: originalMime,
        aiSizeBytes: originalSizeBytes,
      };
    }

    const scale = Math.min(1, AI_IMAGE_MAX_EDGE_PX / Math.max(srcW, srcH));
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        aiBase64Data: originalBase64,
        aiMimeType: originalMime,
        aiSizeBytes: originalSizeBytes,
      };
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const encodedDataUrl = canvas.toDataURL('image/jpeg', AI_IMAGE_JPEG_QUALITY);
    const commaIdx = encodedDataUrl.indexOf(',');
    if (commaIdx === -1) {
      return {
        aiBase64Data: originalBase64,
        aiMimeType: originalMime,
        aiSizeBytes: originalSizeBytes,
      };
    }

    const aiBase64Data = encodedDataUrl.slice(commaIdx + 1);
    const aiSizeBytes = estimateBase64Bytes(aiBase64Data);
    if (aiSizeBytes > 0 && (scale < 1 || aiSizeBytes < originalSizeBytes)) {
      return {
        aiBase64Data,
        aiMimeType: 'image/jpeg',
        aiSizeBytes,
      };
    }
  } catch {
    // Fall back safely to the original image bytes if canvas export is unavailable
  }

  return {
    aiBase64Data: originalBase64,
    aiMimeType: originalMime,
    aiSizeBytes: originalSizeBytes,
  };
}

interface GeneratorSidebarProps {
  blueprint: WordPressThemeBlueprint;
  savedThemes: WordPressThemeBlueprint[];
  brief: string;
  onBriefChange: (value: string) => void;
  onGenerate: (briefText: string) => Promise<void>;
  onRefine: (instruction: string) => Promise<void>;
  onUpdateBlueprint: (updater: (prev: WordPressThemeBlueprint) => WordPressThemeBlueprint) => void;
  onSelectSavedTheme: (theme: WordPressThemeBlueprint) => void;
  onDeleteSavedTheme: (id: string) => void;
  isGenerating: boolean;
  isRefining: boolean;
  errorMessage: string | null;
  onClearError: () => void;
  onOpenOptionsGuide: () => void;
  generationMode: GenerationMode;
  onGenerationModeChange: (mode: GenerationMode) => void;
  referenceImage: ReferenceImageState | null;
  onReferenceImageChange: (next: ReferenceImageState | null) => void;
  onReferenceImageError: (message: string) => void;
  brandLogo: BrandLogoState | null;
  onBrandLogoChange: (next: BrandLogoState | null) => void;
  isSignedIn: boolean;
  cloudSyncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  localOnlyThemeCount: number;
  onSaveToCloud: () => Promise<void>;
  onImportLocalToCloud: () => Promise<void>;
  bundledPluginAssets: Record<string, BundledPluginZipAsset>;
  onAttachPluginZip: (pluginId: string, asset: BundledPluginZipAsset) => void;
  onRemovePluginZip: (pluginId: string) => void;
  savedDefaultStack: StudioDefaultStack | null;
  isCloudStackSynced: boolean;
  onSaveDefaultStack: () => Promise<void> | void;
  onApplyDefaultStack: () => void;
  onClearDefaultStack: () => Promise<void> | void;
  onUpdateMegaMenu?: (next: MegaMenuConfig) => void;
  pinnedMegaMenuId?: string | null;
  onPinMegaMenu?: (itemId: string | null) => void;
  onOpenFullMegaMenu?: () => void;
  onOpenSaveToDrive?: () => void;
  onOpenThemesLibrary?: () => void;
}

const LAYOUT_OPTIONS: Array<{ value: LayoutStyle; label: string }> = [
  { value: 'asymmetric-split', label: 'Asymmetric Split' },
  { value: 'editorial-grid', label: 'Editorial Grid' },
  { value: 'minimal-studio', label: 'Minimal Studio' },
  { value: 'magazine-hub', label: 'Magazine Hub' },
];

export function GeneratorSidebar({
  blueprint,
  savedThemes,
  brief,
  onBriefChange,
  onGenerate,
  onRefine,
  onUpdateBlueprint,
  onSelectSavedTheme,
  onDeleteSavedTheme,
  isGenerating,
  isRefining,
  errorMessage,
  onClearError,
  onOpenOptionsGuide,
  generationMode,
  onGenerationModeChange,
  referenceImage,
  onReferenceImageChange,
  onReferenceImageError,
  brandLogo,
  onBrandLogoChange,
  isSignedIn,
  cloudSyncStatus,
  localOnlyThemeCount,
  onSaveToCloud,
  onImportLocalToCloud,
  bundledPluginAssets,
  onAttachPluginZip,
  onRemovePluginZip,
  savedDefaultStack,
  isCloudStackSynced,
  onSaveDefaultStack,
  onApplyDefaultStack,
  onClearDefaultStack,
  onUpdateMegaMenu,
  pinnedMegaMenuId = null,
  onPinMegaMenu,
  onOpenFullMegaMenu,
  onOpenSaveToDrive,
  onOpenThemesLibrary,
}: GeneratorSidebarProps) {
  const [refineText, setRefineText] = useState('');
  const [expandedPlugin, setExpandedPlugin] = useState<'ss' | 'rp' | 'ff' | null>('ss');
  const recentPostsCfg = resolveRecentPostsConfig(blueprint.recentPostsConfig);
  const logoCfg = resolveBrandLogoConfig(blueprint.chrome);
  const brandMonogram = deriveBrandMonogram(blueprint.themeName);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const processBrandLogoFile = (file: File) => {
    if (errorMessage) onClearError();
    if (!isAllowedReferenceImageMime(file.type)) {
      onReferenceImageError('Unsupported logo format. Please upload a PNG, JPG, or WebP logo.');
      return;
    }
    if (file.size === 0 || file.size > MAX_BRAND_LOGO_BYTES) {
      onReferenceImageError('Brand logo must be under 2 MB. Please select a smaller image.');
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      onReferenceImageError('Could not read the selected logo file.');
    };
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = dataUrl.indexOf(',');
      if (!dataUrl || commaIdx === -1) {
        onReferenceImageError('Could not encode the selected logo.');
        return;
      }
      const base64Data = dataUrl.slice(commaIdx + 1);
      const mimeType = file.type;
      if (!isAllowedReferenceImageMime(mimeType)) return;

      const img = new Image();
      img.onload = () => {
        onBrandLogoChange({
          dataUrl,
          base64Data,
          mimeType,
          fileName: file.name || 'brand-logo',
          sizeBytes: file.size,
          width: img.naturalWidth || 0,
          height: img.naturalHeight || 0,
          maxHeightPx: brandLogo?.maxHeightPx ?? 36,
        });
      };
      img.onerror = () => {
        onReferenceImageError('The selected logo file is not a valid readable image.');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleLogoInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processBrandLogoFile(file);
    }
    e.target.value = '';
  };

  const processImageFile = (file: File) => {
    if (errorMessage) onClearError();
    if (!isAllowedReferenceImageMime(file.type)) {
      onReferenceImageError('Unsupported image format. Please upload a PNG, JPG, or WebP image.');
      return;
    }
    if (file.size === 0 || file.size > MAX_REFERENCE_IMAGE_BYTES) {
      onReferenceImageError('Reference image must be under 4 MB. Please select a smaller file.');
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      onReferenceImageError('Could not read the selected image file. Please try another image.');
    };
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = dataUrl.indexOf(',');
      if (!dataUrl || commaIdx === -1) {
        onReferenceImageError('Could not encode the selected image. Please try another file.');
        return;
      }
      const base64Data = dataUrl.slice(commaIdx + 1);
      const mimeType = file.type;
      if (!isAllowedReferenceImageMime(mimeType)) {
        onReferenceImageError('Unsupported image format. Please upload a PNG, JPG, or WebP image.');
        return;
      }

      const img = new Image();
      img.onload = () => {
        const aiCopy = createDownscaledAiCopy(img, base64Data, mimeType, file.size);
        onReferenceImageChange({
          dataUrl,
          base64Data,
          mimeType,
          aiBase64Data: aiCopy.aiBase64Data,
          aiMimeType: aiCopy.aiMimeType,
          aiSizeBytes: aiCopy.aiSizeBytes,
          fileName: file.name || 'reference-image',
          sizeBytes: file.size,
          width: img.naturalWidth || 0,
          height: img.naturalHeight || 0,
          influenceMode: referenceImage?.influenceMode ?? 'full-direction',
          bundleAsHero: referenceImage?.bundleAsHero ?? false,
        });
      };
      img.onerror = () => {
        onReferenceImageError('The selected file is not a valid readable image.');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processImageFile(file);
    }
    // Reset input so selecting the same file again still fires onChange
    e.target.value = '';
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!isDraggingImage) setIsDraggingImage(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingImage(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingImage(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processImageFile(file);
    }
  };

  const handleGenerateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onGenerate(brief);
  };

  const handleRefineSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!refineText.trim()) return;
    await onRefine(refineText);
    setRefineText('');
  };

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-5 sm:p-6 space-y-7">
        {/* AI Theme Brief */}
        <section aria-labelledby="ai-brief-heading">
          <div className="flex items-baseline justify-between gap-2 mb-2">
            <h2 id="ai-brief-heading" className="font-display text-base font-semibold text-slate-900">
              AI Theme Brief
            </h2>
            <button
              type="button"
              onClick={onOpenOptionsGuide}
              className="text-xs font-medium text-blue-600 hover:text-blue-800 underline underline-offset-2 cursor-pointer"
            >
              Explain options
            </button>
          </div>

          <form onSubmit={handleGenerateSubmit} className="space-y-3">
            <div>
              <label htmlFor="theme-brief" className="sr-only">
                Describe your WordPress theme
              </label>
              <textarea
                id="theme-brief"
                rows={4}
                value={brief}
                onChange={(e) => {
                  if (errorMessage) onClearError();
                  onBriefChange(e.target.value);
                }}
                placeholder="Describe your brand, color palette, typography mood, layout structure, and target audience..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-y"
              />
            </div>

            {/* Starter Brief Buttons */}
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Starter theme briefs">
              {STARTER_BRIEF_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onBriefChange(preset.brief);
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      layoutStyle: preset.layoutStyle,
                    }));
                  }}
                  className="min-h-[38px] px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors truncate cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Optional Reference Image Uploader */}
            <div className="space-y-2">
              <input
                ref={fileInputRef}
                id="reference-image-input"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileInputChange}
                className="sr-only"
              />

              {!referenceImage ? (
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`rounded-lg border border-dashed px-3.5 py-3 transition-colors ${
                    isDraggingImage
                      ? 'border-blue-500 bg-blue-50/60'
                      : 'border-slate-300 bg-slate-50/70 hover:border-slate-400'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full flex items-center gap-3 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 rounded"
                  >
                    <div className="w-9 h-9 rounded-md bg-white border border-slate-200 flex items-center justify-center shrink-0 text-slate-600">
                      <ImagePlus className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-800">
                        Upload reference image (optional)
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        PNG, JPG, or WebP up to 4 MB · Drag &amp; drop or browse
                      </div>
                    </div>
                  </button>
                </div>
              ) : (
                <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-2.5">
                  <div className="flex items-center gap-3">
                    <img
                      src={referenceImage.dataUrl}
                      alt={`Uploaded reference ${referenceImage.fileName}`}
                      className="w-14 h-11 rounded border border-slate-200 object-cover shrink-0 bg-white"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {referenceImage.fileName}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 tabular-nums flex flex-wrap items-center gap-x-1.5">
                        {referenceImage.width > 0 && referenceImage.height > 0 && (
                          <span className="whitespace-nowrap">
                            {referenceImage.width}×{referenceImage.height}
                          </span>
                        )}
                        <span className="whitespace-nowrap">
                          {Math.max(1, Math.round(referenceImage.sizeBytes / 1024))}&nbsp;KB
                        </span>
                        {referenceImage.aiSizeBytes > 0 &&
                          referenceImage.aiSizeBytes < referenceImage.sizeBytes && (
                            <span className="whitespace-nowrap text-slate-600">
                              · AI copy {Math.max(1, Math.round(referenceImage.aiSizeBytes / 1024))}
                              &nbsp;KB
                            </span>
                          )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onReferenceImageChange(null)}
                      aria-label="Remove reference image"
                      className="p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-white border border-transparent hover:border-slate-200 cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div>
                    <label
                      htmlFor="image-influence-mode"
                      className="block text-[11px] font-medium text-slate-600 mb-1"
                    >
                      Image Influence Mode
                    </label>
                    <select
                      id="image-influence-mode"
                      value={referenceImage.influenceMode}
                      onChange={(e) =>
                        onReferenceImageChange({
                          ...referenceImage,
                          influenceMode: e.target.value as ImageInfluenceMode,
                        })
                      }
                      className="w-full min-h-[36px] rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    >
                      <option value="full-direction">
                        Full Visual Direction (Colors, type, layout &amp; style)
                      </option>
                      <option value="palette-mood">
                        Palette &amp; Mood Only (Colors &amp; surface tone)
                      </option>
                      <option value="layout-match">
                        Screenshot Layout Match (Structure &amp; styling)
                      </option>
                    </select>
                  </div>

                  <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer pt-0.5">
                    <input
                      type="checkbox"
                      checked={referenceImage.bundleAsHero}
                      onChange={(e) =>
                        onReferenceImageChange({
                          ...referenceImage,
                          bundleAsHero: e.target.checked,
                        })
                      }
                      className="mt-0.5 w-3.5 h-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                    <span>Bundle uploaded image as theme hero visual in preview &amp; ZIP</span>
                  </label>

                  <p className="text-[11px] text-slate-500">
                    Keep your text brief filled in above so AI pairs your brand goals with this image.
                  </p>
                </div>
              )}
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* AI Speed Mode Selector */}
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] font-medium text-slate-600">AI Speed Mode</span>
                <span className="text-[11px] text-slate-500">
                  {generationMode === 'fast'
                    ? 'Lowest latency & tokens'
                    : 'Deeper visual reasoning'}
                </span>
              </div>
              <div
                role="group"
                aria-label="AI generation speed mode"
                className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 border border-slate-200/80"
              >
                <button
                  type="button"
                  aria-pressed={generationMode === 'fast'}
                  onClick={() => onGenerationModeChange('fast')}
                  className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 ${
                    generationMode === 'fast'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Fast
                </button>
                <button
                  type="button"
                  aria-pressed={generationMode === 'quality'}
                  onClick={() => onGenerationModeChange('quality')}
                  className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 ${
                    generationMode === 'quality'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  High Quality
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isGenerating || isRefining}
              className="w-full min-h-[44px] px-4 py-2.5 inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-2"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Wand2 className="w-4 h-4" aria-hidden="true" />
              )}
              <span>
                {isGenerating
                  ? referenceImage
                    ? 'Analyzing Image & Generating...'
                    : 'Generating Layout & CSS...'
                  : 'Generate Theme with AI'}
              </span>
            </button>
          </form>

          {/* Iterative Refinement */}
          <form onSubmit={handleRefineSubmit} className="mt-3 pt-3 border-t border-slate-100 flex gap-2">
            <label htmlFor="refine-input" className="sr-only">
              Refine current theme
            </label>
            <input
              id="refine-input"
              type="text"
              value={refineText}
              onChange={(e) => setRefineText(e.target.value)}
              placeholder="Refine: e.g. darker navy header, tighter spacing"
              className="flex-1 min-w-0 min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            <button
              type="submit"
              disabled={isRefining || isGenerating || refineText.trim().length < 5}
              className="min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isRefining ? 'Refining...' : 'Refine'}
            </button>
          </form>
        </section>

        {/* Theme Identity & Layout */}
        <section aria-labelledby="identity-heading" className="pt-6 border-t border-slate-200 space-y-3.5">
          <h2 id="identity-heading" className="font-display text-base font-semibold text-slate-900">
            Theme Identity &amp; Layout
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
            <div>
              <label htmlFor="wp-theme-name" className="block text-xs font-medium text-slate-700 mb-1">
                Theme Name
              </label>
              <input
                id="wp-theme-name"
                type="text"
                value={blueprint.themeName}
                onChange={(e) => {
                  const nextName = e.target.value;
                  onUpdateBlueprint((prev) => ({
                    ...prev,
                    themeName: nextName,
                    slug: sanitizeSlug(nextName, prev.slug),
                  }));
                }}
                className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="wp-theme-author" className="block text-xs font-medium text-slate-700 mb-1">
                  Author
                </label>
                <input
                  id="wp-theme-author"
                  type="text"
                  value={blueprint.author}
                  onChange={(e) =>
                    onUpdateBlueprint((prev) => ({ ...prev, author: e.target.value }))
                  }
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div>
                <label htmlFor="wp-theme-version" className="block text-xs font-medium text-slate-700 mb-1">
                  Theme Version
                </label>
                <input
                  id="wp-theme-version"
                  type="text"
                  value={blueprint.version}
                  onChange={(e) =>
                    onUpdateBlueprint((prev) => ({ ...prev, version: e.target.value }))
                  }
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="wp-layout-style" className="block text-xs font-medium text-slate-700 mb-1">
                Layout Architecture
              </label>
              <select
                id="wp-layout-style"
                value={blueprint.layoutStyle}
                onChange={(e) =>
                  onUpdateBlueprint((prev) => ({
                    ...prev,
                    layoutStyle: e.target.value as LayoutStyle,
                  }))
                }
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              >
                {LAYOUT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-2 border-t border-slate-200">
              <TypographyPairingPicker
                variant="compact"
                displayFont={blueprint.typography.displayFont}
                bodyFont={blueprint.typography.bodyFont}
                headingWeight={blueprint.typography.headingWeight}
                colors={
                  blueprint.darkMode.strategy === 'default-dark'
                    ? blueprint.darkMode.colors
                    : blueprint.colors
                }
                themeHeadline={blueprint.hero.headline}
                themeSubheadline={blueprint.hero.subheadline}
                onChangePairing={({ displayFont, bodyFont }) =>
                  onUpdateBlueprint((prev) => ({
                    ...prev,
                    typography: {
                      ...prev.typography,
                      displayFont,
                      bodyFont,
                    },
                  }))
                }
                onChangeHeadingWeight={(headingWeight) =>
                  onUpdateBlueprint((prev) => ({
                    ...prev,
                    typography: {
                      ...prev.typography,
                      headingWeight,
                    },
                  }))
                }
              />
            </div>

            {/* Brand Logo, Monogram Placeholder & Text Fallback */}
            <div className="pt-2 space-y-2.5 border-t border-slate-100">
              <div className="flex items-center justify-between gap-2">
                <span className="block text-xs font-medium text-slate-700">
                  Header Logo &amp; Branding
                </span>
                {brandLogo && (
                  <button
                    type="button"
                    onClick={() => onBrandLogoChange(null)}
                    className="text-[11px] text-slate-500 hover:text-red-600 cursor-pointer"
                  >
                    Remove Logo
                  </button>
                )}
              </div>

              <div
                role="radiogroup"
                aria-label="Header logo display mode"
                className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100"
              >
                {(
                  [
                    { value: 'logo-or-placeholder', label: 'Logo / Monogram' },
                    { value: 'text-only', label: 'Text Only' },
                  ] as Array<{ value: LogoDisplayMode; label: string }>
                ).map((opt) => {
                  const active = logoCfg.logoDisplayMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() =>
                        onUpdateBlueprint((prev) => ({
                          ...prev,
                          chrome: {
                            ...prev.chrome,
                            logoDisplayMode: opt.value,
                          },
                        }))
                      }
                      className={`min-h-[32px] px-2 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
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

              <input
                ref={logoInputRef}
                id="brand-logo-input"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLogoInputChange}
                className="sr-only"
              />

              {logoCfg.logoDisplayMode === 'text-only' ? (
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-[11px] text-slate-600 space-y-0.5">
                  <div className="font-semibold text-slate-900 truncate">
                    {blueprint.themeName || 'Site Title'}
                  </div>
                  <p>
                    Text-only header active
                    {logoCfg.showSiteTagline ? ' with site tagline' : ''}. Switch to Logo / Monogram
                    to use an image or monogram badge.
                  </p>
                </div>
              ) : !brandLogo ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2.5 p-2 rounded-lg border border-slate-200 bg-slate-50/70">
                    <span
                      aria-hidden="true"
                      className="w-7 h-7 rounded-md text-white font-display font-bold text-[11px] inline-flex items-center justify-center shrink-0"
                      style={{ backgroundColor: blueprint.colors.primary }}
                    >
                      {brandMonogram}
                    </span>
                    <span className="text-[11px] text-slate-600 leading-snug">
                      Monogram placeholder active until a logo is uploaded.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 hover:border-slate-400 flex items-center justify-between gap-2 text-xs text-slate-700 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 font-medium">
                      <Upload className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                      <span>Upload Brand Logo</span>
                    </span>
                    <span className="text-[11px] text-slate-500">PNG/JPG/WebP ≤ 2 MB</span>
                  </button>
                </div>
              ) : (
                <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-9 px-2 rounded border border-slate-200 bg-white flex items-center justify-center shrink-0">
                        <img
                          src={brandLogo.dataUrl}
                          alt="Uploaded brand logo"
                          className="max-h-7 w-auto object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {brandLogo.fileName}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {Math.max(1, Math.round(brandLogo.sizeBytes / 1024))} KB · Local &amp; ZIP
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onBrandLogoChange(null)}
                      aria-label="Remove brand logo"
                      className="p-1.5 rounded text-slate-500 hover:text-red-600 hover:bg-white cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-600 mb-1">
                      <label htmlFor="brand-logo-height">Logo Max Height</label>
                      <span className="font-mono tabular-nums">{brandLogo.maxHeightPx}px</span>
                    </div>
                    <input
                      id="brand-logo-height"
                      type="range"
                      min={24}
                      max={64}
                      step={2}
                      value={brandLogo.maxHeightPx}
                      onChange={(e) =>
                        onBrandLogoChange({
                          ...brandLogo,
                          maxHeightPx: Number(e.target.value),
                        })
                      }
                      className="w-full accent-blue-600"
                    />
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={logoCfg.showSiteTagline}
                  onChange={(e) =>
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      chrome: {
                        ...prev.chrome,
                        showSiteTagline: e.target.checked,
                      },
                    }))
                  }
                  className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
                />
                <span>Show site tagline under site title</span>
              </label>
            </div>
          </div>
        </section>

        {/* Header, Footer & Dark Mode */}
        <section
          aria-labelledby="chrome-darkmode-heading"
          className="pt-6 border-t border-slate-200 space-y-3.5"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2
              id="chrome-darkmode-heading"
              className="font-display text-base font-semibold text-slate-900"
            >
              Header, Footer &amp; Dark Mode
            </h2>
            <span className="text-xs text-slate-500">Live &amp; Export</span>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="wp-header-layout"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Header Layout
                </label>
                <select
                  id="wp-header-layout"
                  value={blueprint.chrome.headerLayout}
                  onChange={(e) =>
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      chrome: {
                        ...prev.chrome,
                        headerLayout: e.target.value as HeaderLayout,
                      },
                    }))
                  }
                  className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                >
                  <option value="left">Left Brand</option>
                  <option value="center">Centered Stack</option>
                  <option value="split">Split Nav + Center</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="wp-header-behavior"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Header Behavior
                </label>
                <select
                  id="wp-header-behavior"
                  value={blueprint.chrome.headerBehavior}
                  onChange={(e) =>
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      chrome: {
                        ...prev.chrome,
                        headerBehavior: e.target.value as HeaderBehavior,
                      },
                    }))
                  }
                  className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                >
                  <option value="sticky">Sticky Blur</option>
                  <option value="standard">Standard Top</option>
                  <option value="transparent">Transparent</option>
                </select>
              </div>
            </div>

            <HeaderHeightScrollControls
              chrome={blueprint.chrome}
              idPrefix="sidebar"
              onChangeChrome={(updater) =>
                onUpdateBlueprint((prev) => ({
                  ...prev,
                  chrome: updater(prev.chrome),
                }))
              }
            />

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="wp-footer-columns"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Footer Columns
                </label>
                <select
                  id="wp-footer-columns"
                  value={blueprint.chrome.footerColumns}
                  onChange={(e) =>
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      chrome: updateChromeWithWidgetSync(
                        prev.chrome,
                        { footerColumns: Number(e.target.value) as 2 | 3 | 4 },
                        prev.navItems,
                      ),
                    }))
                  }
                  className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                >
                  <option value={2}>2 Columns</option>
                  <option value={3}>3 Columns</option>
                  <option value={4}>4 Columns</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="wp-dark-strategy"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Dark Mode Toggle
                </label>
                <select
                  id="wp-dark-strategy"
                  value={blueprint.darkMode.strategy}
                  onChange={(e) =>
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      darkMode: {
                        ...prev.darkMode,
                        strategy: e.target.value as DarkModeStrategy,
                      },
                    }))
                  }
                  className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                >
                  <option value="auto">Auto + Header Toggle</option>
                  <option value="default-dark">Default Dark + Toggle</option>
                  <option value="off">Off (Light Only)</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/50 p-3 text-xs text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={blueprint.chrome.showAnnouncementBar}
                  onChange={(e) =>
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      chrome: { ...prev.chrome, showAnnouncementBar: e.target.checked },
                    }))
                  }
                  className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
                />
                <span>Show top announcement bar</span>
              </label>

              {blueprint.chrome.showAnnouncementBar && (
                <div>
                  <label htmlFor="wp-announcement-text" className="sr-only">
                    Announcement bar text
                  </label>
                  <input
                    id="wp-announcement-text"
                    type="text"
                    maxLength={140}
                    value={blueprint.chrome.announcementText}
                    onChange={(e) =>
                      onUpdateBlueprint((prev) => ({
                        ...prev,
                        chrome: { ...prev.chrome, announcementText: e.target.value },
                      }))
                    }
                    placeholder="Announcement banner message..."
                    className="w-full min-h-[34px] rounded border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={blueprint.chrome.showHeaderSearch}
                    onChange={(e) =>
                      onUpdateBlueprint((prev) => ({
                        ...prev,
                        chrome: updateChromeWithWidgetSync(
                          prev.chrome,
                          { showHeaderSearch: e.target.checked },
                          prev.navItems,
                        ),
                      }))
                    }
                    className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
                  />
                  <span>Header Search</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={blueprint.chrome.showHeaderCart}
                    onChange={(e) =>
                      onUpdateBlueprint((prev) => ({
                        ...prev,
                        chrome: updateChromeWithWidgetSync(
                          prev.chrome,
                          { showHeaderCart: e.target.checked },
                          prev.navItems,
                        ),
                      }))
                    }
                    className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
                  />
                  <span>Woo Cart Link</span>
                </label>
              </div>

              <label className="flex items-center gap-2 cursor-pointer pt-0.5">
                <input
                  type="checkbox"
                  checked={blueprint.chrome.showFooterNewsletter}
                  onChange={(e) =>
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      chrome: updateChromeWithWidgetSync(
                        prev.chrome,
                        { showFooterNewsletter: e.target.checked },
                        prev.navItems,
                      ),
                    }))
                  }
                  className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
                />
                <span>Show footer newsletter bar</span>
              </label>
            </div>

            <div className="pt-2 border-t border-slate-200">
              <MegaMenuBuilder
                variant="compact"
                blueprint={blueprint}
                pinnedMegaMenuId={pinnedMegaMenuId}
                onPinMegaMenu={onPinMegaMenu}
                onChangeMegaMenu={(next) => {
                  if (onUpdateMegaMenu) {
                    onUpdateMegaMenu(next);
                  } else {
                    onUpdateBlueprint((prev) => ({ ...prev, megaMenu: next }));
                  }
                }}
                onOpenFullBuilder={onOpenFullMegaMenu}
              />
            </div>

            <ChromeWidgetBuilder
              variant="compact"
              chrome={blueprint.chrome}
              navItems={blueprint.navItems}
              darkModeEnabled={blueprint.darkMode.strategy !== 'off'}
              onChangeChrome={(updater) =>
                onUpdateBlueprint((prev) => ({
                  ...prev,
                  chrome: updater(prev.chrome),
                }))
              }
            />
          </div>
        </section>

        {/* Plugin Compatibility Suite */}
        <section aria-labelledby="plugin-suite-heading" className="pt-6 border-t border-slate-200 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="plugin-suite-heading" className="font-display text-base font-semibold text-slate-900">
              Plugin Compatibility
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {[
                blueprint.plugins.slideStudioPro.enabled,
                recentPostsCfg.enabled,
                blueprint.plugins.formaForge.enabled,
              ].filter(Boolean).length}
              /3 enabled
            </span>
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
            {/* SlideStudio Pro */}
            <div className="bg-white">
              <div className="flex items-center justify-between px-3.5 py-2.5 gap-2">
                <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-900 cursor-pointer min-h-[36px]">
                  <input
                    type="checkbox"
                    checked={blueprint.plugins.slideStudioPro.enabled}
                    onChange={(e) =>
                      onUpdateBlueprint((prev) => ({
                        ...prev,
                        plugins: {
                          ...prev.plugins,
                          slideStudioPro: {
                            ...prev.plugins.slideStudioPro,
                            enabled: e.target.checked,
                          },
                        },
                      }))
                    }
                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                  />
                  <span>SlideStudio Pro</span>
                </label>
                <button
                  type="button"
                  aria-expanded={expandedPlugin === 'ss'}
                  aria-label="Configure SlideStudio Pro options"
                  onClick={() => setExpandedPlugin(expandedPlugin === 'ss' ? null : 'ss')}
                  className="p-2 text-slate-500 hover:text-slate-900 cursor-pointer rounded"
                >
                  {expandedPlugin === 'ss' ? (
                    <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {expandedPlugin === 'ss' && (
                <div className="px-3.5 pb-3.5 pt-1 space-y-2.5 bg-slate-50/70 border-t border-slate-100">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="ss-shortcode" className="block text-xs font-medium text-slate-600 mb-1">
                        Shortcode
                      </label>
                      <input
                        id="ss-shortcode"
                        type="text"
                        value={blueprint.plugins.slideStudioPro.shortcodeTag}
                        onChange={(e) =>
                          onUpdateBlueprint((prev) => ({
                            ...prev,
                            plugins: {
                              ...prev.plugins,
                              slideStudioPro: {
                                ...prev.plugins.slideStudioPro,
                                shortcodeTag: sanitizeShortcodeTag(e.target.value, 'slidestudio_pro'),
                              },
                            },
                          }))
                        }
                        className="w-full min-h-[36px] rounded border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label htmlFor="ss-prefix" className="block text-xs font-medium text-slate-600 mb-1">
                        CSS Prefix
                      </label>
                      <input
                        id="ss-prefix"
                        type="text"
                        value={blueprint.plugins.slideStudioPro.cssPrefix}
                        onChange={(e) =>
                          onUpdateBlueprint((prev) => ({
                            ...prev,
                            plugins: {
                              ...prev.plugins,
                              slideStudioPro: {
                                ...prev.plugins.slideStudioPro,
                                cssPrefix: sanitizeCssClassPrefix(e.target.value, 'slidestudio'),
                              },
                            },
                          }))
                        }
                        className="w-full min-h-[36px] rounded border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="ss-aspect" className="block text-xs font-medium text-slate-600 mb-1">
                        Aspect Ratio
                      </label>
                      <select
                        id="ss-aspect"
                        value={blueprint.plugins.slideStudioPro.aspectRatio}
                        onChange={(e) =>
                          onUpdateBlueprint((prev) => ({
                            ...prev,
                            plugins: {
                              ...prev.plugins,
                              slideStudioPro: {
                                ...prev.plugins.slideStudioPro,
                                aspectRatio: e.target.value as '16/9' | '21/9' | '4/3',
                              },
                            },
                          }))
                        }
                        className="w-full min-h-[36px] rounded border border-slate-300 bg-white px-2 text-xs text-slate-900"
                      >
                        <option value="16/9">16:9 Widescreen</option>
                        <option value="21/9">21:9 Cinema</option>
                        <option value="4/3">4:3 Editorial</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="ss-mode" className="block text-xs font-medium text-slate-600 mb-1">
                        Hero Frame
                      </label>
                      <select
                        id="ss-mode"
                        value={blueprint.plugins.slideStudioPro.heroHeightMode}
                        onChange={(e) =>
                          onUpdateBlueprint((prev) => ({
                            ...prev,
                            plugins: {
                              ...prev.plugins,
                              slideStudioPro: {
                                ...prev.plugins.slideStudioPro,
                                heroHeightMode: e.target.value as 'framed' | 'full-bleed',
                              },
                            },
                          }))
                        }
                        className="w-full min-h-[36px] rounded border border-slate-300 bg-white px-2 text-xs text-slate-900"
                      >
                        <option value="framed">Framed Card</option>
                        <option value="full-bleed">Full Bleed</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Native WordPress Recent Posts Grid */}
            <div className="bg-white">
              <div className="flex items-center justify-between px-3.5 py-2.5 gap-2">
                <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-900 cursor-pointer min-h-[36px]">
                  <input
                    type="checkbox"
                    checked={recentPostsCfg.enabled}
                    onChange={(e) =>
                      onUpdateBlueprint((prev) => ({
                        ...prev,
                        recentPostsConfig: {
                          ...resolveRecentPostsConfig(prev.recentPostsConfig),
                          enabled: e.target.checked,
                        },
                      }))
                    }
                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                  />
                  <span>Recent Posts Grid</span>
                </label>
                <button
                  type="button"
                  aria-expanded={expandedPlugin === 'rp'}
                  aria-label="Configure Recent Posts Grid options"
                  onClick={() => setExpandedPlugin(expandedPlugin === 'rp' ? null : 'rp')}
                  className="p-2 text-slate-500 hover:text-slate-900 cursor-pointer rounded"
                >
                  {expandedPlugin === 'rp' ? (
                    <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {expandedPlugin === 'rp' && (
                <div className="px-3.5 pb-3.5 pt-1 space-y-2.5 bg-slate-50/70 border-t border-slate-100">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="rp-cols" className="block text-xs font-medium text-slate-600 mb-1">
                        Grid Columns
                      </label>
                      <select
                        id="rp-cols"
                        value={recentPostsCfg.columns}
                        onChange={(e) =>
                          onUpdateBlueprint((prev) => ({
                            ...prev,
                            recentPostsConfig: {
                              ...resolveRecentPostsConfig(prev.recentPostsConfig),
                              columns: Number(e.target.value) as 2 | 3 | 4,
                            },
                          }))
                        }
                        className="w-full min-h-[36px] rounded border border-slate-300 bg-white px-2 text-xs text-slate-900"
                      >
                        <option value={2}>2 Columns</option>
                        <option value={3}>3 Columns</option>
                        <option value={4}>4 Columns</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="rp-density" className="block text-xs font-medium text-slate-600 mb-1">
                        Card Spacing
                      </label>
                      <select
                        id="rp-density"
                        value={recentPostsCfg.cardDensity}
                        onChange={(e) =>
                          onUpdateBlueprint((prev) => ({
                            ...prev,
                            recentPostsConfig: {
                              ...resolveRecentPostsConfig(prev.recentPostsConfig),
                              cardDensity: e.target.value as 'airy' | 'balanced' | 'compact',
                            },
                          }))
                        }
                        className="w-full min-h-[36px] rounded border border-slate-300 bg-white px-2 text-xs text-slate-900"
                      >
                        <option value="airy">Airy</option>
                        <option value="balanced">Balanced</option>
                        <option value="compact">Compact</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="rp-count" className="block text-xs font-medium text-slate-600 mb-1">
                      Homepage Post Count
                    </label>
                    <select
                      id="rp-count"
                      value={recentPostsCfg.postCount}
                      onChange={(e) =>
                        onUpdateBlueprint((prev) => ({
                          ...prev,
                          recentPostsConfig: {
                            ...resolveRecentPostsConfig(prev.recentPostsConfig),
                            postCount: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full min-h-[36px] rounded border border-slate-300 bg-white px-2 text-xs text-slate-900"
                    >
                      <option value={3}>3 Posts</option>
                      <option value={4}>4 Posts</option>
                      <option value={6}>6 Posts</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* FormaForge */}
            <div className="bg-white">
              <div className="flex items-center justify-between px-3.5 py-2.5 gap-2">
                <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-900 cursor-pointer min-h-[36px]">
                  <input
                    type="checkbox"
                    checked={blueprint.plugins.formaForge.enabled}
                    onChange={(e) =>
                      onUpdateBlueprint((prev) => ({
                        ...prev,
                        plugins: {
                          ...prev.plugins,
                          formaForge: {
                            ...prev.plugins.formaForge,
                            enabled: e.target.checked,
                          },
                        },
                      }))
                    }
                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                  />
                  <span>FormaForge</span>
                </label>
                <button
                  type="button"
                  aria-expanded={expandedPlugin === 'ff'}
                  aria-label="Configure FormaForge options"
                  onClick={() => setExpandedPlugin(expandedPlugin === 'ff' ? null : 'ff')}
                  className="p-2 text-slate-500 hover:text-slate-900 cursor-pointer rounded"
                >
                  {expandedPlugin === 'ff' ? (
                    <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {expandedPlugin === 'ff' && (
                <div className="px-3.5 pb-3.5 pt-1 space-y-2.5 bg-slate-50/70 border-t border-slate-100">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="ff-shortcode" className="block text-xs font-medium text-slate-600 mb-1">
                        Shortcode
                      </label>
                      <input
                        id="ff-shortcode"
                        type="text"
                        value={blueprint.plugins.formaForge.shortcodeTag}
                        onChange={(e) =>
                          onUpdateBlueprint((prev) => ({
                            ...prev,
                            plugins: {
                              ...prev.plugins,
                              formaForge: {
                                ...prev.plugins.formaForge,
                                shortcodeTag: sanitizeShortcodeTag(e.target.value, 'formaforge'),
                              },
                            },
                          }))
                        }
                        className="w-full min-h-[36px] rounded border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label htmlFor="ff-style" className="block text-xs font-medium text-slate-600 mb-1">
                        Input Style
                      </label>
                      <select
                        id="ff-style"
                        value={blueprint.plugins.formaForge.formStyle}
                        onChange={(e) =>
                          onUpdateBlueprint((prev) => ({
                            ...prev,
                            plugins: {
                              ...prev.plugins,
                              formaForge: {
                                ...prev.plugins.formaForge,
                                formStyle: e.target.value as 'outlined' | 'filled' | 'underline',
                              },
                            },
                          }))
                        }
                        className="w-full min-h-[36px] rounded border border-slate-300 bg-white px-2 text-xs text-slate-900"
                      >
                        <option value="outlined">Outlined</option>
                        <option value="filled">Filled Surface</option>
                        <option value="underline">Minimal Underline</option>
                      </select>
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={blueprint.plugins.formaForge.enableMultiStepStyles}
                      onChange={(e) =>
                        onUpdateBlueprint((prev) => ({
                          ...prev,
                          plugins: {
                            ...prev.plugins,
                            formaForge: {
                              ...prev.plugins.formaForge,
                              enableMultiStepStyles: e.target.checked,
                            },
                          },
                        }))
                      }
                      className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
                    />
                    <span>Include multi-step progress bar styles</span>
                  </label>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* WooCommerce, LearnDash & Universal Theme Systems */}
        <section aria-labelledby="ecosystem-heading" className="pt-6 border-t border-slate-200 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="ecosystem-heading" className="font-display text-base font-semibold text-slate-900">
              Commerce, LMS &amp; Builders
            </h2>
            <span className="text-xs text-slate-500">Universal Ready</span>
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden bg-white">
            {/* WooCommerce */}
            <div className="px-3.5 py-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-900 cursor-pointer min-h-[32px]">
                  <input
                    type="checkbox"
                    checked={blueprint.ecosystem.woocommerce.enabled}
                    onChange={(e) =>
                      onUpdateBlueprint((prev) => ({
                        ...prev,
                        ecosystem: {
                          ...prev.ecosystem,
                          woocommerce: {
                            ...prev.ecosystem.woocommerce,
                            enabled: e.target.checked,
                          },
                        },
                      }))
                    }
                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                  />
                  <span>WooCommerce Core</span>
                </label>
                <select
                  aria-label="WooCommerce shop columns"
                  value={blueprint.ecosystem.woocommerce.shopColumns}
                  onChange={(e) =>
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      ecosystem: {
                        ...prev.ecosystem,
                        woocommerce: {
                          ...prev.ecosystem.woocommerce,
                          shopColumns: Number(e.target.value) as 2 | 3 | 4,
                        },
                      },
                    }))
                  }
                  className="min-h-[32px] rounded border border-slate-300 bg-white px-2 text-xs text-slate-800"
                >
                  <option value={2}>2-col grid</option>
                  <option value={3}>3-col grid</option>
                  <option value={4}>4-col grid</option>
                </select>
              </div>
              <p className="text-xs text-slate-500">
                Gallery zoom, lightbox, slider &amp; token-synced shop CSS.
              </p>
            </div>

            {/* LearnDash 3.0 */}
            <div className="px-3.5 py-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-900 cursor-pointer min-h-[32px]">
                  <input
                    type="checkbox"
                    checked={blueprint.ecosystem.learnDash.enabled}
                    onChange={(e) =>
                      onUpdateBlueprint((prev) => ({
                        ...prev,
                        ecosystem: {
                          ...prev.ecosystem,
                          learnDash: {
                            ...prev.ecosystem.learnDash,
                            enabled: e.target.checked,
                          },
                        },
                      }))
                    }
                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                  />
                  <span>LearnDash 3.0 (LD30)</span>
                </label>
                <select
                  aria-label="LearnDash course grid columns"
                  value={blueprint.ecosystem.learnDash.courseColumns}
                  onChange={(e) =>
                    onUpdateBlueprint((prev) => ({
                      ...prev,
                      ecosystem: {
                        ...prev.ecosystem,
                        learnDash: {
                          ...prev.ecosystem.learnDash,
                          courseColumns: Number(e.target.value) as 2 | 3,
                        },
                      },
                    }))
                  }
                  className="min-h-[32px] rounded border border-slate-300 bg-white px-2 text-xs text-slate-800"
                >
                  <option value={2}>2-col courses</option>
                  <option value={3}>3-col courses</option>
                </select>
              </div>
              <p className="text-xs text-slate-500">
                LD30 wrapper, course grid cards &amp; progress bar styling.
              </p>
            </div>

            {/* Universal Theme Systems */}
            <div className="px-3.5 py-3 space-y-2">
              <p className="text-xs font-semibold text-slate-800">Theme Systems &amp; Page Builders</p>
              <div className="space-y-1.5 text-xs text-slate-700">
                {(
                  [
                    { key: 'gutenbergFse', label: 'Gutenberg FSE Block Templates (off = front-page.php)' },
                    { key: 'elementorThemeBuilder', label: 'Elementor & Elementor Pro Locations' },
                    { key: 'pageBuilderCanvas', label: 'Bricks, Beaver Builder & Divi Canvas' },
                    { key: 'themeHookBridge', label: 'Kadence, GeneratePress & Astra Hooks' },
                  ] as const
                ).map(({ key, label }) => (
                  <label key={key} className="flex items-center gap-2 cursor-pointer min-h-[26px]">
                    <input
                      type="checkbox"
                      checked={blueprint.ecosystem.themeSystems[key]}
                      onChange={(e) =>
                        onUpdateBlueprint((prev) => ({
                          ...prev,
                          ecosystem: {
                            ...prev.ecosystem,
                            themeSystems: {
                              ...prev.ecosystem.themeSystems,
                              [key]: e.target.checked,
                            },
                          },
                        }))
                      }
                      className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <DefaultStackBar
            compact
            savedStack={savedDefaultStack}
            isSignedIn={isSignedIn}
            isCloudSynced={isCloudStackSynced}
            onSaveCurrentStack={onSaveDefaultStack}
            onApplySavedStack={onApplyDefaultStack}
            onClearSavedStack={onClearDefaultStack}
          />

          <PluginInstallerControls
            blueprint={blueprint}
            onUpdateBlueprint={onUpdateBlueprint}
            bundledPluginAssets={bundledPluginAssets}
            onAttachPluginZip={onAttachPluginZip}
            onRemovePluginZip={onRemovePluginZip}
            idPrefix="sidebar"
          />

          <ThemeUpdaterControls
            blueprint={blueprint}
            onUpdateBlueprint={onUpdateBlueprint}
            idPrefix="sidebar"
            onOpenSaveToDrive={onOpenSaveToDrive}
          />

          <KadenceArchitectureControls
            blueprint={blueprint}
            onUpdateBlueprint={onUpdateBlueprint}
            idPrefix="sidebar"
          />
        </section>

        {/* Saved Themes Library (Cloud Sync + Local Fallback) */}
        <section
          aria-labelledby="saved-themes-heading"
          className="pt-6 border-t border-slate-200 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2
                id="saved-themes-heading"
                className="font-display text-sm font-semibold text-slate-900"
              >
                {isSignedIn ? 'Cloud Theme Library' : 'Local Themes'}
              </h2>
              <p className="text-[11px] text-slate-500">
                {isSignedIn
                  ? cloudSyncStatus === 'syncing'
                    ? 'Syncing to your account...'
                    : cloudSyncStatus === 'error'
                      ? 'Sync paused · Check connection'
                      : 'Synced across devices'
                  : 'Saved in this browser · Sign in to sync'}
              </p>
            </div>
            <span className="text-xs text-slate-500 tabular-nums shrink-0">
              {savedThemes.length} saved
            </span>
          </div>

          {isSignedIn && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void onSaveToCloud()}
                disabled={cloudSyncStatus === 'syncing'}
                className="min-h-[34px] px-2.5 py-1 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-xs font-medium text-slate-800 cursor-pointer"
              >
                <Cloud className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                <span>Save Snapshot</span>
              </button>
              {localOnlyThemeCount > 0 && (
                <button
                  type="button"
                  onClick={() => void onImportLocalToCloud()}
                  disabled={cloudSyncStatus === 'syncing'}
                  className="min-h-[34px] px-2.5 py-1 inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50/70 hover:bg-blue-50 text-xs font-medium text-blue-800 cursor-pointer"
                >
                  <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Import {localOnlyThemeCount} Local</span>
                </button>
              )}
            </div>
          )}

          {savedThemes.length > 0 && (
            <ul className="space-y-1.5">
              {savedThemes.map((item) => {
                const isCurrent = item.id === blueprint.id;
                const hasDrive = Boolean(item.themeUpdater?.googleDriveFolderUrl);
                const hasGitHub = Boolean(item.themeUpdater?.githubRepoUrl);
                return (
                  <li
                    key={item.id}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                      isCurrent
                        ? 'border-blue-200 bg-blue-50/50 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectSavedTheme(item)}
                      className="flex-1 text-left min-w-0 font-medium hover:text-blue-700 cursor-pointer min-h-[28px] flex items-center justify-between gap-2"
                    >
                      <span className="truncate">{item.themeName}</span>
                      <span className="flex items-center gap-1.5 shrink-0">
                        {hasDrive && (
                          <span className="text-[10px] font-medium text-blue-700">Drive</span>
                        )}
                        {hasGitHub && (
                          <span className="text-[10px] font-medium text-slate-600">GH</span>
                        )}
                        <span className="font-mono text-[11px] text-slate-500">
                          v{item.version}
                        </span>
                      </span>
                    </button>
                    {savedThemes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteSavedTheme(item.id)}
                        aria-label={`Delete saved theme ${item.themeName}`}
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {onOpenThemesLibrary && (
            <button
              type="button"
              onClick={onOpenThemesLibrary}
              className="w-full min-h-[34px] px-3 py-1.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-blue-700 cursor-pointer"
            >
              Manage All Themes &amp; Update Sources →
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
