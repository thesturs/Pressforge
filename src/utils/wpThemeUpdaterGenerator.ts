import type { WordPressThemeBlueprint } from '../types/theme';
import {
  escapePhpSingleQuoted,
  normalizeGitHubThemeRepoUrl,
  normalizeGoogleDriveFolderUrl,
  normalizeThemeUpdateManifestUrl,
  resolveThemeUpdaterConfig,
  sanitizeSlug,
  sanitizeVersion,
} from './sanitizers';

export interface ResolvedThemeUpdaterDetails {
  enabled: boolean;
  isActive: boolean;
  sourceMode: 'github' | 'google-drive' | 'github-and-drive' | 'json-manifest';
  primarySource: 'github' | 'google-drive';
  hasGitHub: boolean;
  githubCanonicalUrl: string;
  githubOwner: string;
  githubRepo: string;
  githubBranch: string;
  hasGoogleDrive: boolean;
  googleDriveCanonicalUrl: string;
  googleDriveFolderId: string;
  hasManifest: boolean;
  manifestUrl: string;
  updateUri: string;
  summaryLabel: string;
}

export function getThemeUpdaterResolvedDetails(
  bp: WordPressThemeBlueprint,
): ResolvedThemeUpdaterDetails {
  const cfg = resolveThemeUpdaterConfig(bp.themeUpdater);
  const gh = normalizeGitHubThemeRepoUrl(cfg.githubRepoUrl);
  const drive = normalizeGoogleDriveFolderUrl(cfg.googleDriveFolderUrl);
  const manifest = normalizeThemeUpdateManifestUrl(cfg.manifestUrl);

  const wantsGitHub = cfg.sourceMode === 'github' || cfg.sourceMode === 'github-and-drive';
  const wantsDrive = cfg.sourceMode === 'google-drive' || cfg.sourceMode === 'github-and-drive';
  const wantsManifest = cfg.sourceMode === 'json-manifest';

  const hasGitHub = wantsGitHub && gh.valid;
  const hasGoogleDrive = wantsDrive && drive.valid;
  const hasManifest = wantsManifest && manifest.valid;

  const isActive = cfg.enabled && (hasGitHub || hasGoogleDrive || hasManifest);

  let updateUri = '';
  if (isActive) {
    if (cfg.sourceMode === 'github') {
      updateUri = gh.canonicalUrl;
    } else if (cfg.sourceMode === 'google-drive') {
      updateUri = drive.canonicalUrl;
    } else if (cfg.sourceMode === 'json-manifest') {
      updateUri = manifest.normalizedUrl;
    } else {
      updateUri =
        cfg.primarySource === 'google-drive'
          ? drive.canonicalUrl || gh.canonicalUrl
          : gh.canonicalUrl || drive.canonicalUrl;
    }
  }

  let summaryLabel = 'Disabled';
  if (isActive) {
    if (hasGitHub && hasGoogleDrive) {
      summaryLabel = `GitHub (${gh.owner}/${gh.repo}) + Google Drive Folder`;
    } else if (hasGitHub) {
      summaryLabel = `GitHub (${gh.owner}/${gh.repo} · ${cfg.githubBranch})`;
    } else if (hasGoogleDrive) {
      summaryLabel = `Google Drive Folder (${drive.folderId.slice(0, 12)}…)`;
    } else if (hasManifest) {
      summaryLabel = `Custom JSON Manifest`;
    }
  } else if (cfg.enabled) {
    summaryLabel = 'Enabled (add source URL)';
  }

  return {
    enabled: cfg.enabled,
    isActive,
    sourceMode: cfg.sourceMode,
    primarySource: cfg.primarySource,
    hasGitHub,
    githubCanonicalUrl: hasGitHub ? gh.canonicalUrl : '',
    githubOwner: hasGitHub ? gh.owner : '',
    githubRepo: hasGitHub ? gh.repo : '',
    githubBranch: cfg.githubBranch,
    hasGoogleDrive,
    googleDriveCanonicalUrl: hasGoogleDrive ? drive.canonicalUrl : '',
    googleDriveFolderId: hasGoogleDrive ? drive.folderId : '',
    hasManifest,
    manifestUrl: hasManifest ? manifest.normalizedUrl : '',
    updateUri,
    summaryLabel,
  };
}

export function isThemeUpdaterConfigured(bp: WordPressThemeBlueprint): boolean {
  return getThemeUpdaterResolvedDetails(bp).isActive;
}

/**
 * Generates a ready-to-upload theme-update.json manifest template for Google Drive
 * folders or self-hosted HTTPS update servers.
 */
export function buildSampleThemeUpdateManifestJson(bp: WordPressThemeBlueprint): string {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const version = sanitizeVersion(bp.version, '1.0.0');
  const details = getThemeUpdaterResolvedDetails(bp);

  const manifest = {
    theme: slug,
    version,
    package:
      details.sourceMode === 'google-drive' || details.sourceMode === 'github-and-drive'
        ? `${slug}-v${version}.zip`
        : `https://updates.example.com/themes/${slug}-v${version}.zip`,
    url: details.updateUri || `https://example.com/themes/${slug}/`,
    requires: '6.5',
    tested: '6.7',
    requires_php: '8.0',
    changelog: `Release ${version} of ${bp.themeName}. Upload a newer ${slug}-vX.Y.Z.zip and bump the version field to trigger native WordPress updates.`,
  };

  return `${JSON.stringify(manifest, null, 2)}\n`;
}

/**
 * Generates inc/theme-updater.php — a zero-dependency WordPress 6.7+ native Theme
 * Self-Updater supporting GitHub Releases/Branches, Google Drive Shared Folders
 * (zero-API-key public folder listing or optional Google Drive v3 API key), Dual
 * GitHub + Google Drive mode, and Custom HTTPS JSON Manifests.
 *
 * Security:
 * - Enforces HTTPS-only external downloads & blocks private/localhost URLs
 * - Never embeds private tokens or API keys in exported theme files
 * - Strict update_themes capability + WP nonce checks on manual checks & settings
 * - Restricts optional GitHub Bearer token strictly to github.com / api.github.com
 * - Normalizes extracted ZIP directory names safely inside upgrader_source_selection
 */
