import { useEffect } from 'react';
import { X } from 'lucide-react';
import { APP_VERSION } from '../types/theme';

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
}

export function HelpModal({ open, onClose }: HelpModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl bg-white rounded-xl border border-slate-200 shadow-lg max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 id="help-modal-title" className="font-display text-lg font-semibold text-slate-900">
              PressForge Studio Guide
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Portal Documentation · Version {APP_VERSION} · WordPress 6.7+ &amp; PHP 8.0+
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close help guide"
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 overflow-auto space-y-5 text-sm text-slate-700 leading-relaxed">
          <section>
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-1.5">
              1. Standard WordPress <code className="font-mono text-xs">front-page.php</code> &amp; Unified Site Styling
            </h3>
            <p>
              Every exported theme ships in <strong>Hybrid PHP mode</strong> by default (with <code className="font-mono text-xs">theme.json</code> v3 active and FSE block templates off) so WordPress actively loads <strong>front-page.php</strong> for the Homepage. Only <code className="font-mono text-xs">front-page.php</code> displays the full-width <strong>Homepage Hero Slider</strong> region—powered by the <strong>Appearance &rarr; Widgets &rarr; Homepage Full-Width Hero Slider</strong> (<code className="font-mono text-xs">homepage-hero</code>) widget area with automatic <strong>SlideStudio Pro</strong> fallback—while <strong>Blog</strong>, <strong>Contact Us</strong>, and all standard pages render the identical header, navigation, footer, and clean unified <strong>Page Title Band</strong>.
            </p>
          </section>

          <section>
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-1.5">
              2. Unified <code className="font-mono text-xs">Appearance &rarr; Theme Setup</code> &amp; Consolidated Customizer
            </h3>
            <p>
              Every exported theme ships with a 3-step <strong>Appearance &rarr; Theme Setup</strong> launch screen (<code className="font-mono text-xs">inc/theme-setup.php</code>) combining one-click companion plugin installation, non-destructive starter pages/menus/widgets/posts seeding (auto-seeded on fresh installs plus an on-demand button), and allowlisted JSON settings export/import. All theme controls live cleanly under one top-level <strong>Theme Options</strong> Customizer panel.
            </p>
          </section>

          <section>
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-1.5">
              3. Standard Ecosystem, Native Recent Posts &amp; My Default Stack
            </h3>
            <p>
              <strong>WooCommerce</strong>, <strong>LearnDash 3.0</strong>, <strong>SlideStudio Pro</strong>, <strong>FormaForge</strong>, <strong>Native WordPress Recent Posts Grid</strong> (<code className="font-mono text-xs">WP_Query</code>), and all page-builder bridges (<strong>Elementor Pro</strong>, <strong>Bricks / Beaver Builder / Divi</strong>, <strong>Kadence / GeneratePress / Astra</strong> hooks) are standard out of the box. Save your favorite plugin URLs, header heights, and logo preferences in <strong>My Default Stack</strong> (local + Cloud Sync) to apply across future themes in one click.
            </p>
          </section>

          <section>
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-1.5">
              4. WordPress-Style Mega Menu Builder, Monogram Logo &amp; Export ZIP
            </h3>
            <p>
              Multi-column <strong>Mega Menus</strong> are automatically enabled and built from your current site pages (<strong>Home</strong>, <strong>Blog</strong>, <strong>Shop</strong>, <strong>Courses</strong>, <strong>Contact Us</strong>). Drag, indent, or add pages, custom links, icons, badges, featured images, promo cards, and live embedded widgets in <strong>Wizard Step 4</strong> or <strong>CSS &amp; Tokens &rarr; WordPress Mega Menu Builder</strong>—and keep editing them natively inside WordPress <strong>Appearance &rarr; Menus</strong> and <strong>Appearance &rarr; Widgets</strong> (<code className="font-mono text-xs">mega-menu-1..4</code>). Pair with the rounded <strong>Monogram Logo Placeholder</strong> (or styled <strong>Text Only</strong> fallback) and fixed scroll-reactive header heights, then click <strong>Export Theme ZIP</strong>.
            </p>
          </section>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
          >
            Close Guide
          </button>
        </div>
      </div>
    </div>
  );
}
