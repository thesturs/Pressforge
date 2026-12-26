import { Download, FolderUp, Loader2 } from 'lucide-react';
import type { WorkspaceTab } from '../types/theme';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onExportZip: () => void;
  isExporting: boolean;
  onSaveToDrive?: () => void;
  showSaveToDrive?: boolean;
}

const DESKTOP_NAV_ITEMS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'preview', label: 'Live Preview' },
  { id: 'css', label: 'CSS & Tokens' },
  { id: 'files', label: 'Theme Files' },
  { id: 'themes', label: 'My Themes' },
  { id: 'plugins', label: 'Plugin Guide' },
  { id: 'guide', label: 'Options Guide' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  onExportZip,
  isExporting,
  onSaveToDrive,
  showSaveToDrive = true,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-40 h-14 bg-white border-b border-slate-200">
      <div className="h-full max-w-[1600px] mx-auto px-4 lg:px-6 flex items-center justify-between gap-3 lg:gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('preview');
          }}
          className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-2 rounded"
        >
          PressForge Studio
        </a>

        {/* Zone 2: Clean single-line navigation links (desktop only; mobile/tablet uses compact switcher) */}
        <nav
          aria-label="Workspace navigation"
          className="hidden lg:flex items-center gap-6 h-full"
        >
          {DESKTOP_NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative h-full px-1 inline-flex items-center text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-[-4px] ${
                  isActive ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-600"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary export CTA + optional Save to Drive action */}
        <div className="flex items-center gap-2 shrink-0">
          {onSaveToDrive && showSaveToDrive && (
            <button
              type="button"
              onClick={onSaveToDrive}
              disabled={isExporting}
              title="Save theme ZIP and theme-update.json to Google Drive"
              aria-label="Save to Drive"
              className="min-h-[40px] px-2.5 sm:px-3.5 py-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-800 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-2"
            >
              <FolderUp className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Save to Drive</span>
              <span className="sm:hidden">Drive</span>
            </button>
          )}
          <button
            type="button"
            onClick={onExportZip}
            disabled={isExporting}
            className="min-h-[40px] px-3 sm:px-4 py-2 inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-2"
          >
            {isExporting ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="w-4 h-4" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {isExporting ? 'Packaging ZIP...' : 'Export Theme ZIP'}
            </span>
            <span className="sm:hidden">{isExporting ? 'Exporting...' : 'Export ZIP'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
