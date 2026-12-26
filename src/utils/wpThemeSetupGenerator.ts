import type { WordPressThemeBlueprint } from '../types/theme';
import { resolveEffectiveMegaMenu, resolveMegaMenuMobileSettings } from './megaMenu';
import {
  escapePhpSingleQuoted,
  resolveBrandLogoConfig,
  resolveHeaderHeightConfig,
  resolveKadenceConfig,
  resolveRecentPostsConfig,
  sanitizeVersion,
} from './sanitizers';

/**
 * Generates inc/theme-setup.php — a unified 3-step WordPress Admin launch screen
 * under Appearance -> Theme Setup combining:
 *   Step 1: One-click Companion Plugin Installer (embeds inc/plugin-installer.php)
 *   Step 2: Non-destructive Starter Pages, Menus, Widgets & Sample Posts seeder
 *   Step 3: Customizer Theme Options deep-links + Allowlisted JSON Settings Export/Import
 *
 * Security: Strict nonce verification, edit_theme_options capability checks,
 * 64 KB JSON import cap, and per-field allowlisted theme_mod sanitization.
 */
export function buildThemeSetupPhp(
  bp: WordPressThemeBlueprint,
  fn: string,
  slug: string,
): string {
  const safeThemeName = escapePhpSingleQuoted(bp.themeName);
  const safeVersion = escapePhpSingleQuoted(sanitizeVersion(bp.version, '1.0.0'));
  const headerCfg = resolveHeaderHeightConfig(bp.chrome);
  const brandLogoCfg = resolveBrandLogoConfig(bp.chrome);
  const k = resolveKadenceConfig(bp.ecosystem);
  const rp = resolveRecentPostsConfig(bp.recentPostsConfig);
  const mega = resolveEffectiveMegaMenu(bp);
  const megaMobile = resolveMegaMenuMobileSettings(mega);

  return `<?php
/**
 * Unified Theme Setup Launch Page (Appearance -> Theme Setup).
 *
 * Guides site owners through a 3-step setup flow right after activation:
 *   1. Install & Activate Companion Plugins (one-click AJAX installer)
 *   2. Setup Starter Pages, Menus, Widgets & Sample Posts (idempotent, non-destructive)
 *   3. Brand Polish (Customizer Theme Options) & 1-Click JSON Settings Export/Import
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! function_exists( '${fn}_get_transferable_theme_mod_schema' ) ) {
	/**
	 * Explicit allowlist of theme-owned Customizer theme_mods permitted in JSON export/import.
	 *
	 * @return array<string, array<string, mixed>>
	 */
	function ${fn}_get_transferable_theme_mod_schema() {
		return array(
			'${fn}_primary_color'          => array( 'type' => 'hex', 'default' => '${escapePhpSingleQuoted(bp.colors.primary)}' ),
			'${fn}_accent_color'           => array( 'type' => 'hex', 'default' => '${escapePhpSingleQuoted(bp.colors.accent)}' ),
			'${fn}_dark_mode_strategy'     => array( 'type' => 'enum', 'values' => array( 'off', 'auto', 'default-dark' ), 'default' => '${escapePhpSingleQuoted(bp.darkMode.strategy)}' ),
			'${fn}_container_width'        => array( 'type' => 'int', 'min' => 960, 'max' => 1600, 'default' => ${bp.typography.containerMaxPx} ),
			'${fn}_sidebar_layout'         => array( 'type' => 'enum', 'values' => array( 'no-sidebar', 'right-sidebar', 'left-sidebar' ), 'default' => '${escapePhpSingleQuoted(k.defaultSidebarLayout)}' ),
			'${fn}_content_container'      => array( 'type' => 'enum', 'values' => array( 'normal', 'narrow', 'full-width' ), 'default' => '${escapePhpSingleQuoted(k.contentContainerMode)}' ),
			'${fn}_logo_display_mode'      => array( 'type' => 'enum', 'values' => array( 'logo-or-placeholder', 'text-only' ), 'default' => '${brandLogoCfg.logoDisplayMode}' ),
			'${fn}_show_site_tagline'      => array( 'type' => 'bool', 'default' => ${brandLogoCfg.showSiteTagline ? 'true' : 'false'} ),
			'${fn}_header_height_desktop'  => array( 'type' => 'int', 'min' => 56, 'max' => 140, 'default' => ${headerCfg.desktopHeightPx} ),
			'${fn}_header_height_mobile'   => array( 'type' => 'int', 'min' => 48, 'max' => 96, 'default' => ${headerCfg.mobileHeightPx} ),
			'${fn}_header_scroll_behavior' => array( 'type' => 'enum', 'values' => array( 'none', 'shrink', 'hide-on-scroll' ), 'default' => '${headerCfg.scrollBehavior}' ),
			'${fn}_header_shrink_height'   => array( 'type' => 'int', 'min' => 44, 'max' => 110, 'default' => ${headerCfg.shrinkHeightPx} ),
			'${fn}_recent_posts_enabled'   => array( 'type' => 'bool', 'default' => ${rp.enabled ? 'true' : 'false'} ),
			'${fn}_recent_posts_columns'   => array( 'type' => 'int', 'min' => 2, 'max' => 4, 'default' => ${rp.columns} ),
			'${fn}_recent_posts_count'     => array( 'type' => 'int', 'min' => 2, 'max' => 12, 'default' => ${rp.postCount} ),
			'${fn}_footer_top_row'         => array( 'type' => 'bool', 'default' => ${k.footerRows.topRowEnabled ? 'true' : 'false'} ),
			'${fn}_footer_middle_row'      => array( 'type' => 'bool', 'default' => ${k.footerRows.middleRowEnabled ? 'true' : 'false'} ),
			'${fn}_footer_bottom_row'      => array( 'type' => 'bool', 'default' => ${k.footerRows.bottomRowEnabled ? 'true' : 'false'} ),
			'${fn}_footer_tagline'         => array( 'type' => 'text', 'max' => 160, 'default' => '${escapePhpSingleQuoted(bp.footerTagline)}' ),
			'${fn}_mega_menu_enabled'      => array( 'type' => 'bool', 'default' => ${mega.enabled ? 'true' : 'false'} ),
			'${fn}_mega_menu_trigger'      => array( 'type' => 'enum', 'values' => array( 'hover-click', 'click' ), 'default' => '${mega.triggerMode}' ),
			'${fn}_mega_mobile_breakpoint' => array( 'type' => 'int', 'min' => 600, 'max' => 1280, 'default' => ${megaMobile.mobileBreakpointPx} ),
			'${fn}_mega_mobile_widgets'    => array( 'type' => 'bool', 'default' => ${megaMobile.showWidgetsOnMobile ? 'true' : 'false'} ),
			'${fn}_mega_mobile_promos'     => array( 'type' => 'bool', 'default' => ${megaMobile.showPromoCardsOnMobile ? 'true' : 'false'} ),
		);
	}
}

if ( ! function_exists( '${fn}_register_theme_setup_page' ) ) {
	/**
	 * Register unified Appearance -> Theme Setup launch dashboard.
	 */
	function ${fn}_register_theme_setup_page() {
		add_theme_page(
			__( 'Theme Setup', '${slug}' ),
			__( 'Theme Setup', '${slug}' ),
			'edit_theme_options',
			'${slug}-theme-setup',
			'${fn}_render_theme_setup_page'
		);
	}
}
add_action( 'admin_menu', '${fn}_register_theme_setup_page', 9 );

if ( ! function_exists( '${fn}_render_theme_setup_page' ) ) {
	/**
	 * Render the 3-step Theme Setup launch page inside WordPress Admin.
	 */
	function ${fn}_render_theme_setup_page() {
		if ( ! current_user_can( 'edit_theme_options' ) ) {
			wp_die( esc_html__( 'You do not have permission to configure theme options.', '${slug}' ) );
		}

		$starter_status = function_exists( '${fn}_get_starter_setup_status' )
			? ${fn}_get_starter_setup_status()
			: array(
				'pages_ready'   => false,
				'menus_ready'   => false,
				'hero_ready'    => false,
				'footer_ready'  => false,
				'posts_ready'   => false,
				'all_ready'     => false,
			);

		$plugins_ready = true;
		if ( function_exists( '${fn}_get_recommended_plugins' ) && function_exists( '${fn}_get_plugin_status_info' ) ) {
			foreach ( ${fn}_get_recommended_plugins() as $plugin ) {
				$info = ${fn}_get_plugin_status_info( $plugin );
				if ( 'active' !== $info['state'] ) {
					$plugins_ready = false;
					break;
				}
			}
		}

		$logo_ready       = has_custom_logo();
		$completed_steps  = ( $plugins_ready ? 1 : 0 ) + ( ! empty( $starter_status['all_ready'] ) ? 1 : 0 ) + ( $logo_ready ? 1 : 0 );
		$setup_nonce      = wp_create_nonce( '${fn}_theme_setup' );
		$export_url       = wp_nonce_url( admin_url( 'admin-post.php?action=${fn}_export_settings' ), '${fn}_export_settings' );
		$customizer_panel = admin_url( 'customize.php?autofocus[panel]=${fn}_theme_options' );
		$customizer_logo  = admin_url( 'customize.php?autofocus[control]=custom_logo' );
		$widgets_url      = admin_url( 'widgets.php' );
		$menus_url        = admin_url( 'nav-menus.php' );
		?>
		<div class="wrap" style="max-width:960px;">
			<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin:12px 0 20px;">
				<div>
					<h1 style="margin:0 0 4px;padding:0;font-size:24px;color:#0F172A;">
						<?php
						printf(
							/* translators: %s: theme name */
							esc_html__( '%s — Theme Setup', '${slug}' ),
							'${safeThemeName}'
						);
						?>
					</h1>
					<p style="margin:0;color:#475569;font-size:13px;">
						<?php esc_html_e( 'Complete these three streamlined steps to get your site live quickly without touching code.', '${slug}' ); ?>
					</p>
				</div>
				<div style="font-size:12px;font-weight:600;color:#1E40AF;background:#EFF6FF;border:1px solid #BFDBFE;padding:6px 12px;border-radius:8px;">
					<?php
					printf(
						/* translators: 1: completed count, 2: total count */
						esc_html__( 'Progress: %1$d of %2$d steps ready', '${slug}' ),
						absint( $completed_steps ),
						3
					);
					?>
				</div>
			</div>

			<!-- Step 1: Companion Plugins -->
			<section style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:10px;padding:20px;margin-bottom:18px;">
				<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;">
					<h2 style="margin:0;font-size:16px;color:#0F172A;">
						<?php esc_html_e( 'Step 1 — Companion Plugins', '${slug}' ); ?>
					</h2>
					<span style="font-size:12px;font-weight:600;color:<?php echo $plugins_ready ? '#059669' : '#B45309'; ?>;">
						<?php echo $plugins_ready ? esc_html__( 'Active', '${slug}' ) : esc_html__( 'Action Recommended', '${slug}' ); ?>
					</span>
				</div>
				<?php if ( function_exists( '${fn}_render_plugin_installer_markup' ) && ! empty( ${fn}_get_recommended_plugins() ) ) : ?>
					<?php ${fn}_render_plugin_installer_markup( false ); ?>
				<?php else : ?>
					<p style="margin:0;color:#475569;font-size:13px;">
						<?php esc_html_e( 'No companion plugins are required for this theme build. WooCommerce, LearnDash, and standard page builder integrations activate automatically whenever those plugins are installed.', '${slug}' ); ?>
					</p>
				<?php endif; ?>
			</section>

			<!-- Step 2: Starter Pages, Menus, Widgets & Sample Posts -->
			<section id="${fn}-starter-step" data-nonce="<?php echo esc_attr( $setup_nonce ); ?>" style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:10px;padding:20px;margin-bottom:18px;">
				<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;">
					<div>
						<h2 style="margin:0 0 4px;font-size:16px;color:#0F172A;">
							<?php esc_html_e( 'Step 2 — Starter Pages, Menus & Widgets', '${slug}' ); ?>
						</h2>
						<p style="margin:0;color:#475569;font-size:13px;">
							<?php esc_html_e( 'Fresh sites are seeded automatically on activation. Run this button anytime to populate any missing starter pages, navigation menus, empty Hero/Footer widget areas, or sample blog posts without overwriting existing content.', '${slug}' ); ?>
						</p>
					</div>
					<button type="button" id="${fn}-run-starter-btn" class="button button-primary">
						<?php esc_html_e( 'Setup Pages, Menus & Starter Widgets', '${slug}' ); ?>
					</button>
				</div>

				<div id="${fn}-starter-live" aria-live="polite" style="display:none;margin:0 0 12px;font-size:12px;font-weight:500;"></div>

				<ul style="margin:0;padding:0;list-style:none;border-top:1px solid #F1F5F9;">
					<li style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #F1F5F9;font-size:13px;">
						<span><?php esc_html_e( 'Starter Pages (Home, Blog, Contact Us) & Static Front Page Reading Settings', '${slug}' ); ?></span>
						<strong class="pf-st-flag" data-key="pages_ready" style="color:<?php echo ! empty( $starter_status['pages_ready'] ) ? '#059669' : '#64748B'; ?>;">
							<?php echo ! empty( $starter_status['pages_ready'] ) ? '&#10003; ' . esc_html__( 'Ready', '${slug}' ) : esc_html__( 'Pending', '${slug}' ); ?>
						</strong>
					</li>
					<li style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #F1F5F9;font-size:13px;">
						<span><?php esc_html_e( 'Primary Mega Menu (Auto-Built from Current Pages) & Footer Navigation', '${slug}' ); ?></span>
						<strong class="pf-st-flag" data-key="menus_ready" style="color:<?php echo ! empty( $starter_status['menus_ready'] ) ? '#059669' : '#64748B'; ?>;">
							<?php echo ! empty( $starter_status['menus_ready'] ) ? '&#10003; ' . esc_html__( 'Assigned', '${slug}' ) : esc_html__( 'Pending', '${slug}' ); ?>
						</strong>
					</li>
					<li style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #F1F5F9;font-size:13px;">
						<span><?php esc_html_e( 'Homepage Full-Width Hero Slider Widget Area (homepage-hero)', '${slug}' ); ?></span>
						<strong class="pf-st-flag" data-key="hero_ready" style="color:<?php echo ! empty( $starter_status['hero_ready'] ) ? '#059669' : '#64748B'; ?>;">
							<?php echo ! empty( $starter_status['hero_ready'] ) ? '&#10003; ' . esc_html__( 'Populated', '${slug}' ) : esc_html__( 'Empty', '${slug}' ); ?>
						</strong>
					</li>
					<li style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #F1F5F9;font-size:13px;">
						<span><?php esc_html_e( 'Footer Widget Columns (footer-1 .. footer-N)', '${slug}' ); ?></span>
						<strong class="pf-st-flag" data-key="footer_ready" style="color:<?php echo ! empty( $starter_status['footer_ready'] ) ? '#059669' : '#64748B'; ?>;">
							<?php echo ! empty( $starter_status['footer_ready'] ) ? '&#10003; ' . esc_html__( 'Populated', '${slug}' ) : esc_html__( 'Empty', '${slug}' ); ?>
						</strong>
					</li>
					<li style="display:flex;justify-content:space-between;padding:8px 0;font-size:13px;">
						<span><?php esc_html_e( 'Homepage Recent Posts Grid (Published Blog Posts)', '${slug}' ); ?></span>
						<strong class="pf-st-flag" data-key="posts_ready" style="color:<?php echo ! empty( $starter_status['posts_ready'] ) ? '#059669' : '#64748B'; ?>;">
							<?php echo ! empty( $starter_status['posts_ready'] ) ? '&#10003; ' . esc_html__( 'Ready', '${slug}' ) : esc_html__( 'No posts yet', '${slug}' ); ?>
						</strong>
					</li>
				</ul>
			</section>

			<!-- Step 3: Brand Polish & JSON Settings Export/Import -->
			<section style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:10px;padding:20px;">
				<h2 style="margin:0 0 6px;font-size:16px;color:#0F172A;">
					<?php esc_html_e( 'Step 3 — Customize & Transfer Settings', '${slug}' ); ?>
				</h2>
				<p style="margin:0 0 14px;color:#475569;font-size:13px;">
					<?php esc_html_e( 'All theme controls are consolidated under Appearance -> Customize -> Theme Options. You can also export or import your Customizer settings across staging and production sites.', '${slug}' ); ?>
				</p>

				<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:18px;">
					<a class="button button-primary" href="<?php echo esc_url( $customizer_panel ); ?>">
						<?php esc_html_e( 'Open Theme Options (Customizer)', '${slug}' ); ?>
					</a>
					<a class="button button-secondary" href="<?php echo esc_url( $customizer_logo ); ?>">
						<?php esc_html_e( 'Upload Site Logo', '${slug}' ); ?>
					</a>
					<a class="button button-secondary" href="<?php echo esc_url( $widgets_url ); ?>">
						<?php esc_html_e( 'Edit Widgets & Mega Menu Areas', '${slug}' ); ?>
					</a>
					<a class="button button-secondary" href="<?php echo esc_url( $menus_url ); ?>">
						<?php esc_html_e( 'Edit Mega Menu (Appearance -> Menus)', '${slug}' ); ?>
					</a>
				</div>

				<div style="border-top:1px solid #E2E8F0;padding-top:14px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">
					<div>
						<strong style="display:block;font-size:13px;color:#0F172A;margin-bottom:2px;">
							<?php esc_html_e( 'Export / Import Theme Settings (.json)', '${slug}' ); ?>
						</strong>
						<span style="font-size:12px;color:#64748B;">
							<?php esc_html_e( 'Transfers colors, header heights, scroll behavior, layout, and Recent Posts grid settings safely.', '${slug}' ); ?>
						</span>
					</div>
					<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
						<a class="button button-secondary" href="<?php echo esc_url( $export_url ); ?>">
							<?php esc_html_e( 'Export Settings (.json)', '${slug}' ); ?>
						</a>
						<input type="file" id="${fn}-import-file" accept="application/json,.json" style="max-width:210px;font-size:12px;" />
						<button type="button" id="${fn}-import-btn" class="button button-secondary" data-nonce="<?php echo esc_attr( $setup_nonce ); ?>">
							<?php esc_html_e( 'Import Settings', '${slug}' ); ?>
						</button>
					</div>
				</div>
				<div id="${fn}-import-live" aria-live="polite" style="display:none;margin-top:10px;font-size:12px;font-weight:500;"></div>
			</section>

			<?php
			if ( function_exists( '${fn}_render_theme_updater_card' ) ) {
				${fn}_render_theme_updater_card();
			}
			?>
		</div>

		<script>
		(function() {
			if (typeof ajaxurl === 'undefined') return;

			var starterStep = document.getElementById('${fn}-starter-step');
			var starterBtn = document.getElementById('${fn}-run-starter-btn');
			var starterLive = document.getElementById('${fn}-starter-live');

			if (starterBtn && starterStep) {
				starterBtn.addEventListener('click', function() {
					var nonce = starterStep.getAttribute('data-nonce') || '';
					starterBtn.disabled = true;
					starterBtn.textContent = 'Running Setup...';
					if (starterLive) {
						starterLive.style.display = 'block';
						starterLive.style.color = '#1E40AF';
						starterLive.textContent = 'Checking starter pages, menus, widgets, and sample posts...';
					}

					var fd = new FormData();
					fd.append('action', '${fn}_run_starter_setup');
					fd.append('nonce', nonce);

					fetch(ajaxurl, { method: 'POST', credentials: 'same-origin', body: fd })
						.then(function(r) { return r.json(); })
						.then(function(payload) {
							starterBtn.disabled = false;
							starterBtn.textContent = 'Setup Pages, Menus & Starter Widgets';
							if (!payload || !payload.success) {
								if (starterLive) {
									starterLive.style.color = '#B91C1C';
									starterLive.textContent = (payload && payload.data && payload.data.message) || 'Could not complete starter setup.';
								}
								return;
							}
							var status = (payload.data && payload.data.status) || {};
							starterStep.querySelectorAll('.pf-st-flag').forEach(function(el) {
								var key = el.getAttribute('data-key');
								if (key && status[key]) {
									el.style.color = '#059669';
									el.textContent = '\u2713 Ready';
								}
							});
							if (starterLive) {
								starterLive.style.color = '#059669';
								starterLive.textContent = (payload.data && payload.data.message) || 'Starter pages, menus, and widgets are ready.';
							}
						})
						.catch(function() {
							starterBtn.disabled = false;
							starterBtn.textContent = 'Setup Pages, Menus & Starter Widgets';
							if (starterLive) {
								starterLive.style.color = '#B91C1C';
								starterLive.textContent = 'Network error communicating with WordPress Admin.';
							}
						});
				});
			}

			var importBtn = document.getElementById('${fn}-import-btn');
			var importFile = document.getElementById('${fn}-import-file');
			var importLive = document.getElementById('${fn}-import-live');

			if (importBtn && importFile) {
				importBtn.addEventListener('click', function() {
					var file = importFile.files && importFile.files[0];
					if (!file) {
						if (importLive) {
							importLive.style.display = 'block';
							importLive.style.color = '#B45309';
							importLive.textContent = 'Select a theme settings .json file first.';
						}
						return;
					}
					if (file.size > 65536) {
						if (importLive) {
							importLive.style.display = 'block';
							importLive.style.color = '#B91C1C';
							importLive.textContent = 'Settings file is too large (max 64 KB).';
						}
						return;
					}

					var reader = new FileReader();
					reader.onload = function() {
						importBtn.disabled = true;
						importBtn.textContent = 'Importing...';
						var fd = new FormData();
						fd.append('action', '${fn}_import_settings');
						fd.append('nonce', importBtn.getAttribute('data-nonce') || '');
						fd.append('settings_json', String(reader.result || ''));

						fetch(ajaxurl, { method: 'POST', credentials: 'same-origin', body: fd })
							.then(function(r) { return r.json(); })
							.then(function(payload) {
								importBtn.disabled = false;
								importBtn.textContent = 'Import Settings';
								if (importLive) {
									importLive.style.display = 'block';
									importLive.style.color = (payload && payload.success) ? '#059669' : '#B91C1C';
									importLive.textContent = (payload && payload.data && payload.data.message) || 'Import completed.';
								}
							})
							.catch(function() {
								importBtn.disabled = false;
								importBtn.textContent = 'Import Settings';
								if (importLive) {
									importLive.style.display = 'block';
									importLive.style.color = '#B91C1C';
									importLive.textContent = 'Network error while importing theme settings.';
								}
							});
					};
					reader.readAsText(file);
				});
			}
		})();
		</script>
		<?php
	}
}

if ( ! function_exists( '${fn}_ajax_run_starter_setup' ) ) {
	/**
	 * Verified AJAX handler to run idempotent starter pages, menus, widgets & posts setup.
	 */
	function ${fn}_ajax_run_starter_setup() {
		check_ajax_referer( '${fn}_theme_setup', 'nonce' );

		if ( ! current_user_can( 'edit_theme_options' ) ) {
			wp_send_json_error( array( 'message' => __( 'Insufficient permissions to run theme setup.', '${slug}' ) ), 403 );
		}

		if ( function_exists( '${fn}_run_full_starter_setup' ) ) {
			${fn}_run_full_starter_setup( true );
		}

		$status = function_exists( '${fn}_get_starter_setup_status' )
			? ${fn}_get_starter_setup_status()
			: array();

		wp_send_json_success(
			array(
				'status'  => $status,
				'message' => __( 'Starter pages, navigation menus, empty Hero/Footer widgets, and sample posts are ready.', '${slug}' ),
			)
		);
	}
}
add_action( 'wp_ajax_${fn}_run_starter_setup', '${fn}_ajax_run_starter_setup' );

if ( ! function_exists( '${fn}_handle_export_settings' ) ) {
	/**
	 * Export allowlisted theme-owned Customizer theme_mods as a portable JSON file.
	 */
	function ${fn}_handle_export_settings() {
		if ( ! current_user_can( 'edit_theme_options' ) ) {
			wp_die( esc_html__( 'You do not have permission to export theme settings.', '${slug}' ) );
		}
		check_admin_referer( '${fn}_export_settings' );

		$schema = ${fn}_get_transferable_theme_mod_schema();
		$mods   = array();

		foreach ( $schema as $key => $rule ) {
			$mods[ $key ] = get_theme_mod( $key, $rule['default'] );
		}

		$payload = array(
			'theme'      => '${slug}',
			'version'    => '${safeVersion}',
			'exportedAt' => gmdate( 'c' ),
			'theme_mods' => $mods,
		);

		nocache_headers();
		header( 'Content-Type: application/json; charset=utf-8' );
		header( 'Content-Disposition: attachment; filename="${slug}-settings.json"' );
		header( 'X-Content-Type-Options: nosniff' );
		echo wp_json_encode( $payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES );
		exit;
	}
}
add_action( 'admin_post_${fn}_export_settings', '${fn}_handle_export_settings' );

if ( ! function_exists( '${fn}_ajax_import_settings' ) ) {
	/**
	 * Import allowlisted theme-owned Customizer theme_mods from an uploaded JSON file.
	 */
	function ${fn}_ajax_import_settings() {
		check_ajax_referer( '${fn}_theme_setup', 'nonce' );

		if ( ! current_user_can( 'edit_theme_options' ) ) {
			wp_send_json_error( array( 'message' => __( 'Insufficient permissions to import theme settings.', '${slug}' ) ), 403 );
		}

		$raw_json = isset( $_POST['settings_json'] ) ? (string) wp_unslash( $_POST['settings_json'] ) : '';
		if ( '' === trim( $raw_json ) || strlen( $raw_json ) > 65536 ) {
			wp_send_json_error( array( 'message' => __( 'Settings JSON is missing or exceeds the 64 KB size limit.', '${slug}' ) ), 400 );
		}

		$decoded = json_decode( $raw_json, true );
		if ( ! is_array( $decoded ) || ! isset( $decoded['theme_mods'] ) || ! is_array( $decoded['theme_mods'] ) ) {
			wp_send_json_error( array( 'message' => __( 'Invalid settings file format. Export a JSON file from Theme Setup first.', '${slug}' ) ), 400 );
		}

		$schema   = ${fn}_get_transferable_theme_mod_schema();
		$incoming = $decoded['theme_mods'];
		$applied  = 0;

		foreach ( $schema as $key => $rule ) {
			if ( ! array_key_exists( $key, $incoming ) ) {
				continue;
			}
			$val = $incoming[ $key ];

			if ( 'hex' === $rule['type'] ) {
				$clean = sanitize_hex_color( (string) $val );
				if ( $clean ) {
					set_theme_mod( $key, $clean );
					$applied++;
				}
			} elseif ( 'int' === $rule['type'] ) {
				$num = absint( $val );
				$num = max( absint( $rule['min'] ), min( absint( $rule['max'] ), $num ) );
				set_theme_mod( $key, $num );
				$applied++;
			} elseif ( 'bool' === $rule['type'] ) {
				set_theme_mod( $key, (bool) $val );
				$applied++;
			} elseif ( 'enum' === $rule['type'] ) {
				$str = sanitize_key( (string) $val );
				if ( in_array( $str, $rule['values'], true ) ) {
					set_theme_mod( $key, $str );
					$applied++;
				}
			} elseif ( 'text' === $rule['type'] ) {
				$str = sanitize_text_field( (string) $val );
				$max = isset( $rule['max'] ) ? absint( $rule['max'] ) : 160;
				set_theme_mod( $key, substr( $str, 0, $max ) );
				$applied++;
			}
		}

		if ( 0 === $applied ) {
			wp_send_json_error( array( 'message' => __( 'No recognized settings were found in this JSON file.', '${slug}' ) ), 400 );
		}

		wp_send_json_success(
			array(
				'applied' => $applied,
				'message' => sprintf(
					/* translators: %d: number of settings imported */
					__( 'Imported %d theme settings cleanly. Visit Customize -> Theme Options to review.', '${slug}' ),
					$applied
				),
			)
		);
	}
}
add_action( 'wp_ajax_${fn}_import_settings', '${fn}_ajax_import_settings' );
`;
}