export function buildThemeUpdaterPhp(
  bp: WordPressThemeBlueprint,
  fn: string,
  slug: string,
): string {
  const details = getThemeUpdaterResolvedDetails(bp);
  const fnUpper = fn.toUpperCase();
  const safeThemeName = escapePhpSingleQuoted(bp.themeName);
  const safeMode = escapePhpSingleQuoted(details.sourceMode);
  const safePrimary = escapePhpSingleQuoted(details.primarySource);
  const safeGhUrl = escapePhpSingleQuoted(details.githubCanonicalUrl);
  const safeGhBranch = escapePhpSingleQuoted(details.githubBranch);
  const safeDriveUrl = escapePhpSingleQuoted(details.googleDriveCanonicalUrl);
  const safeManifestUrl = escapePhpSingleQuoted(details.manifestUrl);

  return `<?php
/**
 * Native WordPress Theme Self-Updater (GitHub, Google Drive Folder & HTTPS JSON).
 *
 * Hooks into WordPress core's theme update transient so updates appear directly
 * under Dashboard -> Updates and Appearance -> Themes alongside your plugins.
 *
 * Optional wp-config.php constants for private repos or high-traffic Drive API:
 *   define( '${fnUpper}_GITHUB_TOKEN', 'github_pat_...' );
 *   define( '${fnUpper}_GDRIVE_API_KEY', 'AIza...' );
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! function_exists( '${fn}_updater_get_defaults' ) ) {
	/**
	 * Default update source configuration exported with this theme.
	 *
	 * @return array<string, string>
	 */
	function ${fn}_updater_get_defaults() {
		return array(
			'source_mode'      => '${safeMode}',
			'primary_source'   => '${safePrimary}',
			'github_repo_url'  => '${safeGhUrl}',
			'github_branch'    => '${safeGhBranch}',
			'gdrive_folder'    => '${safeDriveUrl}',
			'manifest_url'     => '${safeManifestUrl}',
			'github_token'     => '',
			'gdrive_api_key'   => '',
		);
	}
}

if ( ! function_exists( '${fn}_updater_get_config' ) ) {
	/**
	 * Resolve effective updater configuration (defaults + WP Admin overrides + wp-config constants).
	 *
	 * @return array<string, string>
	 */
	function ${fn}_updater_get_config() {
		$defaults = ${fn}_updater_get_defaults();
		$saved    = get_option( '${fn}_theme_updater_settings', array() );
		if ( ! is_array( $saved ) ) {
			$saved = array();
		}

		$cfg = wp_parse_args( $saved, $defaults );

		if ( defined( '${fnUpper}_GITHUB_TOKEN' ) && is_string( constant( '${fnUpper}_GITHUB_TOKEN' ) ) && '' !== trim( constant( '${fnUpper}_GITHUB_TOKEN' ) ) ) {
			$cfg['github_token'] = trim( constant( '${fnUpper}_GITHUB_TOKEN' ) );
		}
		if ( defined( '${fnUpper}_GDRIVE_API_KEY' ) && is_string( constant( '${fnUpper}_GDRIVE_API_KEY' ) ) && '' !== trim( constant( '${fnUpper}_GDRIVE_API_KEY' ) ) ) {
			$cfg['gdrive_api_key'] = trim( constant( '${fnUpper}_GDRIVE_API_KEY' ) );
		}

		return $cfg;
	}
}

if ( ! function_exists( '${fn}_updater_is_safe_https_url' ) ) {
	/**
	 * Ensure external update URLs strictly use HTTPS and never target local/private networks.
	 *
	 * @param string $url Candidate URL.
	 * @return bool
	 */
	function ${fn}_updater_is_safe_https_url( $url ) {
		$url = trim( (string) $url );
		if ( '' === $url || strlen( $url ) > 1000 ) {
			return false;
		}
		$parts = wp_parse_url( $url );
		if ( ! is_array( $parts ) || empty( $parts['scheme'] ) || empty( $parts['host'] ) ) {
			return false;
		}
		if ( 'https' !== strtolower( (string) $parts['scheme'] ) ) {
			return false;
		}
		$host = strtolower( trim( (string) $parts['host'], '[]' ) );
		if (
			'localhost' === $host ||
			'127.0.0.1' === $host ||
			'::1' === $host ||
			'0.0.0.0' === $host ||
			preg_match( '/\\.(local|internal)$/i', $host ) ||
			preg_match( '/^(10\\.|192\\.168\\.|169\\.254\\.|172\\.(1[6-9]|2[0-9]|3[0-1])\\.)/', $host )
		) {
			return false;
		}
		if ( function_exists( 'wp_http_validate_url' ) && false === wp_http_validate_url( $url ) ) {
			return false;
		}
		return true;
	}
}

if ( ! function_exists( '${fn}_updater_parse_github_repo' ) ) {
	/**
	 * Parse a GitHub repository URL into owner, repo, and canonical URL.
	 *
	 * @param string $url GitHub URL.
	 * @return array<string, string>|null
	 */
	function ${fn}_updater_parse_github_repo( $url ) {
		if ( ! ${fn}_updater_is_safe_https_url( $url ) ) {
			return null;
		}
		$parts = wp_parse_url( $url );
		$host  = isset( $parts['host'] ) ? strtolower( (string) $parts['host'] ) : '';
		if ( 'github.com' !== $host && 'www.github.com' !== $host ) {
			return null;
		}
		$path = isset( $parts['path'] ) ? trim( (string) $parts['path'], '/' ) : '';
		$path = preg_replace( '/\\.git$/i', '', $path );
		$segs = array_values( array_filter( explode( '/', (string) $path ) ) );
		if ( count( $segs ) < 2 ) {
			return null;
		}
		$owner = $segs[0];
		$repo  = $segs[1];
		if ( ! preg_match( '/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})$/', $owner ) || ! preg_match( '/^[a-zA-Z0-9._-]{1,100}$/', $repo ) ) {
			return null;
		}
		return array(
			'owner' => $owner,
			'repo'  => $repo,
			'url'   => 'https://github.com/' . $owner . '/' . $repo,
		);
	}
}

if ( ! function_exists( '${fn}_updater_parse_drive_folder_id' ) ) {
	/**
	 * Extract a Google Drive folder ID from a shared folder link.
	 *
	 * @param string $url Google Drive folder URL.
	 * @return string Empty string when invalid.
	 */
	function ${fn}_updater_parse_drive_folder_id( $url ) {
		if ( ! ${fn}_updater_is_safe_https_url( $url ) ) {
			return '';
		}
		$parts = wp_parse_url( $url );
		$host  = isset( $parts['host'] ) ? strtolower( (string) $parts['host'] ) : '';
		if ( 'drive.google.com' !== $host && 'www.drive.google.com' !== $host ) {
			return '';
		}
		$path = isset( $parts['path'] ) ? (string) $parts['path'] : '';
		if ( preg_match( '#^/drive/(?:u/\\d+/|mobile/)?folders/([a-zA-Z0-9_-]{10,128})(?:/|$)#', $path, $matches ) ) {
			return $matches[1];
		}
		if ( ! empty( $parts['query'] ) ) {
			parse_str( (string) $parts['query'], $query );
			if ( ! empty( $query['id'] ) && preg_match( '/^[a-zA-Z0-9_-]{10,128}$/', (string) $query['id'] ) ) {
				return (string) $query['id'];
			}
		}
		return '';
	}
}

if ( ! function_exists( '${fn}_updater_extract_version_from_filename' ) ) {
	/**
	 * Extract a semver version string from a ZIP filename (e.g. my-theme-1.4.2.zip -> 1.4.2).
	 *
	 * @param string $filename Archive filename.
	 * @return string Normalized version string or empty string.
	 */
	function ${fn}_updater_extract_version_from_filename( $filename ) {
		$name = trim( (string) $filename );
		if ( preg_match( '/(?:^|[-_\\svV])([0-9]+\\.[0-9]+(?:\\.[0-9]+)?(?:-[a-zA-Z0-9._-]+)?)\\.zip$/i', $name, $matches ) ) {
			return ltrim( (string) $matches[1], 'vV' );
		}
		if ( preg_match( '/([0-9]+\\.[0-9]+(?:\\.[0-9]+)?)/', $name, $matches ) ) {
			return (string) $matches[1];
		}
		return '';
	}
}

if ( ! function_exists( '${fn}_updater_fetch_github' ) ) {
	/**
	 * Check GitHub Releases API first, falling back to branch style.css Version header.
	 *
	 * @param string $repo_url GitHub repository URL.
	 * @param string $branch   Fallback branch name.
	 * @param string $token    Optional personal access token for private repos.
	 * @return array<string, mixed>|WP_Error
	 */
	function ${fn}_updater_fetch_github( $repo_url, $branch, $token = '' ) {
		$parsed = ${fn}_updater_parse_github_repo( $repo_url );
		if ( ! $parsed ) {
			return new WP_Error( 'invalid_github_repo', __( 'Invalid GitHub repository URL.', '${slug}' ) );
		}

		$owner   = $parsed['owner'];
		$repo    = $parsed['repo'];
		$branch  = '' !== trim( (string) $branch ) ? trim( (string) $branch ) : 'main';
		$headers = array(
			'Accept'     => 'application/vnd.github+json',
			'User-Agent' => 'WordPress/${slug}-updater',
		);
		if ( '' !== trim( (string) $token ) ) {
			$headers['Authorization'] = 'Bearer ' . trim( (string) $token );
		}

		// 1. Try GitHub Releases API (latest published release).
		$release_api = 'https://api.github.com/repos/' . rawurlencode( $owner ) . '/' . rawurlencode( $repo ) . '/releases/latest';
		$response    = wp_remote_get(
			$release_api,
			array(
				'timeout' => 12,
				'headers' => $headers,
			)
		);

		if ( ! is_wp_error( $response ) && 200 === (int) wp_remote_retrieve_response_code( $response ) ) {
			$body = json_decode( (string) wp_remote_retrieve_body( $response ), true );
			if ( is_array( $body ) && ! empty( $body['tag_name'] ) ) {
				$version = ltrim( trim( (string) $body['tag_name'] ), 'vV' );
				$package = '';

				if ( ! empty( $body['assets'] ) && is_array( $body['assets'] ) ) {
					foreach ( $body['assets'] as $asset ) {
						if ( empty( $asset['name'] ) || ! preg_match( '/\\.zip$/i', (string) $asset['name'] ) ) {
							continue;
						}
						if ( '' !== trim( (string) $token ) && ! empty( $asset['url'] ) ) {
							$package = (string) $asset['url'];
						} elseif ( ! empty( $asset['browser_download_url'] ) ) {
							$package = (string) $asset['browser_download_url'];
						}
						if ( '' !== $package ) {
							break;
						}
					}
				}

				if ( '' === $package && ! empty( $body['zipball_url'] ) ) {
					$package = (string) $body['zipball_url'];
				}

				if ( '' !== $version && ${fn}_updater_is_safe_https_url( $package ) ) {
					return array(
						'version'      => $version,
						'package'      => $package,
						'url'          => ! empty( $body['html_url'] ) && ${fn}_updater_is_safe_https_url( (string) $body['html_url'] ) ? (string) $body['html_url'] : $parsed['url'],
						'requires'     => '6.5',
						'requires_php' => '8.0',
						'source'       => 'github-release',
						'source_label' => 'GitHub Release (' . $owner . '/' . $repo . ')',
					);
				}
			}
		}

		// 2. Fallback: inspect branch style.css Version header directly.
		$style_url     = 'https://raw.githubusercontent.com/' . rawurlencode( $owner ) . '/' . rawurlencode( $repo ) . '/' . rawurlencode( $branch ) . '/style.css';
		$style_headers = array( 'User-Agent' => 'WordPress/${slug}-updater' );
		if ( '' !== trim( (string) $token ) ) {
			$style_url     = 'https://api.github.com/repos/' . rawurlencode( $owner ) . '/' . rawurlencode( $repo ) . '/contents/style.css?ref=' . rawurlencode( $branch );
			$style_headers = array(
				'Accept'        => 'application/vnd.github.raw+json',
				'Authorization' => 'Bearer ' . trim( (string) $token ),
				'User-Agent'    => 'WordPress/${slug}-updater',
			);
		}

		$style_resp = wp_remote_get(
			$style_url,
			array(
				'timeout' => 12,
				'headers' => $style_headers,
			)
		);

		if ( is_wp_error( $style_resp ) ) {
			return $style_resp;
		}
		if ( 200 !== (int) wp_remote_retrieve_response_code( $style_resp ) ) {
			return new WP_Error(
				'github_fetch_failed',
				sprintf(
					/* translators: %d: HTTP status code */
					__( 'GitHub returned HTTP %d while checking for theme updates.', '${slug}' ),
					(int) wp_remote_retrieve_response_code( $style_resp )
				)
			);
		}

		$style_css = (string) wp_remote_retrieve_body( $style_resp );
		if ( ! preg_match( '/^\\s*(?:\\*\\s*)?Version\\s*:\\s*([0-9]+\\.[0-9]+(?:\\.[0-9]+)?(?:-[a-zA-Z0-9._-]+)?)/im', substr( $style_css, 0, 8192 ), $ver_match ) ) {
			return new WP_Error( 'github_missing_version', __( 'Could not read a Version header from GitHub style.css.', '${slug}' ) );
		}

		$package = '' !== trim( (string) $token )
			? 'https://api.github.com/repos/' . rawurlencode( $owner ) . '/' . rawurlencode( $repo ) . '/zipball/' . rawurlencode( $branch )
			: 'https://github.com/' . rawurlencode( $owner ) . '/' . rawurlencode( $repo ) . '/archive/refs/heads/' . rawurlencode( $branch ) . '.zip';

		return array(
			'version'      => trim( (string) $ver_match[1] ),
			'package'      => $package,
			'url'          => $parsed['url'],
			'requires'     => '6.5',
			'requires_php' => '8.0',
			'source'       => 'github-branch',
			'source_label' => 'GitHub Branch (' . $owner . '/' . $repo . '@' . $branch . ')',
		);
	}
}

if ( ! function_exists( '${fn}_updater_fetch_google_drive' ) ) {
	/**
	 * Check a shared Google Drive folder for theme-update.json/update.json or the highest-version .zip archive.
	 * Supports both zero-API-key public shared folders and optional Google Drive API v3 keys.
	 *
	 * @param string $folder_url Shared Google Drive folder URL.
	 * @param string $api_key    Optional Google Drive API v3 key.
	 * @return array<string, mixed>|WP_Error
	 */
	function ${fn}_updater_fetch_google_drive( $folder_url, $api_key = '' ) {
		$folder_id = ${fn}_updater_parse_drive_folder_id( $folder_url );
		if ( '' === $folder_id ) {
			return new WP_Error( 'invalid_gdrive_folder', __( 'Invalid Google Drive shared folder URL.', '${slug}' ) );
		}

		$canonical_folder = 'https://drive.google.com/drive/folders/' . rawurlencode( $folder_id );
		$files            = array();
		$api_key          = trim( (string) $api_key );

		// Path A: Official Google Drive v3 API when an API key is configured.
		if ( '' !== $api_key ) {
			$query   = "'" . $folder_id . "' in parents and trashed = false";
			$api_url = add_query_arg(
				array(
					'q'        => $query,
					'fields'   => 'files(id,name,mimeType,modifiedTime)',
					'pageSize' => 100,
					'key'      => $api_key,
				),
				'https://www.googleapis.com/drive/v3/files'
			);
			$resp = wp_remote_get(
				$api_url,
				array(
					'timeout' => 12,
					'headers' => array( 'User-Agent' => 'WordPress/${slug}-updater' ),
				)
			);
			if ( ! is_wp_error( $resp ) && 200 === (int) wp_remote_retrieve_response_code( $resp ) ) {
				$decoded = json_decode( (string) wp_remote_retrieve_body( $resp ), true );
				if ( is_array( $decoded ) && ! empty( $decoded['files'] ) && is_array( $decoded['files'] ) ) {
					foreach ( $decoded['files'] as $entry ) {
						if ( empty( $entry['id'] ) || empty( $entry['name'] ) ) {
							continue;
						}
						$files[] = array(
							'id'   => (string) $entry['id'],
							'name' => (string) $entry['name'],
						);
					}
				}
			}
		}

		// Path B: Zero-API-key public folder listing via Google Drive embedded folder view.
		if ( empty( $files ) ) {
			$embed_url = 'https://drive.google.com/embeddedfolderview?id=' . rawurlencode( $folder_id ) . '#list';
			$resp      = wp_remote_get(
				$embed_url,
				array(
					'timeout' => 12,
					'headers' => array( 'User-Agent' => 'Mozilla/5.0 (compatible; WordPress/${slug}-updater)' ),
				)
			);
			if ( is_wp_error( $resp ) ) {
				return $resp;
			}
			if ( 200 !== (int) wp_remote_retrieve_response_code( $resp ) ) {
				return new WP_Error(
					'gdrive_fetch_failed',
					__( 'Could not read Google Drive folder. Verify sharing is set to "Anyone with the link can view".', '${slug}' )
				);
			}

			$html = (string) wp_remote_retrieve_body( $resp );
			if ( preg_match_all( '#href="https://drive\\.google\\.com/file/d/([a-zA-Z0-9_-]{10,128})/[^"]*"[^>]*>.*?<div class="flip-entry-title">([^<]+)</div>#is', $html, $matches, PREG_SET_ORDER ) ) {
				foreach ( $matches as $m ) {
					$files[] = array(
						'id'   => (string) $m[1],
						'name' => html_entity_decode( trim( (string) $m[2] ), ENT_QUOTES, 'UTF-8' ),
					);
				}
			} elseif ( preg_match_all( '#/file/d/([a-zA-Z0-9_-]{10,128})/view[^>]*>\\s*([^<]+\\.(?:zip|json))\\s*<#i', $html, $matches, PREG_SET_ORDER ) ) {
				foreach ( $matches as $m ) {
					$files[] = array(
						'id'   => (string) $m[1],
						'name' => html_entity_decode( trim( (string) $m[2] ), ENT_QUOTES, 'UTF-8' ),
					);
				}
			}
		}

		if ( empty( $files ) ) {
			return new WP_Error(
				'gdrive_folder_empty',
				__( 'No theme ZIP or theme-update.json found in the Google Drive folder. Ensure the folder is shared publicly ("Anyone with the link").', '${slug}' )
			);
		}

		$manifest_file = null;
		$zip_files     = array();
		foreach ( $files as $file ) {
			$lower = strtolower( (string) $file['name'] );
			if ( 'theme-update.json' === $lower || 'update.json' === $lower ) {
				$manifest_file = $file;
			} elseif ( preg_match( '/\\.zip$/i', $lower ) ) {
				$zip_files[] = $file;
			}
		}

		$build_drive_download = static function ( $file_id ) use ( $api_key ) {
			if ( '' !== $api_key ) {
				return add_query_arg(
					array(
						'alt' => 'media',
						'key' => $api_key,
					),
					'https://www.googleapis.com/drive/v3/files/' . rawurlencode( (string) $file_id )
				);
			}
			return 'https://drive.usercontent.google.com/download?id=' . rawurlencode( (string) $file_id ) . '&export=download&confirm=t';
		};

		// Pick the highest-versioned ZIP file from the folder as a candidate or fallback.
		$best_zip         = null;
		$best_zip_version = '';
		foreach ( $zip_files as $zf ) {
			$ver = ${fn}_updater_extract_version_from_filename( $zf['name'] );
			if ( '' === $ver ) {
				continue;
			}
			if ( null === $best_zip || version_compare( $ver, $best_zip_version, '>' ) ) {
				$best_zip         = $zf;
				$best_zip_version = $ver;
			}
		}

		// 1. Prefer theme-update.json / update.json inside the Google Drive folder when present.
		if ( null !== $manifest_file ) {
			$json_url  = $build_drive_download( $manifest_file['id'] );
			$json_resp = wp_remote_get(
				$json_url,
				array(
					'timeout' => 12,
					'headers' => array( 'User-Agent' => 'WordPress/${slug}-updater' ),
				)
			);
			if ( ! is_wp_error( $json_resp ) && 200 === (int) wp_remote_retrieve_response_code( $json_resp ) ) {
				$meta = json_decode( (string) wp_remote_retrieve_body( $json_resp ), true );
				if ( is_array( $meta ) && ! empty( $meta['version'] ) ) {
					$version     = ltrim( trim( (string) $meta['version'] ), 'vV' );
					$raw_package = ! empty( $meta['package'] ) ? trim( (string) $meta['package'] ) : '';
					$package     = '';

					if ( '' !== $raw_package && ${fn}_updater_is_safe_https_url( $raw_package ) ) {
						$package = $raw_package;
					} else {
						// Match filename referenced in theme-update.json against ZIPs in the same Drive folder.
						foreach ( $zip_files as $zf ) {
							if ( '' !== $raw_package && strtolower( $zf['name'] ) === strtolower( $raw_package ) ) {
								$package = $build_drive_download( $zf['id'] );
								break;
							}
						}
						if ( '' === $package && null !== $best_zip ) {
							$package = $build_drive_download( $best_zip['id'] );
						}
					}

					if ( '' !== $package && ${fn}_updater_is_safe_https_url( $package ) ) {
						return array(
							'version'      => $version,
							'package'      => $package,
							'url'          => ! empty( $meta['url'] ) && ${fn}_updater_is_safe_https_url( (string) $meta['url'] ) ? (string) $meta['url'] : $canonical_folder,
							'requires'     => ! empty( $meta['requires'] ) ? sanitize_text_field( (string) $meta['requires'] ) : '6.5',
							'requires_php' => ! empty( $meta['requires_php'] ) ? sanitize_text_field( (string) $meta['requires_php'] ) : '8.0',
							'source'       => 'google-drive-manifest',
							'source_label' => 'Google Drive Folder (' . $manifest_file['name'] . ')',
						);
					}
				}
			}
		}

		// 2. Otherwise use the highest semver ZIP archive found directly in the Google Drive folder.
		if ( null !== $best_zip && '' !== $best_zip_version ) {
			return array(
				'version'      => $best_zip_version,
				'package'      => $build_drive_download( $best_zip['id'] ),
				'url'          => $canonical_folder,
				'requires'     => '6.5',
				'requires_php' => '8.0',
				'source'       => 'google-drive-zip',
				'source_label' => 'Google Drive Folder (' . $best_zip['name'] . ')',
			);
		}

		return new WP_Error(
			'gdrive_no_versioned_zip',
			__( 'Google Drive folder was readable, but no versioned .zip file (e.g. ${slug}-1.2.0.zip) or theme-update.json was found.', '${slug}' )
		);
	}
}

if ( ! function_exists( '${fn}_updater_fetch_manifest' ) ) {
	/**
	 * Fetch theme release metadata from a custom HTTPS JSON manifest URL.
	 *
	 * @param string $manifest_url HTTPS JSON manifest URL.
	 * @return array<string, mixed>|WP_Error
	 */
	function ${fn}_updater_fetch_manifest( $manifest_url ) {
		if ( ! ${fn}_updater_is_safe_https_url( $manifest_url ) ) {
			return new WP_Error( 'invalid_manifest_url', __( 'Invalid HTTPS update manifest URL.', '${slug}' ) );
		}

		$resp = wp_remote_get(
			$manifest_url,
			array(
				'timeout' => 12,
				'headers' => array(
					'Accept'     => 'application/json',
					'User-Agent' => 'WordPress/${slug}-updater',
				),
			)
		);

		if ( is_wp_error( $resp ) ) {
			return $resp;
		}
		if ( 200 !== (int) wp_remote_retrieve_response_code( $resp ) ) {
			return new WP_Error(
				'manifest_http_error',
				sprintf(
					/* translators: %d: HTTP status code */
					__( 'Update manifest server returned HTTP %d.', '${slug}' ),
					(int) wp_remote_retrieve_response_code( $resp )
				)
			);
		}

		$data = json_decode( (string) wp_remote_retrieve_body( $resp ), true );
		if ( ! is_array( $data ) || empty( $data['version'] ) || empty( $data['package'] ) ) {
			return new WP_Error( 'manifest_invalid_json', __( 'Update manifest JSON must include valid "version" and "package" fields.', '${slug}' ) );
		}

		$package = trim( (string) $data['package'] );
		if ( ! ${fn}_updater_is_safe_https_url( $package ) ) {
			return new WP_Error( 'manifest_unsafe_package', __( 'Update manifest "package" must be a public HTTPS ZIP URL.', '${slug}' ) );
		}

		return array(
			'version'      => ltrim( trim( (string) $data['version'] ), 'vV' ),
			'package'      => $package,
			'url'          => ! empty( $data['url'] ) && ${fn}_updater_is_safe_https_url( (string) $data['url'] ) ? (string) $data['url'] : $manifest_url,
			'requires'     => ! empty( $data['requires'] ) ? sanitize_text_field( (string) $data['requires'] ) : '6.5',
			'requires_php' => ! empty( $data['requires_php'] ) ? sanitize_text_field( (string) $data['requires_php'] ) : '8.0',
			'source'       => 'json-manifest',
			'source_label' => 'Custom HTTPS JSON Manifest',
		);
	}
}

if ( ! function_exists( '${fn}_updater_get_remote_release' ) ) {
	/**
	 * Fetch and cache the latest remote theme release across configured sources.
	 *
	 * @param bool $force Bypass transient cache when true.
	 * @return array<string, mixed>
	 */
	function ${fn}_updater_get_remote_release( $force = false ) {
		$cache_key = '${fn}_theme_update_cache';
		if ( ! $force ) {
			$cached = get_site_transient( $cache_key );
			if ( is_array( $cached ) && isset( $cached['checked_at'] ) ) {
				return $cached;
			}
		}

		$cfg     = ${fn}_updater_get_config();
		$mode    = isset( $cfg['source_mode'] ) ? (string) $cfg['source_mode'] : 'github';
		$primary = isset( $cfg['primary_source'] ) ? (string) $cfg['primary_source'] : 'github';

		$candidates = array();
		$errors     = array();

		$try_github = function () use ( $cfg, &$candidates, &$errors ) {
			if ( empty( $cfg['github_repo_url'] ) ) {
				return;
			}
			$res = ${fn}_updater_fetch_github( $cfg['github_repo_url'], $cfg['github_branch'], $cfg['github_token'] );
			if ( is_wp_error( $res ) ) {
				$errors[] = 'GitHub: ' . $res->get_error_message();
			} else {
				$candidates['github'] = $res;
			}
		};

		$try_drive = function () use ( $cfg, &$candidates, &$errors ) {
			if ( empty( $cfg['gdrive_folder'] ) ) {
				return;
			}
			$res = ${fn}_updater_fetch_google_drive( $cfg['gdrive_folder'], $cfg['gdrive_api_key'] );
			if ( is_wp_error( $res ) ) {
				$errors[] = 'Google Drive: ' . $res->get_error_message();
			} else {
				$candidates['google-drive'] = $res;
			}
		};

		if ( 'github' === $mode ) {
			$try_github();
		} elseif ( 'google-drive' === $mode ) {
			$try_drive();
		} elseif ( 'github-and-drive' === $mode ) {
			if ( 'google-drive' === $primary ) {
				$try_drive();
				$try_github();
			} else {
				$try_github();
				$try_drive();
			}
		} elseif ( 'json-manifest' === $mode && ! empty( $cfg['manifest_url'] ) ) {
			$res = ${fn}_updater_fetch_manifest( $cfg['manifest_url'] );
			if ( is_wp_error( $res ) ) {
				$errors[] = 'JSON Manifest: ' . $res->get_error_message();
			} else {
				$candidates['json-manifest'] = $res;
			}
		}

		$winner = null;
		if ( count( $candidates ) === 1 ) {
			$winner = reset( $candidates );
		} elseif ( count( $candidates ) > 1 ) {
			$first_key = isset( $candidates[ $primary ] ) ? $primary : array_key_first( $candidates );
			$winner    = $candidates[ $first_key ];
			foreach ( $candidates as $key => $cand ) {
				if ( $key === $first_key ) {
					continue;
				}
				if ( version_compare( (string) $cand['version'], (string) $winner['version'], '>' ) ) {
					$winner = $cand;
				}
			}
		}

		if ( is_array( $winner ) ) {
			$payload = array(
				'ok'         => true,
				'checked_at' => time(),
				'release'    => $winner,
				'error'      => '',
			);
			set_site_transient( $cache_key, $payload, 12 * HOUR_IN_SECONDS );
			return $payload;
		}

		$payload = array(
			'ok'         => false,
			'checked_at' => time(),
			'release'    => null,
			'error'      => ! empty( $errors ) ? implode( ' | ', $errors ) : __( 'No valid theme update source is configured yet.', '${slug}' ),
		);
		// Short 15-minute error backoff so transient network blips do not stall WP Admin.
		set_site_transient( $cache_key, $payload, 15 * MINUTE_IN_SECONDS );
		return $payload;
	}
}

if ( ! function_exists( '${fn}_updater_inject_update_transient' ) ) {
	/**
	 * Inject theme updates into WordPress core's update_themes transient.
	 *
	 * @param object $transient WordPress update_themes transient object.
	 * @return object
	 */
	function ${fn}_updater_inject_update_transient( $transient ) {
		if ( ! is_object( $transient ) || empty( $transient->checked ) ) {
			return $transient;
		}

		$theme_slug    = get_template();
		$theme_obj     = wp_get_theme( $theme_slug );
		$local_version = $theme_obj->exists() ? (string) $theme_obj->get( 'Version' ) : '1.0.0';
		$result        = ${fn}_updater_get_remote_release( false );

		if ( empty( $result['ok'] ) || empty( $result['release'] ) || ! is_array( $result['release'] ) ) {
			return $transient;
		}

		$rel = $result['release'];
		if ( empty( $rel['version'] ) || empty( $rel['package'] ) ) {
			return $transient;
		}

		$item = array(
			'theme'        => $theme_slug,
			'new_version'  => (string) $rel['version'],
			'url'          => (string) $rel['url'],
			'package'      => (string) $rel['package'],
			'requires'     => ! empty( $rel['requires'] ) ? (string) $rel['requires'] : '6.5',
			'requires_php' => ! empty( $rel['requires_php'] ) ? (string) $rel['requires_php'] : '8.0',
		);

		if ( version_compare( (string) $rel['version'], $local_version, '>' ) ) {
			if ( ! isset( $transient->response ) || ! is_array( $transient->response ) ) {
				$transient->response = array();
			}
			$transient->response[ $theme_slug ] = $item;
			if ( isset( $transient->no_update[ $theme_slug ] ) ) {
				unset( $transient->no_update[ $theme_slug ] );
			}
		} else {
			if ( ! isset( $transient->no_update ) || ! is_array( $transient->no_update ) ) {
				$transient->no_update = array();
			}
			$transient->no_update[ $theme_slug ] = $item;
			if ( isset( $transient->response[ $theme_slug ] ) ) {
				unset( $transient->response[ $theme_slug ] );
			}
		}

		return $transient;
	}
}
add_filter( 'pre_set_site_transient_update_themes', '${fn}_updater_inject_update_transient' );

if ( ! function_exists( '${fn}_updater_attach_github_auth' ) ) {
	/**
	 * Attach optional GitHub Bearer token ONLY to GitHub download hosts for private theme repos.
	 *
	 * @param array<string, mixed> $args HTTP request args.
	 * @param string               $url  Request URL.
	 * @return array<string, mixed>
	 */
	function ${fn}_updater_attach_github_auth( $args, $url ) {
		$cfg   = ${fn}_updater_get_config();
		$token = isset( $cfg['github_token'] ) ? trim( (string) $cfg['github_token'] ) : '';
		if ( '' === $token || empty( $cfg['github_repo_url'] ) ) {
			return $args;
		}
		$repo = ${fn}_updater_parse_github_repo( $cfg['github_repo_url'] );
		if ( ! $repo ) {
			return $args;
		}
		$parts = wp_parse_url( (string) $url );
		$host  = isset( $parts['host'] ) ? strtolower( (string) $parts['host'] ) : '';
		$path  = isset( $parts['path'] ) ? (string) $parts['path'] : '';
		if (
			( 'api.github.com' === $host || 'github.com' === $host ) &&
			false !== stripos( $path, '/' . $repo['owner'] . '/' . $repo['repo'] )
		) {
			if ( ! isset( $args['headers'] ) || ! is_array( $args['headers'] ) ) {
				$args['headers'] = array();
			}
			if ( empty( $args['headers']['Authorization'] ) ) {
				$args['headers']['Authorization'] = 'Bearer ' . $token;
			}
			if ( false !== stripos( $path, '/releases/assets/' ) ) {
				$args['headers']['Accept'] = 'application/octet-stream';
			}
		}
		return $args;
	}
}
add_filter( 'http_request_args', '${fn}_updater_attach_github_auth', 10, 2 );

if ( ! function_exists( '${fn}_updater_normalize_source_dir' ) ) {
	/**
	 * Normalize extracted GitHub (owner-repo-hash) or Google Drive (theme-1.2.0) ZIP
	 * folder names to match the active theme directory slug so WordPress updates cleanly in-place.
	 *
	 * @param string               $source        Extracted temporary source folder.
	 * @param string               $remote_source Remote temp parent folder.
	 * @param WP_Upgrader          $upgrader      WordPress upgrader instance.
	 * @param array<string, mixed> $hook_extra    Extra context.
	 * @return string|WP_Error
	 */
	function ${fn}_updater_normalize_source_dir( $source, $remote_source, $upgrader, $hook_extra = array() ) {
		global $wp_filesystem;

		$theme_slug = get_template();
		if ( empty( $hook_extra['theme'] ) || $theme_slug !== $hook_extra['theme'] ) {
			return $source;
		}
		if ( ! $wp_filesystem || ! is_object( $wp_filesystem ) ) {
			return $source;
		}

		$source_clean  = untrailingslashit( (string) $source );
		$desired_dir   = trailingslashit( untrailingslashit( (string) $remote_source ) ) . $theme_slug;

		// Handle archives that contain one nested theme directory (e.g. wrapper/my-theme/style.css).
		if ( ! $wp_filesystem->exists( trailingslashit( $source_clean ) . 'style.css' ) ) {
			$nested = $wp_filesystem->dirlist( $source_clean );
			if ( is_array( $nested ) ) {
				foreach ( $nested as $entry_name => $entry_meta ) {
					if ( isset( $entry_meta['type'] ) && 'd' === $entry_meta['type'] ) {
						$candidate = trailingslashit( $source_clean ) . $entry_name;
						if ( $wp_filesystem->exists( trailingslashit( $candidate ) . 'style.css' ) ) {
							$source_clean = $candidate;
							break;
						}
					}
				}
			}
		}

		if ( untrailingslashit( $source_clean ) === untrailingslashit( $desired_dir ) ) {
			return trailingslashit( $desired_dir );
		}

		if ( $wp_filesystem->exists( $desired_dir ) ) {
			$wp_filesystem->delete( $desired_dir, true );
		}

		if ( $wp_filesystem->move( $source_clean, $desired_dir ) ) {
			return trailingslashit( $desired_dir );
		}

		return $source;
	}
}
add_filter( 'upgrader_source_selection', '${fn}_updater_normalize_source_dir', 10, 4 );

if ( ! function_exists( '${fn}_updater_clear_cache_after_upgrade' ) ) {
	/**
	 * Clear cached theme update metadata whenever WordPress completes a theme upgrade.
	 *
	 * @param WP_Upgrader          $upgrader Upgrader instance.
	 * @param array<string, mixed> $options  Upgrade options.
	 */
	function ${fn}_updater_clear_cache_after_upgrade( $upgrader, $options ) {
		if ( isset( $options['type'] ) && 'theme' === $options['type'] ) {
			delete_site_transient( '${fn}_theme_update_cache' );
		}
	}
}
add_action( 'upgrader_process_complete', '${fn}_updater_clear_cache_after_upgrade', 10, 2 );

if ( ! function_exists( '${fn}_handle_manual_theme_update_check' ) ) {
	/**
	 * Admin-post handler to force an immediate check against GitHub / Google Drive / JSON manifest.
	 */
	function ${fn}_handle_manual_theme_update_check() {
		if ( ! current_user_can( 'update_themes' ) ) {
			wp_die( esc_html__( 'You do not have permission to check for theme updates.', '${slug}' ) );
		}
		check_admin_referer( '${fn}_check_theme_update' );

		delete_site_transient( '${fn}_theme_update_cache' );
		${fn}_updater_get_remote_release( true );
		wp_update_themes();

		wp_safe_redirect(
			add_query_arg(
				array(
					'page'            => '${slug}-theme-setup',
					'updater_checked' => '1',
				),
				admin_url( 'themes.php' )
			)
		);
		exit;
	}
}
add_action( 'admin_post_${fn}_check_theme_update', '${fn}_handle_manual_theme_update_check' );

if ( ! function_exists( '${fn}_handle_save_theme_updater_settings' ) ) {
	/**
	 * Admin-post handler to save optional WP Admin updater source overrides or private credentials.
	 */
	function ${fn}_handle_save_theme_updater_settings() {
		if ( ! current_user_can( 'update_themes' ) ) {
			wp_die( esc_html__( 'You do not have permission to configure theme updates.', '${slug}' ) );
		}
		check_admin_referer( '${fn}_save_updater_settings' );

		$existing = get_option( '${fn}_theme_updater_settings', array() );
		if ( ! is_array( $existing ) ) {
			$existing = array();
		}

		$allowed_modes = array( 'github', 'google-drive', 'github-and-drive', 'json-manifest' );
		$mode          = isset( $_POST['source_mode'] ) ? sanitize_key( (string) wp_unslash( $_POST['source_mode'] ) ) : 'github';
		if ( ! in_array( $mode, $allowed_modes, true ) ) {
			$mode = 'github';
		}

		$primary = isset( $_POST['primary_source'] ) ? sanitize_key( (string) wp_unslash( $_POST['primary_source'] ) ) : 'github';
		if ( 'google-drive' !== $primary ) {
			$primary = 'github';
		}

		$raw_gh       = isset( $_POST['github_repo_url'] ) ? esc_url_raw( trim( (string) wp_unslash( $_POST['github_repo_url'] ) ) ) : '';
		$raw_branch   = isset( $_POST['github_branch'] ) ? sanitize_text_field( (string) wp_unslash( $_POST['github_branch'] ) ) : 'main';
		$raw_drive    = isset( $_POST['gdrive_folder'] ) ? esc_url_raw( trim( (string) wp_unslash( $_POST['gdrive_folder'] ) ) ) : '';
		$raw_manifest = isset( $_POST['manifest_url'] ) ? esc_url_raw( trim( (string) wp_unslash( $_POST['manifest_url'] ) ) ) : '';

		$gh_parsed = ${fn}_updater_parse_github_repo( $raw_gh );
		$drive_id  = ${fn}_updater_parse_drive_folder_id( $raw_drive );

		$branch = preg_replace( '/[^a-zA-Z0-9._\\/-]/', '', $raw_branch );
		$branch = '' !== trim( (string) $branch ) ? trim( (string) $branch ) : 'main';

		$gh_token = isset( $existing['github_token'] ) ? (string) $existing['github_token'] : '';
		if ( ! empty( $_POST['clear_github_token'] ) ) {
			$gh_token = '';
		} elseif ( isset( $_POST['github_token'] ) && '' !== trim( (string) wp_unslash( $_POST['github_token'] ) ) ) {
			$gh_token = sanitize_text_field( trim( (string) wp_unslash( $_POST['github_token'] ) ) );
		}

		$drive_key = isset( $existing['gdrive_api_key'] ) ? (string) $existing['gdrive_api_key'] : '';
		if ( ! empty( $_POST['clear_gdrive_api_key'] ) ) {
			$drive_key = '';
		} elseif ( isset( $_POST['gdrive_api_key'] ) && '' !== trim( (string) wp_unslash( $_POST['gdrive_api_key'] ) ) ) {
			$drive_key = sanitize_text_field( trim( (string) wp_unslash( $_POST['gdrive_api_key'] ) ) );
		}

		update_option(
			'${fn}_theme_updater_settings',
			array(
				'source_mode'     => $mode,
				'primary_source'  => $primary,
				'github_repo_url' => $gh_parsed ? $gh_parsed['url'] : '',
				'github_branch'   => $branch,
				'gdrive_folder'   => '' !== $drive_id ? 'https://drive.google.com/drive/folders/' . $drive_id : '',
				'manifest_url'    => ${fn}_updater_is_safe_https_url( $raw_manifest ) ? $raw_manifest : '',
				'github_token'    => $gh_token,
				'gdrive_api_key'  => $drive_key,
			),
			false
		);

		delete_site_transient( '${fn}_theme_update_cache' );

		wp_safe_redirect(
			add_query_arg(
				array(
					'page'          => '${slug}-theme-setup',
					'updater_saved' => '1',
				),
				admin_url( 'themes.php' )
			)
		);
		exit;
	}
}
add_action( 'admin_post_${fn}_save_theme_updater_settings', '${fn}_handle_save_theme_updater_settings' );

if ( ! function_exists( '${fn}_render_theme_updater_card' ) ) {
	/**
	 * Render the Theme Auto-Updates card inside Appearance -> Theme Setup.
	 */
	function ${fn}_render_theme_updater_card() {
		if ( ! current_user_can( 'update_themes' ) ) {
			return;
		}

		$theme_slug    = get_template();
		$theme_obj     = wp_get_theme( $theme_slug );
		$local_version = $theme_obj->exists() ? (string) $theme_obj->get( 'Version' ) : '1.0.0';
		$cfg           = ${fn}_updater_get_config();
		$cached        = get_site_transient( '${fn}_theme_update_cache' );
		$release       = ( is_array( $cached ) && ! empty( $cached['ok'] ) && is_array( $cached['release'] ) ) ? $cached['release'] : null;
		$has_update    = $release && ! empty( $release['version'] ) && version_compare( (string) $release['version'], $local_version, '>' );
		$check_url     = wp_nonce_url( admin_url( 'admin-post.php?action=${fn}_check_theme_update' ), '${fn}_check_theme_update' );
		$updates_url   = admin_url( 'update-core.php' );
		$gh_has_token  = '' !== trim( (string) $cfg['github_token'] );
		$gd_has_key    = '' !== trim( (string) $cfg['gdrive_api_key'] );
		?>
		<section id="${fn}-theme-updater-step" style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:10px;padding:20px;margin-top:18px;">
			<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;">
				<div>
					<h2 style="margin:0 0 4px;font-size:16px;color:#0F172A;">
						<?php esc_html_e( 'Step 4 — Automatic Theme Updates', '${slug}' ); ?>
					</h2>
					<p style="margin:0;color:#475569;font-size:13px;">
						<?php esc_html_e( 'Updates for ${safeThemeName} appear natively in Dashboard -> Updates and Appearance -> Themes just like your plugins.', '${slug}' ); ?>
					</p>
				</div>
				<span style="font-size:12px;font-weight:600;padding:4px 10px;border-radius:6px;background:<?php echo $has_update ? '#FEF3C7' : '#ECFDF5'; ?>;color:<?php echo $has_update ? '#B45309' : '#047857'; ?>;">
					<?php
					if ( $has_update ) {
						printf(
							/* translators: %s: remote theme version */
							esc_html__( 'Update Available: v%s', '${slug}' ),
							esc_html( (string) $release['version'] )
						);
					} elseif ( $release ) {
						printf(
							/* translators: %s: installed version */
							esc_html__( 'Up to Date (v%s)', '${slug}' ),
							esc_html( $local_version )
						);
					} else {
						printf(
							/* translators: %s: installed version */
							esc_html__( 'Installed v%s', '${slug}' ),
							esc_html( $local_version )
						);
					}
					?>
				</span>
			</div>

			<?php if ( ! empty( $_GET['updater_checked'] ) ) : ?>
				<div class="notice notice-info inline" style="margin:0 0 12px;"><p><?php esc_html_e( 'Checked remote update source(s) and refreshed WordPress theme updates.', '${slug}' ); ?></p></div>
			<?php endif; ?>
			<?php if ( ! empty( $_GET['updater_saved'] ) ) : ?>
				<div class="notice notice-success inline" style="margin:0 0 12px;"><p><?php esc_html_e( 'Theme updater settings saved. Click "Check for Updates Now" to test.', '${slug}' ); ?></p></div>
			<?php endif; ?>
			<?php if ( is_array( $cached ) && empty( $cached['ok'] ) && ! empty( $cached['error'] ) ) : ?>
				<div class="notice notice-warning inline" style="margin:0 0 12px;"><p><?php echo esc_html( (string) $cached['error'] ); ?></p></div>
			<?php endif; ?>

			<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;padding:12px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;margin-bottom:14px;font-size:12px;">
				<div>
					<strong style="display:block;color:#64748B;margin-bottom:2px;"><?php esc_html_e( 'Installed Version', '${slug}' ); ?></strong>
					<span style="color:#0F172A;font-weight:600;">v<?php echo esc_html( $local_version ); ?></span>
				</div>
				<div>
					<strong style="display:block;color:#64748B;margin-bottom:2px;"><?php esc_html_e( 'Latest Remote Release', '${slug}' ); ?></strong>
					<span style="color:#0F172A;font-weight:600;">
						<?php echo $release ? esc_html( 'v' . (string) $release['version'] . ' (' . (string) $release['source_label'] . ')' ) : esc_html__( 'Not checked yet', '${slug}' ); ?>
					</span>
				</div>
				<div>
					<strong style="display:block;color:#64748B;margin-bottom:2px;"><?php esc_html_e( 'Active Mode', '${slug}' ); ?></strong>
					<span style="color:#0F172A;font-weight:600;"><?php echo esc_html( (string) $cfg['source_mode'] ); ?></span>
				</div>
			</div>

			<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
				<a class="button button-primary" href="<?php echo esc_url( $check_url ); ?>">
					<?php esc_html_e( 'Check for Updates Now', '${slug}' ); ?>
				</a>
				<a class="button button-secondary" href="<?php echo esc_url( $updates_url ); ?>">
					<?php esc_html_e( 'Open Dashboard -> Updates', '${slug}' ); ?>
				</a>
			</div>

			<details style="border-top:1px solid #E2E8F0;padding-top:12px;">
				<summary style="cursor:pointer;font-size:13px;font-weight:600;color:#0F172A;">
					<?php esc_html_e( 'Update Source & Private Credentials (Optional Overrides)', '${slug}' ); ?>
				</summary>
				<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" style="margin-top:12px;display:grid;gap:10px;max-width:680px;">
					<input type="hidden" name="action" value="${fn}_save_theme_updater_settings" />
					<?php wp_nonce_field( '${fn}_save_updater_settings' ); ?>

					<div>
						<label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;"><?php esc_html_e( 'Update Source Mode', '${slug}' ); ?></label>
						<select name="source_mode" style="min-width:240px;">
							<option value="github" <?php selected( $cfg['source_mode'], 'github' ); ?>><?php esc_html_e( 'GitHub Repository (Releases / Branch)', '${slug}' ); ?></option>
							<option value="google-drive" <?php selected( $cfg['source_mode'], 'google-drive' ); ?>><?php esc_html_e( 'Google Drive Shared Folder', '${slug}' ); ?></option>
							<option value="github-and-drive" <?php selected( $cfg['source_mode'], 'github-and-drive' ); ?>><?php esc_html_e( 'GitHub + Google Drive Folder (Dual Source)', '${slug}' ); ?></option>
							<option value="json-manifest" <?php selected( $cfg['source_mode'], 'json-manifest' ); ?>><?php esc_html_e( 'Custom HTTPS JSON Manifest', '${slug}' ); ?></option>
						</select>
					</div>

					<div>
						<label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;"><?php esc_html_e( 'GitHub Repository URL', '${slug}' ); ?></label>
						<input type="url" name="github_repo_url" value="<?php echo esc_attr( (string) $cfg['github_repo_url'] ); ?>" placeholder="https://github.com/owner/theme-repo" class="regular-text" />
					</div>

					<div style="display:flex;flex-wrap:wrap;gap:12px;">
						<div>
							<label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;"><?php esc_html_e( 'GitHub Branch (Fallback)', '${slug}' ); ?></label>
							<input type="text" name="github_branch" value="<?php echo esc_attr( (string) $cfg['github_branch'] ); ?>" placeholder="main" style="width:160px;" />
						</div>
						<div>
							<label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;"><?php esc_html_e( 'Primary Source (Dual Mode)', '${slug}' ); ?></label>
							<select name="primary_source">
								<option value="github" <?php selected( $cfg['primary_source'], 'github' ); ?>><?php esc_html_e( 'GitHub', '${slug}' ); ?></option>
								<option value="google-drive" <?php selected( $cfg['primary_source'], 'google-drive' ); ?>><?php esc_html_e( 'Google Drive', '${slug}' ); ?></option>
							</select>
						</div>
					</div>

					<div>
						<label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;"><?php esc_html_e( 'Google Drive Shared Folder URL', '${slug}' ); ?></label>
						<input type="url" name="gdrive_folder" value="<?php echo esc_attr( (string) $cfg['gdrive_folder'] ); ?>" placeholder="https://drive.google.com/drive/folders/YOUR_FOLDER_ID" class="regular-text" />
						<p class="description" style="margin:3px 0 0;font-size:11px;"><?php esc_html_e( 'Share folder as "Anyone with the link can view" and drop ${slug}-X.Y.Z.zip (and optional theme-update.json) inside.', '${slug}' ); ?></p>
					</div>

					<div>
						<label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;"><?php esc_html_e( 'Custom HTTPS JSON Manifest URL', '${slug}' ); ?></label>
						<input type="url" name="manifest_url" value="<?php echo esc_attr( (string) $cfg['manifest_url'] ); ?>" placeholder="https://updates.example.com/theme-update.json" class="regular-text" />
					</div>

					<div>
						<label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">
							<?php esc_html_e( 'Private GitHub Token (Optional — or define ${fnUpper}_GITHUB_TOKEN in wp-config.php)', '${slug}' ); ?>
						</label>
						<input type="password" name="github_token" value="" autocomplete="new-password" placeholder="<?php echo $gh_has_token ? esc_attr__( 'Configured — leave blank to keep', '${slug}' ) : 'github_pat_...'; ?>" class="regular-text" />
						<?php if ( $gh_has_token && ! defined( '${fnUpper}_GITHUB_TOKEN' ) ) : ?>
							<label style="margin-left:8px;font-size:12px;"><input type="checkbox" name="clear_github_token" value="1" /> <?php esc_html_e( 'Remove saved token', '${slug}' ); ?></label>
						<?php endif; ?>
					</div>

					<div>
						<label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">
							<?php esc_html_e( 'Google Drive API Key (Optional — or define ${fnUpper}_GDRIVE_API_KEY in wp-config.php)', '${slug}' ); ?>
						</label>
						<input type="password" name="gdrive_api_key" value="" autocomplete="new-password" placeholder="<?php echo $gd_has_key ? esc_attr__( 'Configured — leave blank to keep', '${slug}' ) : 'AIza...'; ?>" class="regular-text" />
						<?php if ( $gd_has_key && ! defined( '${fnUpper}_GDRIVE_API_KEY' ) ) : ?>
							<label style="margin-left:8px;font-size:12px;"><input type="checkbox" name="clear_gdrive_api_key" value="1" /> <?php esc_html_e( 'Remove saved API key', '${slug}' ); ?></label>
						<?php endif; ?>
					</div>

					<div>
						<button type="submit" class="button button-secondary"><?php esc_html_e( 'Save Updater Settings', '${slug}' ); ?></button>
					</div>
				</form>
			</details>
		</section>
		<?php
	}
}
`;
}
