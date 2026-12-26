import { useEffect, useState } from 'react';
import { Check, Copy, FileArchive, FileCode2, Image as ImageIcon } from 'lucide-react';
import type {
  BundledHeroImageAsset,
  BundledLogoAsset,
  BundledPluginZipAsset,
  GeneratedThemeFile,
} from '../types/theme';
import { getBundledPluginZipRelativePath } from '../utils/pluginInstaller';

interface ThemeFilesPanelProps {
  slug: string;
  files: GeneratedThemeFile[];
  requestedPath?: string | null;
  bundledHeroAsset?: BundledHeroImageAsset | null;
  bundledLogoAsset?: BundledLogoAsset | null;
  bundledPluginAssets?: BundledPluginZipAsset[];
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

const CATEGORY_LABELS: Record<GeneratedThemeFile['category'], string> = {
  core: 'Core Theme',
  architecture: 'Kadence Core',
  'plugin-compat': 'Custom Plugins',
  ecosystem: 'Popular Plugins & Builders',
  'block-theme': 'Block Templates & Patterns',
  template: 'WordPress Templates',
  assets: 'Assets',
  docs: 'Documentation',
};

const CATEGORY_ORDER: GeneratedThemeFile['category'][] = [
  'core',
  'architecture',
  'plugin-compat',
  'ecosystem',
  'block-theme',
  'template',
  'assets',
  'docs',
];

export function ThemeFilesPanel({
  slug,
  files,
  requestedPath,
  bundledHeroAsset,
  bundledLogoAsset,
  bundledPluginAssets = [],
}: ThemeFilesPanelProps) {
  const [selectedPath, setSelectedPath] = useState<string>(
    requestedPath || files[0]?.path || 'style.css',
  );
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  useEffect(() => {
    if (requestedPath && files.some((f) => f.path === requestedPath)) {
      setSelectedPath(requestedPath);
    }
  }, [requestedPath, files]);

  useEffect(() => {
    if (!files.some((f) => f.path === selectedPath) && files.length > 0) {
      setSelectedPath(files[0].path);
    }
  }, [files, selectedPath]);

  const activeFile = files.find((f) => f.path === selectedPath) ?? files[0];
  const totalBytes = files.reduce((sum, f) => sum + f.sizeBytes, 0);

  const handleCopy = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedPath(activeFile.path);
      window.setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  return (
    <div className="flex-1 flex flex-col md:flex-row min-h-0 bg-white">
      {/* File Tree Sidebar */}
      <div className="w-full md:w-72 shrink-0 border-b md:border-b-0 md:border-r border-slate-200 bg-[#F8F9FA] overflow-auto max-h-64 md:max-h-none">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span className="font-mono font-semibold text-slate-900 truncate">{slug}/</span>
          <span className="tabular-nums shrink-0">
            {files.length +
              1 +
              (bundledHeroAsset ? 1 : 0) +
              (bundledLogoAsset ? 1 : 0) +
              bundledPluginAssets.length}{' '}
            files · {formatBytes(totalBytes)}
          </span>
        </div>

        <div className="p-2.5 space-y-4">
          {CATEGORY_ORDER.map((cat) => {
            const group = files.filter((f) => f.category === cat);
            if (group.length === 0) return null;
            return (
              <div key={cat}>
                <p className="px-2 pb-1 text-[11px] font-semibold text-slate-500">
                  {CATEGORY_LABELS[cat]}
                </p>
                <ul className="space-y-0.5">
                  {group.map((file) => {
                    const isSelected = activeFile?.path === file.path;
                    return (
                      <li key={file.path}>
                        <button
                          type="button"
                          onClick={() => setSelectedPath(file.path)}
                          className={`w-full min-h-[36px] px-2.5 py-1.5 rounded-md flex items-center justify-between gap-2 text-left text-xs transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-blue-600 text-white font-medium'
                              : 'text-slate-700 hover:bg-slate-200/70'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5 truncate font-mono">
                            <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-75" aria-hidden="true" />
                            <span className="truncate">{file.path}</span>
                          </span>
                          <span
                            className={`font-mono text-[11px] tabular-nums shrink-0 ${
                              isSelected ? 'text-blue-100' : 'text-slate-400'
                            }`}
                          >
                            {formatBytes(file.sizeBytes)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}

          <div className="pt-2 border-t border-slate-100">
            <div className="px-2 pb-1 text-[11px] font-semibold text-slate-500">
              Bundled Assets & Packages
            </div>
            <ul className="space-y-0.5 text-xs text-slate-600">
              <li className="px-2 py-1.5 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono truncate">
                  <ImageIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  <span className="truncate">screenshot.png</span>
                </span>
                <span className="font-mono text-[11px] text-slate-400 shrink-0">1200×900</span>
              </li>
              {bundledHeroAsset && (
                <li className="px-2 py-1.5 flex items-center justify-between gap-2 text-blue-700 bg-blue-50/60 rounded-md">
                  <span className="inline-flex items-center gap-1.5 font-mono truncate">
                    <ImageIcon className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                    <span className="truncate">{bundledHeroAsset.relativePath}</span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums shrink-0">
                    {formatBytes(bundledHeroAsset.sizeBytes)}
                  </span>
                </li>
              )}
              {bundledLogoAsset && (
                <li className="px-2 py-1.5 flex items-center justify-between gap-2 text-blue-700 bg-blue-50/60 rounded-md">
                  <span className="inline-flex items-center gap-1.5 font-mono truncate">
                    <ImageIcon className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                    <span className="truncate">{bundledLogoAsset.relativePath}</span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums shrink-0">
                    {formatBytes(bundledLogoAsset.sizeBytes)}
                  </span>
                </li>
              )}
              {bundledPluginAssets.map((asset) => (
                <li
                  key={asset.pluginId}
                  className="px-2 py-1.5 flex items-center justify-between gap-2 text-emerald-700 bg-emerald-50/70 rounded-md"
                >
                  <span className="inline-flex items-center gap-1.5 font-mono truncate">
                    <FileArchive className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                    <span className="truncate">{getBundledPluginZipRelativePath(asset.slug)}</span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums shrink-0">
                    {formatBytes(asset.sizeBytes)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Code Inspector */}
      <div className="flex-1 flex flex-col min-w-0 min-h-[420px]">
        {activeFile && (
          <>
            <div className="px-4 sm:px-5 py-2.5 border-b border-slate-200 bg-white flex items-center justify-between gap-3">
              <div className="min-w-0 flex items-center gap-2 text-xs text-slate-500">
                <span className="font-mono font-semibold text-slate-900 truncate">
                  {slug}/{activeFile.path}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums shrink-0">
                  {activeFile.content.split('\n').length} lines
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums shrink-0">
                  {formatBytes(activeFile.sizeBytes)}
                </span>
              </div>

              <button
                type="button"
                onClick={handleCopy}
                className="min-h-[34px] px-3 py-1 inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedPath === activeFile.path ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy File</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex-1 overflow-auto bg-slate-950 p-4 sm:p-5">
              <pre className="font-mono text-xs leading-relaxed text-slate-100 whitespace-pre">
                <code>{activeFile.content}</code>
              </pre>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
