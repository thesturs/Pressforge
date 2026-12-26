import { useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileArchive,
  Link2,
  PackagePlus,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  BundledPluginZipAsset,
  ManagedPluginEntry,
  PluginInstallerSourceType,
  WordPressThemeBlueprint,
} from '../types/theme';
import {
  MAX_MANAGED_PLUGINS,
  normalizePluginPackageUrl,
  resolvePluginInstallerConfig,
  sanitizePluginFilePath,
  sanitizeSlug,
} from '../utils/sanitizers';
import { formatBytesCompact, inspectUploadedPluginZip } from '../utils/pluginInstaller';

interface PluginInstallerControlsProps {
  blueprint: WordPressThemeBlueprint;
  onUpdateBlueprint: (updater: (prev: WordPressThemeBlueprint) => WordPressThemeBlueprint) => void;
  bundledPluginAssets: Record<string, BundledPluginZipAsset>;
  onAttachPluginZip: (pluginId: string, asset: BundledPluginZipAsset) => void;
  onRemovePluginZip: (pluginId: string) => void;
  idPrefix: string;
}

export function PluginInstallerControls({
  blueprint,
  onUpdateBlueprint,
  bundledPluginAssets,
  onAttachPluginZip,
  onRemovePluginZip,
  idPrefix,
}: PluginInstallerControlsProps) {
  const installer = resolvePluginInstallerConfig(blueprint.plugins);
  const [expandedId, setExpandedId] = useState<string | null>(installer.plugins[0]?.id ?? null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [newRequired, setNewRequired] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploadErrorByPlugin, setUploadErrorByPlugin] = useState<Record<string, string>>({});
  const [inspectingPluginId, setInspectingPluginId] = useState<string | null>(null);
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const addZipInputRef = useRef<HTMLInputElement | null>(null);

  const patchInstaller = (
    updater: (current: ReturnType<typeof resolvePluginInstallerConfig>) => ReturnType<typeof resolvePluginInstallerConfig>,
  ) => {
    onUpdateBlueprint((prev) => {
      const current = resolvePluginInstallerConfig(prev.plugins);
      return {
        ...prev,
        plugins: {
          ...prev.plugins,
          installer: updater(current),
        },
      };
    });
  };

  const patchPlugin = (pluginId: string, patch: Partial<ManagedPluginEntry>) => {
    patchInstaller((current) => ({
      ...current,
      plugins: current.plugins.map((item) =>
        item.id === pluginId ? { ...item, ...patch } : item,
      ),
    }));
  };

  const handleToggleEnabled = (enabled: boolean) => {
    patchInstaller((current) => ({ ...current, enabled }));
  };

  const handleSourceTypeChange = (plugin: ManagedPluginEntry, sourceType: PluginInstallerSourceType) => {
    setUploadErrorByPlugin((prev) => {
      const next = { ...prev };
      delete next[plugin.id];
      return next;
    });
    patchPlugin(plugin.id, { sourceType });
  };

  const handlePluginZipUpload = async (
    plugin: ManagedPluginEntry,
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setInspectingPluginId(plugin.id);
    setUploadErrorByPlugin((prev) => {
      const next = { ...prev };
      delete next[plugin.id];
      return next;
    });

    try {
      const inspected = await inspectUploadedPluginZip(file, plugin.id, plugin.slug);
      onAttachPluginZip(plugin.id, inspected.asset);
      patchPlugin(plugin.id, {
        sourceType: 'bundled',
        bundledFileName: inspected.asset.fileName,
        ...(inspected.detectedPluginFile ? { pluginFile: inspected.detectedPluginFile } : {}),
        ...(inspected.detectedSlug && !plugin.isCoreSuite ? { slug: inspected.detectedSlug } : {}),
      });
    } catch (err) {
      setUploadErrorByPlugin((prev) => ({
        ...prev,
        [plugin.id]:
          err instanceof Error ? err.message : 'Could not inspect the selected plugin ZIP.',
      }));
    } finally {
      setInspectingPluginId(null);
    }
  };

  const handleQuickAddFromZip = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFormError(null);
    if (installer.plugins.length >= MAX_MANAGED_PLUGINS) {
      setFormError(`You can configure up to ${MAX_MANAGED_PLUGINS} plugins per theme.`);
      return;
    }

    const baseNameFromFile = file.name.replace(/\.zip$/i, '').replace(/[-_]+/g, ' ').trim();
    const tentativeSlug = sanitizeSlug(newSlug || newName || baseNameFromFile, 'custom-plugin');
    const uniqueSlug = installer.plugins.some((p) => p.slug === tentativeSlug)
      ? `${tentativeSlug}-${installer.plugins.length + 1}`
      : tentativeSlug;

    try {
      const inspected = await inspectUploadedPluginZip(file, uniqueSlug, uniqueSlug);
      const finalSlug =
        inspected.detectedSlug && !installer.plugins.some((p) => p.slug === inspected.detectedSlug)
          ? inspected.detectedSlug
          : uniqueSlug;
      const finalName = (newName.trim() || inspected.detectedName || baseNameFromFile || 'Custom Plugin').slice(
        0,
        64,
      );
      const finalPluginFile =
        inspected.detectedPluginFile || sanitizePluginFilePath('', finalSlug);

      const finalAsset: BundledPluginZipAsset = {
        ...inspected.asset,
        pluginId: finalSlug,
        slug: finalSlug,
        relativePath: `inc/plugins/${finalSlug}.zip`,
      };

      onAttachPluginZip(finalSlug, finalAsset);
      patchInstaller((current) => ({
        ...current,
        enabled: true,
        plugins: [
          ...current.plugins,
          {
            id: finalSlug,
            name: finalName,
            slug: finalSlug,
            pluginFile: finalPluginFile,
            description: newDescription.trim().slice(0, 140),
            sourceType: 'bundled',
            sourceUrl: '',
            bundledFileName: finalAsset.fileName,
            required: newRequired,
            enabled: true,
            isCoreSuite: false,
          },
        ],
      }));
      setExpandedId(finalSlug);
      setNewName('');
      setNewSlug('');
      setNewDescription('');
      setNewSourceUrl('');
      setNewRequired(false);
      setShowAddForm(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Could not inspect the uploaded plugin ZIP.',
      );
    }
  };

  const handleAddCustomPlugin = () => {
    setFormError(null);
    if (installer.plugins.length >= MAX_MANAGED_PLUGINS) {
      setFormError(`You can configure up to ${MAX_MANAGED_PLUGINS} plugins per theme.`);
      return;
    }

    const trimmedName = newName.trim();
    if (trimmedName.length < 2) {
      setFormError('Enter a plugin name (at least 2 characters) or upload a plugin ZIP directly.');
      return;
    }

    const slug = sanitizeSlug(newSlug.trim() || trimmedName, '');
    if (!slug) {
      setFormError('Enter a valid plugin folder slug (letters, numbers, and hyphens).');
      return;
    }
    if (installer.plugins.some((p) => p.slug === slug)) {
      setFormError(`A plugin with slug "${slug}" is already in your installer list.`);
      return;
    }

    const urlValidation = normalizePluginPackageUrl(newSourceUrl);
    if (!urlValidation.valid) {
      setFormError(urlValidation.error || 'Enter a valid https:// plugin ZIP or GitHub URL.');
      return;
    }

    const entry: ManagedPluginEntry = {
      id: slug,
      name: trimmedName.slice(0, 64),
      slug,
      pluginFile: sanitizePluginFilePath('', slug),
      description: newDescription.trim().slice(0, 140),
      sourceType: 'url',
      sourceUrl: newSourceUrl.trim().slice(0, 500),
      required: newRequired,
      enabled: true,
      isCoreSuite: false,
    };

    patchInstaller((current) => ({
      ...current,
      enabled: true,
      plugins: [...current.plugins, entry],
    }));

    setExpandedId(entry.id);
    setNewName('');
    setNewSlug('');
    setNewDescription('');
    setNewSourceUrl('');
    setNewRequired(false);
    setShowAddForm(false);
  };

  const handleRemovePlugin = (pluginId: string) => {
    onRemovePluginZip(pluginId);
    patchInstaller((current) => ({
      ...current,
      plugins: current.plugins.filter((p) => p.id !== pluginId),
    }));
    if (expandedId === pluginId) {
      setExpandedId(null);
    }
  };

  const enabledPlugins = installer.plugins.filter((p) => p.enabled);
  const readyCount = enabledPlugins.filter((p) => {
    if (p.sourceType === 'bundled') return Boolean(bundledPluginAssets[p.id]);
    if (p.sourceType === 'url') {
      const check = normalizePluginPackageUrl(p.sourceUrl);
      return check.valid && Boolean(check.normalizedUrl);
    }
    return false;
  }).length;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3">
      {/* Header & Global Installer Toggle */}
      <div className="flex items-start justify-between gap-2">
        <label className="flex items-start gap-2.5 cursor-pointer flex-1 min-w-0">
          <input
            type="checkbox"
            checked={installer.enabled}
            onChange={(e) => handleToggleEnabled(e.target.checked)}
            className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 shrink-0"
          />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900">
              My Plugins — One-Click WP Installer
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
              Shows a WordPress Admin notice with one-click Install &amp; Activate buttons right after theme activation.
            </p>
          </div>
        </label>
        {installer.enabled && (
          <span className="font-mono text-[11px] text-slate-600 tabular-nums shrink-0 pt-0.5">
            {readyCount}/{enabledPlugins.length} ready
          </span>
        )}
      </div>

      {installer.enabled && (
        <>
          {/* Plugin Roster */}
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
            {installer.plugins.map((plugin) => {
              const isExpanded = expandedId === plugin.id;
              const bundledAsset = bundledPluginAssets[plugin.id];
              const urlCheck = normalizePluginPackageUrl(plugin.sourceUrl);
              const isUrlReady =
                plugin.sourceType === 'url' && urlCheck.valid && Boolean(urlCheck.normalizedUrl);
              const isBundledReady = plugin.sourceType === 'bundled' && Boolean(bundledAsset);
              const uploadErr = uploadErrorByPlugin[plugin.id];
              const isInspecting = inspectingPluginId === plugin.id;

              return (
                <div key={plugin.id} className="bg-white">
                  <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 cursor-pointer min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={plugin.enabled}
                        onChange={(e) => patchPlugin(plugin.id, { enabled: e.target.checked })}
                        className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate flex items-center gap-1.5">
                          <span className="truncate">{plugin.name}</span>
                          {plugin.required && (
                            <span className="text-[10px] font-medium text-blue-700 shrink-0">
                              · Required
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] truncate flex items-center gap-1.5 mt-0.5">
                          {isBundledReady ? (
                            <span className="text-emerald-700 font-medium inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>Bundled ZIP ({formatBytesCompact(bundledAsset.sizeBytes)})</span>
                            </span>
                          ) : isUrlReady ? (
                            <span className="text-emerald-700 font-medium inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>{urlCheck.isGitHubRepo ? 'GitHub URL ready' : 'HTTPS ZIP ready'}</span>
                            </span>
                          ) : (
                            <span className="text-slate-500">
                              Add ZIP or GitHub URL
                            </span>
                          )}
                        </div>
                      </div>
                    </label>

                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : plugin.id)}
                      aria-expanded={isExpanded}
                      aria-label={`Configure ${plugin.name} source`}
                      className="min-h-[34px] px-2 py-1 rounded-md border border-slate-200 hover:bg-slate-50 text-[11px] font-medium text-slate-700 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <span>Source</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="px-3 pb-3 pt-2 bg-slate-50/70 border-t border-slate-100 space-y-2.5">
                      {/* Source Type Switcher */}
                      <div
                        role="group"
                        aria-label={`${plugin.name} package source`}
                        className="grid grid-cols-2 gap-1 p-0.5 rounded-md bg-slate-200/70"
                      >
                        <button
                          type="button"
                          aria-pressed={plugin.sourceType !== 'bundled'}
                          onClick={() => handleSourceTypeChange(plugin, 'url')}
                          className={`min-h-[32px] px-2 py-1 rounded text-[11px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                            plugin.sourceType !== 'bundled'
                              ? 'bg-white text-slate-900 shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>ZIP / GitHub URL</span>
                        </button>
                        <button
                          type="button"
                          aria-pressed={plugin.sourceType === 'bundled'}
                          onClick={() => handleSourceTypeChange(plugin, 'bundled')}
                          className={`min-h-[32px] px-2 py-1 rounded text-[11px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                            plugin.sourceType === 'bundled'
                              ? 'bg-white text-slate-900 shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <FileArchive className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Local ZIP Upload</span>
                        </button>
                      </div>

                      {/* Source Mode: URL / GitHub */}
                      {plugin.sourceType !== 'bundled' && (
                        <div className="space-y-1.5">
                          <label
                            htmlFor={`${idPrefix}-plugin-url-${plugin.id}`}
                            className="block text-[11px] font-medium text-slate-700"
                          >
                            GitHub Repo or Direct HTTPS .zip URL
                          </label>
                          <input
                            id={`${idPrefix}-plugin-url-${plugin.id}`}
                            type="url"
                            value={plugin.sourceUrl}
                            onChange={(e) =>
                              patchPlugin(plugin.id, {
                                sourceType: 'url',
                                sourceUrl: e.target.value,
                              })
                            }
                            placeholder={`https://github.com/your-org/${plugin.slug}`}
                            className="w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono rounded-md border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                          />
                          {plugin.sourceUrl.trim() && !urlCheck.valid && (
                            <p className="text-[11px] text-red-700 flex items-start gap-1">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                              <span>{urlCheck.error}</span>
                            </p>
                          )}
                          {isUrlReady && urlCheck.isGitHubRepo && urlCheck.normalizedUrl !== plugin.sourceUrl.trim() && (
                            <p className="text-[11px] text-slate-600 break-all">
                              Auto-resolves to:{' '}
                              <code className="font-mono text-[10px] text-slate-800">
                                {urlCheck.normalizedUrl}
                              </code>
                            </p>
                          )}
                        </div>
                      )}

                      {/* Source Mode: Local ZIP Upload */}
                      {plugin.sourceType === 'bundled' && (
                        <div className="space-y-2">
                          <input
                            ref={(el) => {
                              fileInputRefs.current[plugin.id] = el;
                            }}
                            type="file"
                            accept=".zip,application/zip,application/x-zip-compressed"
                            onChange={(e) => void handlePluginZipUpload(plugin, e)}
                            className="sr-only"
                            aria-label={`Upload ${plugin.name} plugin ZIP`}
                          />

                          {bundledAsset ? (
                            <div className="rounded-md border border-emerald-200 bg-emerald-50/70 p-2.5 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-emerald-950 truncate">
                                  {bundledAsset.fileName}
                                </div>
                                <div className="text-[11px] text-emerald-800 font-mono tabular-nums">
                                  {formatBytesCompact(bundledAsset.sizeBytes)} · Bundled at{' '}
                                  {bundledAsset.relativePath}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  onRemovePluginZip(plugin.id);
                                  patchPlugin(plugin.id, { bundledFileName: undefined });
                                }}
                                aria-label={`Remove bundled ZIP for ${plugin.name}`}
                                className="min-h-[32px] px-2 text-xs text-slate-600 hover:text-red-700 cursor-pointer shrink-0"
                              >
                                Remove
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-1.5">
                              <button
                                type="button"
                                disabled={isInspecting}
                                onClick={() => fileInputRefs.current[plugin.id]?.click()}
                                className="w-full min-h-[40px] px-3 py-2 rounded-md border border-dashed border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                              >
                                <Upload className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                                <span>
                                  {isInspecting
                                    ? 'Inspecting plugin ZIP...'
                                    : `Upload ${plugin.name} .zip (≤ 25 MB)`}
                                </span>
                              </button>
                              {plugin.bundledFileName && (
                                <p className="text-[11px] text-amber-700">
                                  Previously attached <code className="font-mono">{plugin.bundledFileName}</code>. Re-attach the .zip before exporting this session, or paste a GitHub/HTTPS URL.
                                </p>
                              )}
                            </div>
                          )}

                          {uploadErr && (
                            <p className="text-[11px] text-red-700 flex items-start gap-1">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                              <span>{uploadErr}</span>
                            </p>
                          )}
                        </div>
                      )}

                      {/* Slug, Main File & Required Flag */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-slate-200/70">
                        <div>
                          <label
                            htmlFor={`${idPrefix}-plugin-slug-${plugin.id}`}
                            className="block text-[10px] font-medium text-slate-600 mb-0.5"
                          >
                            Folder Slug
                          </label>
                          <input
                            id={`${idPrefix}-plugin-slug-${plugin.id}`}
                            type="text"
                            value={plugin.slug}
                            onChange={(e) => {
                              const nextSlug = sanitizeSlug(e.target.value, plugin.slug);
                              patchPlugin(plugin.id, {
                                slug: nextSlug,
                                pluginFile: sanitizePluginFilePath(plugin.pluginFile, nextSlug),
                              });
                            }}
                            className="w-full min-h-[32px] px-2 py-1 text-[11px] font-mono rounded border border-slate-300 bg-white text-slate-800"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`${idPrefix}-plugin-file-${plugin.id}`}
                            className="block text-[10px] font-medium text-slate-600 mb-0.5"
                          >
                            Main Plugin File
                          </label>
                          <input
                            id={`${idPrefix}-plugin-file-${plugin.id}`}
                            type="text"
                            value={plugin.pluginFile}
                            onChange={(e) =>
                              patchPlugin(plugin.id, { pluginFile: e.target.value })
                            }
                            onBlur={(e) =>
                              patchPlugin(plugin.id, {
                                pluginFile: sanitizePluginFilePath(e.target.value, plugin.slug),
                              })
                            }
                            className="w-full min-h-[32px] px-2 py-1 text-[11px] font-mono rounded border border-slate-300 bg-white text-slate-800"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer min-h-[28px]">
                          <input
                            type="checkbox"
                            checked={plugin.required}
                            onChange={(e) => patchPlugin(plugin.id, { required: e.target.checked })}
                            className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
                          />
                          <span>Mark as Required in WP Admin</span>
                        </label>

                        {!plugin.isCoreSuite && (
                          <button
                            type="button"
                            onClick={() => handleRemovePlugin(plugin.id)}
                            className="text-[11px] text-slate-500 hover:text-red-700 inline-flex items-center gap-1 cursor-pointer min-h-[28px] px-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Add Custom Plugin Trigger / Form */}
          {!showAddForm ? (
            <button
              type="button"
              disabled={installer.plugins.length >= MAX_MANAGED_PLUGINS}
              onClick={() => {
                setFormError(null);
                setShowAddForm(true);
              }}
              className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-dashed border-slate-300 hover:border-blue-500 hover:bg-blue-50/40 text-xs font-semibold text-slate-700 hover:text-blue-700 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Custom Plugin (URL or Local ZIP)</span>
            </button>
          ) : (
            <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 inline-flex items-center gap-1.5">
                  <PackagePlus className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                  <span>Add Custom Plugin</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddForm(false);
                    setFormError(null);
                  }}
                  className="text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-800 flex items-start gap-1.5"
                >
                  <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor={`${idPrefix}-new-plugin-name`}
                    className="block text-[11px] font-medium text-slate-700 mb-0.5"
                  >
                    Plugin Name
                  </label>
                  <input
                    id={`${idPrefix}-new-plugin-name`}
                    type="text"
                    value={newName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewName(val);
                      if (!newSlug) setFormError(null);
                    }}
                    placeholder="e.g. Studio Blocks Toolkit"
                    className="w-full min-h-[34px] px-2.5 py-1 text-xs rounded-md border border-slate-300 bg-white text-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`${idPrefix}-new-plugin-slug`}
                    className="block text-[11px] font-medium text-slate-700 mb-0.5"
                  >
                    Folder Slug (optional)
                  </label>
                  <input
                    id={`${idPrefix}-new-plugin-slug`}
                    type="text"
                    value={newSlug}
                    onChange={(e) => setNewSlug(e.target.value)}
                    placeholder={sanitizeSlug(newName || 'my-plugin', 'my-plugin')}
                    className="w-full min-h-[34px] px-2.5 py-1 text-xs font-mono rounded-md border border-slate-300 bg-white text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor={`${idPrefix}-new-plugin-url`}
                  className="block text-[11px] font-medium text-slate-700 mb-0.5"
                >
                  GitHub Repo or Direct HTTPS .zip URL (optional)
                </label>
                <input
                  id={`${idPrefix}-new-plugin-url`}
                  type="url"
                  value={newSourceUrl}
                  onChange={(e) => setNewSourceUrl(e.target.value)}
                  placeholder="https://github.com/your-org/my-plugin"
                  className="w-full min-h-[34px] px-2.5 py-1 text-xs font-mono rounded-md border border-slate-300 bg-white text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor={`${idPrefix}-new-plugin-desc`}
                  className="block text-[11px] font-medium text-slate-700 mb-0.5"
                >
                  Short Note for WP Admin (optional)
                </label>
                <input
                  id={`${idPrefix}-new-plugin-desc`}
                  type="text"
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Custom functionality for this site"
                  className="w-full min-h-[34px] px-2.5 py-1 text-xs rounded-md border border-slate-300 bg-white text-slate-900"
                />
              </div>

              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newRequired}
                  onChange={(e) => setNewRequired(e.target.checked)}
                  className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
                />
                <span>Mark as Required</span>
              </label>

              <input
                ref={addZipInputRef}
                type="file"
                accept=".zip,application/zip,application/x-zip-compressed"
                onChange={(e) => void handleQuickAddFromZip(e)}
                className="sr-only"
                aria-label="Upload custom plugin ZIP to add"
              />

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleAddCustomPlugin}
                  className="min-h-[36px] px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Add Plugin
                </button>
                <button
                  type="button"
                  onClick={() => addZipInputRef.current?.click()}
                  className="min-h-[36px] px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                  <span>Add via .zip</span>
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
