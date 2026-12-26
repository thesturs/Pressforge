import JSZip from 'jszip';
import type {
  BundledPluginZipAsset,
  ManagedPluginEntry,
  WordPressThemeBlueprint,
} from '../types/theme';
import {
  escapePhpSingleQuoted,
  normalizePluginPackageUrl,
  resolvePluginInstallerConfig,
  sanitizePluginFilePath,
  sanitizeSlug,
} from './sanitizers';

export const MAX_PLUGIN_ZIP_BYTES = 25 * 1024 * 1024; // 25 MB per bundled plugin ZIP

export function getBundledPluginZipRelativePath(slug: string): string {
  const safeSlug = sanitizeSlug(slug, 'custom-plugin');
  return `inc/plugins/${safeSlug}.zip`;
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export interface InspectedPluginZipResult {
  asset: BundledPluginZipAsset;
  detectedName?: string;
  detectedSlug?: string;
  detectedPluginFile?: string;
}

/**
 * Validate a locally uploaded WordPress plugin ZIP archive in-browser and
 * auto-detect its WordPress plugin folder slug, main PHP file, and Plugin Name header.
 */
export async function inspectUploadedPluginZip(
  file: File,
  pluginId: string,
  fallbackSlug: string,
): Promise<InspectedPluginZipResult> {
  const lowerName = (file.name || '').toLowerCase();
  if (!lowerName.endsWith('.zip')) {
    throw new Error('Please select a valid WordPress plugin .zip file.');
  }
  if (file.size <= 22) {
    throw new Error('This ZIP file appears to be empty or corrupted.');
  }
  if (file.size > MAX_PLUGIN_ZIP_BYTES) {
    throw new Error(
      `Plugin ZIP exceeds the ${Math.round(MAX_PLUGIN_ZIP_BYTES / (1024 * 1024))} MB limit. Use a GitHub or direct HTTPS ZIP URL for larger packages.`,
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  // Verify ZIP local file header magic bytes (PK\x03\x04)
  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new Error('The selected file is not a valid ZIP archive.');
  }

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(bytes);
  } catch {
    throw new Error('Could not read this ZIP archive. Please export a standard ZIP file.');
  }

  const entries = Object.values(zip.files).filter(
    (entry) =>
      !entry.dir &&
      !entry.name.startsWith('__MACOSX/') &&
      !entry.name.includes('../') &&
      !entry.name.startsWith('/'),
  );

  if (entries.length === 0) {
    throw new Error('This ZIP archive contains no plugin files.');
  }

  let detectedName: string | undefined;
  let detectedSlug: string | undefined;
  let detectedPluginFile: string | undefined;

  // Inspect root-level or single-folder-level PHP files for standard WordPress "Plugin Name:" header
  const phpCandidates = entries
    .filter((entry) => {
      if (!entry.name.toLowerCase().endsWith('.php')) return false;
      const parts = entry.name.split('/').filter(Boolean);
      return parts.length === 1 || parts.length === 2;
    })
    .sort((a, b) => a.name.split('/').length - b.name.split('/').length);

  for (const candidate of phpCandidates.slice(0, 12)) {
    try {
      const content = await candidate.async('string');
      const headerChunk = content.slice(0, 8192);
      const nameMatch = headerChunk.match(/^\s*(?:\*\s*)?Plugin\s+Name\s*:\s*(.+)$/im);
      if (nameMatch?.[1]) {
        detectedName = nameMatch[1].trim().replace(/\*\//g, '').slice(0, 64);
        const parts = candidate.name.split('/').filter(Boolean);
        if (parts.length === 2) {
          detectedSlug = sanitizeSlug(parts[0], fallbackSlug);
          detectedPluginFile = sanitizePluginFilePath(candidate.name, detectedSlug);
        } else {
          detectedSlug = sanitizeSlug(
            parts[0].replace(/\.php$/i, ''),
            fallbackSlug,
          );
          detectedPluginFile = sanitizePluginFilePath(
            `${detectedSlug}/${parts[0]}`,
            detectedSlug,
          );
        }
        break;
      }
    } catch {
      // Skip unreadable file entries
    }
  }

  const effectiveSlug = sanitizeSlug(fallbackSlug || detectedSlug || file.name.replace(/\.zip$/i, ''), 'custom-plugin');
  const safeFileName = (file.name || `${effectiveSlug}.zip`)
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .slice(0, 80);

  return {
    asset: {
      pluginId,
      slug: effectiveSlug,
      relativePath: getBundledPluginZipRelativePath(effectiveSlug),
      fileName: safeFileName,
      sizeBytes: bytes.byteLength,
      detectedPluginFile,
      bytes,
    },
    detectedName,
    detectedSlug,
    detectedPluginFile,
  };
}

export function getActiveInstallerPlugins(
  bp: WordPressThemeBlueprint,
): ManagedPluginEntry[] {
  const installer = resolvePluginInstallerConfig(bp.plugins);
  if (!installer.enabled) return [];
  return installer.plugins.filter((plugin) => plugin.enabled);
}

/**
 * Generates inc/plugin-installer.php — a native WordPress 6.7+ Admin notice
 * with one-click AJAX Install & Activate buttons, bulk Install All, Appearance
 * fallback screen, GitHub archive folder normalization, and strict capability/nonce guards.
 */
export function buildPluginInstallerPhp(
  bp: WordPressThemeBlueprint,
  fn: string,
  slug: string,
  bundledPluginAssets?: Record<string, BundledPluginZipAsset>,
): string {
  const activePlugins = getActiveInstallerPlugins(bp);
  const safeThemeName = escapePhpSingleQuoted(bp.themeName);

  const registryEntries = activePlugins
    .map((plugin) => {
      const safeSlug = sanitizeSlug(plugin.slug || plugin.name, 'custom-plugin');
      const safeName = escapePhpSingleQuoted(plugin.name);
      const safeDesc = escapePhpSingleQuoted(plugin.description || '');
      const safeFile = escapePhpSingleQuoted(sanitizePluginFilePath(plugin.pluginFile, safeSlug));

      const bundledAsset =
        bundledPluginAssets?.[plugin.id] ??
        Object.values(bundledPluginAssets ?? {}).find((a) => a.slug === safeSlug);

      const hasBundledZip = plugin.sourceType === 'bundled' && Boolean(bundledAsset);
      const urlCheck = normalizePluginPackageUrl(plugin.sourceUrl);
      const hasValidUrl =
        plugin.sourceType === 'url' && urlCheck.valid && Boolean(urlCheck.normalizedUrl);

      const resolvedSourceType = hasBundledZip ? 'bundled' : hasValidUrl ? 'url' : 'manual';
      const bundledZipPath = hasBundledZip
        ? escapePhpSingleQuoted(bundledAsset!.relativePath)
        : '';
      const downloadUrl = hasValidUrl ? escapePhpSingleQuoted(urlCheck.normalizedUrl) : '';

      return `\t\t\t'${escapePhpSingleQuoted(safeSlug)}' => array(
\t\t\t\t'name'         => '${safeName}',
\t\t\t\t'slug'         => '${escapePhpSingleQuoted(safeSlug)}',
\t\t\t\t'file'         => '${safeFile}',
\t\t\t\t'description'  => '${safeDesc}',
\t\t\t\t'required'     => ${plugin.required ? 'true' : 'false'},
\t\t\t\t'source_type'  => '${resolvedSourceType}',
\t\t\t\t'bundled_zip'  => '${bundledZipPath}',
\t\t\t\t'download_url' => '${downloadUrl}',
\t\t\t),`;
    })
    .join('\n');

  return `<?php
/**
 * Companion Plugin One-Click Installer & WP Admin Notice.
 *
 * Displays a dismissible WordPress Admin notice with inline one-click
 * Install & Activate buttons (and a bulk Install All action) for your
 * configured companion plugins, and embeds directly into Step 1 of
 * Appearance -> Theme Setup.
 *
 * Uses WordPress core Plugin_Upgrader with strict capability checks,
 * nonces, allowlist-only plugin resolution, and GitHub archive folder normalization.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! function_exists( '${fn}_get_recommended_plugins' ) ) {
	/**
	 * Return the allowlisted companion plugin registry configured in PressForge Studio.
	 *
	 * @return array<string, array<string, mixed>>
	 */
	function ${fn}_get_recommended_plugins() {
		$plugins = array(
${registryEntries}
		);

		return apply_filters( '${fn}_recommended_plugins', $plugins );
	}
}

if ( ! function_exists( '${fn}_resolve_installed_plugin_file' ) ) {
	/**
	 * Locate an installed plugin's relative bootstrap file even if its main PHP file
	 * differs slightly from the configured default inside the same folder slug.
	 *
	 * @param array<string, mixed> $plugin Plugin registry entry.
	 * @return string Relative plugin file path or empty string if not installed.
	 */
	function ${fn}_resolve_installed_plugin_file( $plugin ) {
		if ( ! function_exists( 'get_plugins' ) ) {
			require_once ABSPATH . 'wp-admin/includes/plugin.php';
		}

		$expected_file = isset( $plugin['file'] ) ? (string) $plugin['file'] : '';
		$expected_slug = isset( $plugin['slug'] ) ? sanitize_key( (string) $plugin['slug'] ) : '';
		$installed     = get_plugins();

		if ( $expected_file && isset( $installed[ $expected_file ] ) ) {
			return $expected_file;
		}

		if ( $expected_slug ) {
			foreach ( array_keys( $installed ) as $file_path ) {
				$folder = dirname( $file_path );
				if ( $folder === $expected_slug ) {
					return $file_path;
				}
			}
		}

		return '';
	}
}

if ( ! function_exists( '${fn}_get_plugin_status_info' ) ) {
	/**
	 * Inspect live installation & activation status for a registered companion plugin.
	 *
	 * @param array<string, mixed> $plugin Plugin registry entry.
	 * @return array<string, mixed>
	 */
	function ${fn}_get_plugin_status_info( $plugin ) {
		if ( ! function_exists( 'is_plugin_active' ) ) {
			require_once ABSPATH . 'wp-admin/includes/plugin.php';
		}

		$installed_file = ${fn}_resolve_installed_plugin_file( $plugin );
		$is_installed   = '' !== $installed_file;
		$is_active      = $is_installed && is_plugin_active( $installed_file );

		$source_type = isset( $plugin['source_type'] ) ? (string) $plugin['source_type'] : 'manual';
		$can_install = false;
		$source_note = __( 'Manual ZIP upload', '${slug}' );

		if ( 'bundled' === $source_type && ! empty( $plugin['bundled_zip'] ) ) {
			$zip_full = ${fn}_resolve_safe_bundled_zip( (string) $plugin['bundled_zip'] );
			if ( '' !== $zip_full ) {
				$can_install = true;
				$source_note = __( 'Bundled in theme', '${slug}' );
			}
		} elseif ( 'url' === $source_type && ! empty( $plugin['download_url'] ) ) {
			$url = esc_url_raw( (string) $plugin['download_url'], array( 'https' ) );
			if ( '' !== $url ) {
				$can_install = true;
				$source_note = ( false !== strpos( $url, 'github.com' ) )
					? __( 'GitHub ZIP', '${slug}' )
					: __( 'Remote HTTPS ZIP', '${slug}' );
			}
		}

		$state = $is_active ? 'active' : ( $is_installed ? 'inactive' : 'not_installed' );

		return array(
			'state'          => $state,
			'installed_file' => $installed_file,
			'can_install'    => $can_install,
			'source_note'    => $source_note,
		);
	}
}

if ( ! function_exists( '${fn}_resolve_safe_bundled_zip' ) ) {
	/**
	 * Verify a bundled plugin ZIP stays strictly confined inside the theme's inc/plugins/ directory.
	 *
	 * @param string $relative_path Relative path inside the theme.
	 * @return string Absolute verified file path, or empty string if invalid.
	 */
	function ${fn}_resolve_safe_bundled_zip( $relative_path ) {
		$clean_rel = ltrim( str_replace( '\\\\', '/', (string) $relative_path ), '/' );
		if ( '' === $clean_rel || false !== strpos( $clean_rel, '..' ) || '.zip' !== strtolower( substr( $clean_rel, -4 ) ) ) {
			return '';
		}

		$base_dir = realpath( get_template_directory() . '/inc/plugins' );
		if ( false === $base_dir ) {
			return '';
		}

		$resolved = realpath( get_template_directory() . '/' . $clean_rel );
		if ( false === $resolved || ! is_file( $resolved ) ) {
			return '';
		}

		$boundary = rtrim( $base_dir, DIRECTORY_SEPARATOR ) . DIRECTORY_SEPARATOR;
		if ( 0 !== strpos( $resolved, $boundary ) ) {
			return '';
		}

		return $resolved;
	}
}

if ( ! function_exists( '${fn}_get_notice_signature' ) ) {
	/**
	 * Build a stable hash of the active plugin roster so dismissing applies to the current list.
	 *
	 * @return string
	 */
	function ${fn}_get_notice_signature() {
		$plugins = ${fn}_get_recommended_plugins();
		return md5( wp_json_encode( array_keys( $plugins ) ) );
	}
}

if ( ! function_exists( '${fn}_render_plugin_installer_markup' ) ) {
	/**
	 * Render the interactive plugin list (shared by the WP Admin notice and Appearance fallback page).
	 *
	 * @param bool $is_notice True when rendered inside the dismissible admin_notices banner.
	 */
	function ${fn}_render_plugin_installer_markup( $is_notice = true ) {
		$plugins = ${fn}_get_recommended_plugins();
		if ( empty( $plugins ) ) {
			return;
		}

		$rows            = array();
		$actionable_keys = array();
		$pending_count   = 0;

		foreach ( $plugins as $key => $plugin ) {
			$status = ${fn}_get_plugin_status_info( $plugin );
			if ( $is_notice && 'active' === $status['state'] ) {
				continue;
			}
			if ( 'active' !== $status['state'] ) {
				$pending_count++;
				if ( 'inactive' === $status['state'] || $status['can_install'] ) {
					$actionable_keys[] = $key;
				}
			}
			$rows[ $key ] = array(
				'plugin' => $plugin,
				'status' => $status,
			);
		}

		if ( $is_notice && 0 === $pending_count ) {
			return;
		}

		$nonce      = wp_create_nonce( '${fn}_plugin_installer' );
		$upload_url = admin_url( 'plugin-install.php?tab=upload' );
		$setup_url  = admin_url( 'themes.php?page=${slug}-theme-setup' );
		$wrapper_id = $is_notice ? '${fn}-plugin-installer-notice' : '${fn}-plugin-installer-page';
		?>
		<div id="<?php echo esc_attr( $wrapper_id ); ?>" class="<?php echo $is_notice ? 'notice notice-info is-dismissible pf-plugin-installer-box' : 'pf-plugin-installer-box pf-plugin-installer-box--page'; ?>" data-nonce="<?php echo esc_attr( $nonce ); ?>" style="padding:14px 16px;border-left-color:#2563EB;">
			<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;">
				<div>
					<h3 style="margin:0 0 4px;font-size:14px;line-height:1.4;color:#0F172A;">
						<?php
						printf(
							/* translators: %s: theme name */
							esc_html__( '%s — Companion Plugins', '${slug}' ),
							'${safeThemeName}'
						);
						?>
					</h3>
					<p style="margin:0;font-size:13px;color:#475569;">
						<?php esc_html_e( 'Install and activate your theme companion plugins in one click right from WordPress Admin.', '${slug}' ); ?>
					</p>
				</div>
				<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
					<?php if ( count( $actionable_keys ) > 1 ) : ?>
						<button type="button" class="button button-primary pf-pi-bulk-btn" data-plugins="<?php echo esc_attr( wp_json_encode( $actionable_keys ) ); ?>">
							<?php esc_html_e( 'Install & Activate All', '${slug}' ); ?>
						</button>
					<?php endif; ?>
					<?php if ( $is_notice ) : ?>
						<a class="button button-secondary" href="<?php echo esc_url( $setup_url ); ?>">
							<?php esc_html_e( 'Open Theme Setup', '${slug}' ); ?>
						</a>
						<button type="button" class="button button-link pf-pi-dismiss-btn" style="text-decoration:none;color:#64748B;">
							<?php esc_html_e( 'Dismiss', '${slug}' ); ?>
						</button>
					<?php endif; ?>
				</div>
			</div>

			<div class="pf-pi-live-region" aria-live="polite" style="margin:0 0 8px;font-size:12px;color:#1E40AF;display:none;"></div>

			<ul style="margin:0;padding:0;list-style:none;border-top:1px solid #E2E8F0;">
				<?php foreach ( $rows as $key => $entry ) : ?>
					<?php
					$plugin = $entry['plugin'];
					$status = $entry['status'];
					$state  = $status['state'];
					?>
					<li class="pf-pi-row" data-plugin-key="<?php echo esc_attr( $key ); ?>" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid #F1F5F9;">
						<div style="min-width:220px;flex:1;">
							<strong style="color:#0F172A;font-size:13px;"><?php echo esc_html( $plugin['name'] ); ?></strong>
							<?php if ( ! empty( $plugin['required'] ) ) : ?>
								<span style="display:inline-block;margin-left:6px;padding:1px 6px;border-radius:4px;background:#EFF6FF;color:#1D4ED8;font-size:11px;font-weight:600;"><?php esc_html_e( 'Required', '${slug}' ); ?></span>
							<?php else : ?>
								<span style="display:inline-block;margin-left:6px;padding:1px 6px;border-radius:4px;background:#F1F5F9;color:#475569;font-size:11px;font-weight:500;"><?php esc_html_e( 'Recommended', '${slug}' ); ?></span>
							<?php endif; ?>
							<span style="display:inline-block;margin-left:6px;font-size:11px;color:#64748B;">
								<?php echo esc_html( $status['source_note'] ); ?>
							</span>
							<?php if ( ! empty( $plugin['description'] ) ) : ?>
								<div style="font-size:12px;color:#64748B;margin-top:2px;"><?php echo esc_html( $plugin['description'] ); ?></div>
							<?php endif; ?>
						</div>
						<div class="pf-pi-actions" style="display:flex;align-items:center;gap:8px;">
							<?php if ( 'active' === $state ) : ?>
								<span class="pf-pi-status" style="font-size:12px;font-weight:600;color:#059669;">&#10003; <?php esc_html_e( 'Active', '${slug}' ); ?></span>
							<?php elseif ( 'inactive' === $state ) : ?>
								<span class="pf-pi-status" style="font-size:12px;color:#64748B;"><?php esc_html_e( 'Installed', '${slug}' ); ?></span>
								<button type="button" class="button button-primary pf-pi-action-btn" data-plugin-key="<?php echo esc_attr( $key ); ?>" data-mode="activate">
									<?php esc_html_e( 'Activate', '${slug}' ); ?>
								</button>
							<?php elseif ( $status['can_install'] ) : ?>
								<span class="pf-pi-status" style="font-size:12px;color:#64748B;"><?php esc_html_e( 'Not installed', '${slug}' ); ?></span>
								<button type="button" class="button button-primary pf-pi-action-btn" data-plugin-key="<?php echo esc_attr( $key ); ?>" data-mode="install">
									<?php esc_html_e( 'Install & Activate', '${slug}' ); ?>
								</button>
							<?php else : ?>
								<span class="pf-pi-status" style="font-size:12px;color:#B45309;"><?php esc_html_e( 'No ZIP or URL linked', '${slug}' ); ?></span>
								<a class="button button-secondary" href="<?php echo esc_url( $upload_url ); ?>">
									<?php esc_html_e( 'Upload Plugin ZIP', '${slug}' ); ?>
								</a>
							<?php endif; ?>
						</div>
					</li>
				<?php endforeach; ?>
			</ul>
		</div>
		<?php
		${fn}_print_plugin_installer_script( $wrapper_id );
	}
}

if ( ! function_exists( '${fn}_print_plugin_installer_script' ) ) {
	/**
	 * Output lightweight zero-jQuery AJAX handler for one-click install, activate, and dismiss.
	 *
	 * @param string $wrapper_id Container element ID.
	 */
	function ${fn}_print_plugin_installer_script( $wrapper_id ) {
		static $printed = array();
		if ( isset( $printed[ $wrapper_id ] ) ) {
			return;
		}
		$printed[ $wrapper_id ] = true;
		?>
		<script>
		(function() {
			var box = document.getElementById(<?php echo wp_json_encode( $wrapper_id ); ?>);
			if (!box || typeof ajaxurl === 'undefined') return;
			var nonce = box.getAttribute('data-nonce') || '';
			var live = box.querySelector('.pf-pi-live-region');

			function setMessage(msg, isError) {
				if (!live) return;
				live.style.display = msg ? 'block' : 'none';
				live.style.color = isError ? '#B91C1C' : '#1E40AF';
				live.textContent = msg || '';
			}

			function runPluginAction(pluginKey, btn) {
				var row = box.querySelector('.pf-pi-row[data-plugin-key="' + pluginKey + '"]');
				var statusEl = row ? row.querySelector('.pf-pi-status') : null;
				var mode = btn ? btn.getAttribute('data-mode') : 'install';

				if (btn) {
					btn.disabled = true;
					btn.textContent = mode === 'activate' ? 'Activating...' : 'Installing...';
				}
				if (statusEl) {
					statusEl.textContent = mode === 'activate' ? 'Activating...' : 'Downloading & installing...';
				}

				var body = new FormData();
				body.append('action', '${fn}_install_plugin');
				body.append('nonce', nonce);
				body.append('plugin_key', pluginKey);

				return fetch(ajaxurl, {
					method: 'POST',
					credentials: 'same-origin',
					body: body
				})
				.then(function(res) { return res.json(); })
				.then(function(payload) {
					if (!payload || !payload.success) {
						var errMsg = (payload && payload.data && payload.data.message) ? payload.data.message : 'Installation failed. Please try again or upload the ZIP under Plugins -> Add New.';
						if (btn) {
							btn.disabled = false;
							btn.textContent = mode === 'activate' ? 'Retry Activate' : 'Retry Install';
						}
						if (statusEl) {
							statusEl.style.color = '#B91C1C';
							statusEl.textContent = 'Error';
						}
						setMessage(errMsg, true);
						return false;
					}
					if (statusEl) {
						statusEl.style.color = '#059669';
						statusEl.style.fontWeight = '600';
						statusEl.textContent = '\u2713 Active';
					}
					if (btn) {
						btn.remove();
					}
					setMessage((payload.data && payload.data.message) ? payload.data.message : 'Plugin installed and activated.', false);
					return true;
				})
				.catch(function() {
					if (btn) {
						btn.disabled = false;
						btn.textContent = mode === 'activate' ? 'Retry Activate' : 'Retry Install';
					}
					setMessage('Network error communicating with WordPress Admin. Please retry.', true);
					return false;
				});
			}

			box.addEventListener('click', function(e) {
				var target = e.target;
				if (!target || !target.classList) return;

				if (target.classList.contains('pf-pi-action-btn')) {
					e.preventDefault();
					var key = target.getAttribute('data-plugin-key');
					if (key) runPluginAction(key, target);
					return;
				}

				if (target.classList.contains('pf-pi-bulk-btn')) {
					e.preventDefault();
					var keys = [];
					try { keys = JSON.parse(target.getAttribute('data-plugins') || '[]'); } catch (err) { keys = []; }
					if (!keys.length) return;
					target.disabled = true;
					target.textContent = 'Installing plugins...';
					var chain = Promise.resolve();
					keys.forEach(function(key) {
						chain = chain.then(function() {
							var btn = box.querySelector('.pf-pi-action-btn[data-plugin-key="' + key + '"]');
							if (!btn) return true;
							return runPluginAction(key, btn);
						});
					});
					chain.then(function() {
						target.textContent = 'All Done';
					});
					return;
				}

				if (target.classList.contains('pf-pi-dismiss-btn') || target.classList.contains('notice-dismiss')) {
					var body = new FormData();
					body.append('action', '${fn}_dismiss_plugin_notice');
					body.append('nonce', nonce);
					fetch(ajaxurl, { method: 'POST', credentials: 'same-origin', body: body });
					if (target.classList.contains('pf-pi-dismiss-btn')) {
						box.remove();
					}
				}
			});
		})();
		</script>
		<?php
	}
}

if ( ! function_exists( '${fn}_display_plugin_installer_notice' ) ) {
	/**
	 * Display the dismissible companion plugin notice in WordPress Admin.
	 */
	function ${fn}_display_plugin_installer_notice() {
		if ( ! current_user_can( 'install_plugins' ) && ! current_user_can( 'activate_plugins' ) ) {
			return;
		}
		if ( function_exists( 'get_current_screen' ) ) {
			$screen = get_current_screen();
			if ( $screen && 'appearance_page_${slug}-theme-setup' === $screen->id ) {
				return;
			}
		}

		$dismissed = get_user_meta( get_current_user_id(), '_${fn}_dismissed_plugin_notice', true );
		if ( $dismissed === ${fn}_get_notice_signature() ) {
			return;
		}

		${fn}_render_plugin_installer_markup( true );
	}
}
add_action( 'admin_notices', '${fn}_display_plugin_installer_notice' );

if ( ! function_exists( '${fn}_ajax_dismiss_plugin_notice' ) ) {
	function ${fn}_ajax_dismiss_plugin_notice() {
		check_ajax_referer( '${fn}_plugin_installer', 'nonce' );
		if ( ! current_user_can( 'install_plugins' ) && ! current_user_can( 'activate_plugins' ) ) {
			wp_send_json_error( array( 'message' => __( 'Insufficient permissions.', '${slug}' ) ), 403 );
		}
		update_user_meta( get_current_user_id(), '_${fn}_dismissed_plugin_notice', ${fn}_get_notice_signature() );
		wp_send_json_success();
	}
}
add_action( 'wp_ajax_${fn}_dismiss_plugin_notice', '${fn}_ajax_dismiss_plugin_notice' );

if ( ! function_exists( '${fn}_ajax_install_plugin' ) ) {
	/**
	 * Authenticated AJAX endpoint for installing and/or activating an allowlisted companion plugin.
	 */
	function ${fn}_ajax_install_plugin() {
		check_ajax_referer( '${fn}_plugin_installer', 'nonce' );

		$plugin_key = isset( $_POST['plugin_key'] ) ? sanitize_key( wp_unslash( $_POST['plugin_key'] ) ) : '';
		$registry   = ${fn}_get_recommended_plugins();

		if ( '' === $plugin_key || ! isset( $registry[ $plugin_key ] ) ) {
			wp_send_json_error( array( 'message' => __( 'Requested plugin is not registered with this theme.', '${slug}' ) ), 400 );
		}

		$plugin = $registry[ $plugin_key ];
		$status = ${fn}_get_plugin_status_info( $plugin );

		if ( 'active' === $status['state'] ) {
			wp_send_json_success(
				array(
					'status'  => 'active',
					'message' => sprintf( __( '%s is already active.', '${slug}' ), $plugin['name'] ),
				)
			);
		}

		// Install if not already present on disk
		if ( 'not_installed' === $status['state'] ) {
			if ( ! current_user_can( 'install_plugins' ) ) {
				wp_send_json_error( array( 'message' => __( 'You do not have permission to install plugins.', '${slug}' ) ), 403 );
			}

			$package = '';
			if ( 'bundled' === $plugin['source_type'] && ! empty( $plugin['bundled_zip'] ) ) {
				$package = ${fn}_resolve_safe_bundled_zip( (string) $plugin['bundled_zip'] );
			} elseif ( 'url' === $plugin['source_type'] && ! empty( $plugin['download_url'] ) ) {
				$candidate_url = esc_url_raw( (string) $plugin['download_url'], array( 'https' ) );
				if ( $candidate_url && wp_http_validate_url( $candidate_url ) ) {
					$package = $candidate_url;
				}
			}

			if ( '' === $package ) {
				wp_send_json_error(
					array(
						'message' => __( 'No valid bundled ZIP or HTTPS URL is configured for this plugin.', '${slug}' ),
					),
					400
				);
			}

			require_once ABSPATH . 'wp-admin/includes/file.php';
			require_once ABSPATH . 'wp-admin/includes/misc.php';
			require_once ABSPATH . 'wp-admin/includes/class-wp-upgrader.php';
			require_once ABSPATH . 'wp-admin/includes/plugin.php';

			$expected_slug = sanitize_key( (string) $plugin['slug'] );

			// Normalize GitHub archive folder names (e.g., repo-main/) to the expected plugin slug.
			$normalize_folder = static function ( $source, $remote_source, $upgrader, $hook_extra ) use ( $expected_slug ) {
				global $wp_filesystem;
				if ( ! $wp_filesystem || ! $expected_slug || ! is_dir( $source ) ) {
					return $source;
				}
				$current_dir = basename( untrailingslashit( $source ) );
				if ( $current_dir === $expected_slug ) {
					return $source;
				}
				$target = trailingslashit( dirname( untrailingslashit( $source ) ) ) . $expected_slug;
				if ( ! file_exists( $target ) && $wp_filesystem->move( untrailingslashit( $source ), $target, true ) ) {
					return trailingslashit( $target );
				}
				return $source;
			};

			add_filter( 'upgrader_source_selection', $normalize_folder, 10, 4 );
			try {
				$skin     = new WP_Ajax_Upgrader_Skin();
				$upgrader = new Plugin_Upgrader( $skin );
				$result   = $upgrader->install( $package );
			} finally {
				remove_filter( 'upgrader_source_selection', $normalize_folder, 10 );
			}

			if ( is_wp_error( $result ) ) {
				wp_send_json_error( array( 'message' => $result->get_error_message() ), 500 );
			}
			if ( true !== $result ) {
				$skin_errors = method_exists( $skin, 'get_errors' ) ? $skin->get_errors() : null;
				$err_text    = ( $skin_errors && is_wp_error( $skin_errors ) && $skin_errors->has_errors() )
					? $skin_errors->get_error_message()
					: __( 'WordPress could not unpack or install this plugin package.', '${slug}' );
				wp_send_json_error( array( 'message' => $err_text ), 500 );
			}

			wp_cache_delete( 'plugins', 'plugins' );
		}

		// Activate the plugin
		if ( ! current_user_can( 'activate_plugins' ) ) {
			wp_send_json_error( array( 'message' => __( 'Plugin installed, but you do not have permission to activate plugins.', '${slug}' ) ), 403 );
		}

		$installed_file = ${fn}_resolve_installed_plugin_file( $plugin );
		if ( '' === $installed_file ) {
			wp_send_json_error(
				array(
					'message' => __( 'Plugin installed, but its main PHP file could not be detected. Activate it manually under Plugins -> Installed Plugins.', '${slug}' ),
				),
				500
			);
		}

		$activated = activate_plugin( $installed_file );
		if ( is_wp_error( $activated ) ) {
			wp_send_json_error( array( 'message' => $activated->get_error_message() ), 500 );
		}

		wp_send_json_success(
			array(
				'status'  => 'active',
				'message' => sprintf( __( '%s installed and activated.', '${slug}' ), $plugin['name'] ),
			)
		);
	}
}
add_action( 'wp_ajax_${fn}_install_plugin', '${fn}_ajax_install_plugin' );
`;
}
