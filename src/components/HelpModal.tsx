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
              Every exported theme ships in <strong>Hybrid PHP mode</strong> with the <strong>Full-Width Hero Slider</strong> layout set as the default so WordPress loads <strong>front-page.php</strong> for the Homepage. Only <code className="font-mono text-xs">front-page.php</code> displays the edge-to-edge full-width <strong>SlideStudio Pro</strong> hero slider placeholder stage—automatically handing off to any slider block placed in <strong>Appearance &rarr; Widgets &rarr; Homepage Full-Width Hero Slider</strong> (<code className="font-mono text-xs">homepage-hero</code>) or live <code className="font-mono text-xs">[slidestudio_pro id=&quot;hero&quot;]</code> output once SlideStudio Pro is activated—while <strong>Blog</strong>, <strong>Contact Us</strong>, and all standard pages render the identical header, navigation, footer, and clean unified <strong>Page Title Band</strong>.
            </p>
          </section>

          <section>
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-1.5">
              2. 100% Widget-Driven Header &amp; Footer + Dynamic Copyright Shortcodes
            </h3>
            <p>
              Both <code className="font-mono text-xs">header.php</code> and <code className="font-mono text-xs">footer.php</code> render strictly through registered WordPress widget areas (<code className="font-mono text-xs">header-top-row</code>, <code className="font-mono text-xs">header-left</code>, <code className="font-mono text-xs">header-center</code>, <code className="font-mono text-xs">header-right</code>, <code className="font-mono text-xs">header-bottom-row</code>, <code className="font-mono text-xs">footer-top-row</code>, and <code className="font-mono text-xs">footer-1..footer-N</code>) with zero hardcoded template fallback HTML. Default header and footer widgets—including a <strong>Dynamic Copyright &amp; Date</strong> Block widget inside Footer Column 1 using <code className="font-mono text-xs">[pf_year]</code>, <code className="font-mono text-xs">[pf_date]</code>, <code className="font-mono text-xs">[pf_site_name]</code>, and <code className="font-mono text-xs">[pf_copyright]</code>—are automatically seeded into empty zones on theme activation and can be re-seeded anytime from <strong>Appearance &rarr; Theme Setup</strong>.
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
              4. Native WordPress Navigation, Preview-Free Widgets &amp; Export ZIP
            </h3>
            <p>
              On theme activation, <strong>Header Right Zone</strong> (<code className="font-mono text-xs">header-right</code>) is seeded with a <code className="font-mono text-xs">[pf_primary_nav]</code> Block widget that renders clean native WordPress navigation (<code className="font-mono text-xs">wp_nav_menu</code>) with standard multi-level dropdowns and a responsive mobile drawer on the live site, while displaying a compact placeholder inside <strong>Appearance &rarr; Widgets</strong> so the Widgets editor stays uncluttered. Manage links under <strong>Appearance &rarr; Menus</strong> and download a ready-to-upload theme archive anytime with <strong>Export Theme ZIP</strong>.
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
