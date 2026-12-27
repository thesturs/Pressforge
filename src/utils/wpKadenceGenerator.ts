import type {
  FooterWidgetItem,
  GeneratedThemeFile,
  HeaderWidgetItem,
  HeaderWidgetZone,
  WordPressThemeBlueprint,
} from '../types/theme';
import {
  buildCopyrightShortcodeTemplate,
  resolveEffectiveFooterWidgets,
  resolveEffectiveHeaderWidgets,
  sanitizeWidgetUrl,
} from './chromeWidgets';
import {
  escapeHtml,
  escapePhpSingleQuoted,
  resolveCustomFieldsConfig,
  resolveHeaderHeightConfig,
  resolveKadenceConfig,
  resolveSeoConfig,
  sanitizePhpPrefix,
} from './sanitizers';
import { buildGoogleFontsCssUrl, getFontFallbackStack } from './typographyPairings';
import { deriveKadencePalette } from './kadencePalette';

function makeFile(
  path: string,
  language: GeneratedThemeFile['language'],
  content: string,
  category: GeneratedThemeFile['category'],
): GeneratedThemeFile {
  return {
    path,
    language,
    content,
    sizeBytes: new TextEncoder().encode(content).length,
    category,
  };
}

function buildKadenceLayoutComponent(bp: WordPressThemeBlueprint, fn: string, slug: string): string {
  const k = resolveKadenceConfig(bp.ecosystem);
  return `<?php
/**
 * Kadence Architecture Standard — Modular Layout & Container Component.
 *
 * Resolves global Customizer defaults, per-page Post Settings metabox overrides,
 * and filterable sidebar/container modes with zero external parent dependency.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! function_exists( '${fn}_get_sidebar_layout' ) ) {
	/**
	 * Resolve effective sidebar layout: no-sidebar | right-sidebar | left-sidebar.
	 */
	function ${fn}_get_sidebar_layout() {
		$default = get_theme_mod( '${fn}_sidebar_layout', '${escapePhpSingleQuoted(k.defaultSidebarLayout)}' );

		if ( is_singular() ) {
			$meta = get_post_meta( get_queried_object_id(), '_kad_post_layout_sidebar', true );
			if ( in_array( $meta, array( 'no-sidebar', 'right-sidebar', 'left-sidebar' ), true ) ) {
				$default = $meta;
			}
		}

		if ( function_exists( 'is_woocommerce' ) && ( is_cart() || is_checkout() || is_account_page() ) ) {
			$default = 'no-sidebar';
		}

		$allowed = array( 'no-sidebar', 'right-sidebar', 'left-sidebar' );
		if ( ! in_array( $default, $allowed, true ) ) {
			$default = 'no-sidebar';
		}

		/**
		 * Filter the resolved sidebar layout (Kadence-compatible contract).
		 */
		return apply_filters( '${fn}_sidebar_layout', apply_filters( 'kadence_sidebar_layout', $default ) );
	}
}

if ( ! function_exists( '${fn}_get_content_container' ) ) {
	/**
	 * Resolve effective content container width mode: normal | narrow | full-width.
	 */
	function ${fn}_get_content_container() {
		$default = get_theme_mod( '${fn}_content_container', '${escapePhpSingleQuoted(k.contentContainerMode)}' );

		if ( is_singular() ) {
			$meta = get_post_meta( get_queried_object_id(), '_kad_post_content_style', true );
			if ( in_array( $meta, array( 'normal', 'narrow', 'full-width' ), true ) ) {
				$default = $meta;
			}
		}

		$allowed = array( 'normal', 'narrow', 'full-width' );
		if ( ! in_array( $default, $allowed, true ) ) {
			$default = 'normal';
		}

		return apply_filters( '${fn}_content_container', apply_filters( 'kadence_content_width_style', $default ) );
	}
}

if ( ! function_exists( '${fn}_is_element_disabled' ) ) {
	/**
	 * Check whether a structural chrome element is disabled via Post Settings metabox.
	 * Supported keys: header | title | featured_image | footer
	 */
	function ${fn}_is_element_disabled( $element ) {
		if ( ! is_singular() ) {
			return false;
		}
		$allowed = array( 'header', 'title', 'featured_image', 'footer' );
		if ( ! in_array( $element, $allowed, true ) ) {
			return false;
		}
		$disabled = get_post_meta( get_queried_object_id(), '_kad_disable_' . $element, true ) === '1';
		return (bool) apply_filters( '${fn}_is_element_disabled', $disabled, $element );
	}
}

if ( ! function_exists( '${fn}_kadence_body_classes' ) ) {
	/**
	 * Append Kadence-style layout, container, and sidebar body classes.
	 */
	function ${fn}_kadence_body_classes( $classes ) {
		$sidebar   = ${fn}_get_sidebar_layout();
		$container = ${fn}_get_content_container();

		$classes[] = 'kadence-architecture-standalone';
		$classes[] = 'pf-layout-' . sanitize_html_class( $sidebar );
		$classes[] = 'pf-container-' . sanitize_html_class( $container );
		$classes[] = 'content-width-' . sanitize_html_class( $container );

		if ( 'no-sidebar' !== $sidebar && is_active_sidebar( 'primary-sidebar' ) ) {
			$classes[] = 'has-sidebar';
			$classes[] = 'has-' . sanitize_html_class( $sidebar );
		} else {
			$classes[] = 'no-sidebar';
		}

		if ( is_singular() && ${fn}_is_element_disabled( 'title' ) ) {
			$classes[] = 'content-title-style-hide';
		}

		return $classes;
	}
}
add_filter( 'body_class', '${fn}_kadence_body_classes' );
`;
}

function buildKadenceHooksComponent(fn: string, slug: string): string {
  return `<?php
/**
 * Kadence Architecture Standard — Canonical Hook Dispatchers.
 *
 * Exposes standard Kadence-compatible action hooks across header, content,
 * single entries, sidebars, and footer so custom plugins and Kadence Elements
 * attach cleanly without modifying template files.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! function_exists( '${fn}_do_before_header' ) ) {
	function ${fn}_do_before_header() {
		do_action( 'kadence_before_header' );
	}
}

if ( ! function_exists( '${fn}_do_after_header' ) ) {
	function ${fn}_do_after_header() {
		do_action( 'kadence_after_header' );
	}
}

if ( ! function_exists( '${fn}_do_before_content' ) ) {
	function ${fn}_do_before_content() {
		do_action( 'kadence_before_content' );
		do_action( 'kadence_before_main_content' );
	}
}

if ( ! function_exists( '${fn}_do_after_content' ) ) {
	function ${fn}_do_after_content() {
		do_action( 'kadence_after_main_content' );
		do_action( 'kadence_after_content' );
	}
}

if ( ! function_exists( '${fn}_do_single_content_before' ) ) {
	function ${fn}_do_single_content_before() {
		do_action( 'kadence_single_before_inner_content' );
	}
}

if ( ! function_exists( '${fn}_do_single_content_after' ) ) {
	function ${fn}_do_single_content_after() {
		do_action( 'kadence_single_after_inner_content' );
		do_action( 'kadence_single_content' );
	}
}

if ( ! function_exists( '${fn}_do_before_footer' ) ) {
	function ${fn}_do_before_footer() {
		do_action( 'kadence_before_footer' );
	}
}

if ( ! function_exists( '${fn}_do_after_footer' ) ) {
	function ${fn}_do_after_footer() {
		do_action( 'kadence_after_footer' );
	}
}

if ( ! function_exists( '${fn}_render_primary_sidebar' ) ) {
	/**
	 * Render primary sidebar when layout allows and widgets are active.
	 */
	function ${fn}_render_primary_sidebar() {
		if ( ! function_exists( '${fn}_get_sidebar_layout' ) ) {
			return;
		}
		$layout = ${fn}_get_sidebar_layout();
		if ( 'no-sidebar' === $layout || ! is_active_sidebar( 'primary-sidebar' ) ) {
			return;
		}
		?>
		<aside id="secondary" class="widget-area primary-sidebar pf-sidebar pf-sidebar--<?php echo esc_attr( $layout ); ?>" role="complementary" aria-label="<?php esc_attr_e( 'Primary Sidebar', '${slug}' ); ?>">
			<?php
			do_action( 'kadence_before_sidebar' );
			dynamic_sidebar( 'primary-sidebar' );
			do_action( 'kadence_after_sidebar' );
			?>
		</aside>
		<?php
	}
}
add_action( 'kadence_sidebar', '${fn}_render_primary_sidebar' );
add_action( '${fn}_sidebars', '${fn}_render_primary_sidebar' );
`;
}

function buildKadenceStylesComponent(bp: WordPressThemeBlueprint, fn: string, slug: string): string {
  const k = resolveKadenceConfig(bp.ecosystem);
  const headerCfg = resolveHeaderHeightConfig(bp.chrome);
  const lightPalette = deriveKadencePalette(bp.colors);
  const darkPalette = deriveKadencePalette(bp.darkMode.colors);
  const displayStack = getFontFallbackStack(bp.typography.displayFont);
  const bodyStack = getFontFallbackStack(bp.typography.bodyFont);
  const narrowWidth = Math.min(842, Math.round(bp.typography.containerMaxPx * 0.72));

  return `<?php
/**
 * Kadence Architecture Standard — Global Palette & Dynamic Inline Styles Compiler.
 *
 * Emits --global-palette1..9 CSS variables, typography families, container widths
 * (normal, narrow, full-width), 3-row header/footer builder geometry, and sidebar
 * layout rules into a single minified inline stylesheet via wp_add_inline_style().
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! class_exists( '${fn}_Kadence_Dynamic_CSS' ) ) {
	/**
	 * Minimal CSS compiler mirroring Kadence_CSS behavior.
	 */
	class ${fn}_Kadence_Dynamic_CSS {
		/** @var string */
		private $selector = '';

		/** @var string */
		private $css = '';

		/** @var string */
		private $output = '';

		/** @var string|null */
		private $media_query = null;

		/** @var string */
		private $media_query_output = '';

		public function set_selector( $selector ) {
			$this->add_selector_rules_to_output();
			$this->selector = $selector;
			return $this;
		}

		public function add_property( $property, $value ) {
			if ( '' === $value || null === $value ) {
				return $this;
			}
			$this->css .= $property . ':' . $value . ';';
			return $this;
		}

		public function start_media_query( $query ) {
			$this->add_selector_rules_to_output();
			$this->media_query = $query;
			return $this;
		}

		public function stop_media_query() {
			$this->add_selector_rules_to_output();
			if ( $this->media_query && $this->media_query_output ) {
				$this->output .= $this->media_query . '{' . $this->media_query_output . '}';
			}
			$this->media_query        = null;
			$this->media_query_output = '';
			return $this;
		}

		private function add_selector_rules_to_output() {
			if ( ! $this->css ) {
				return;
			}
			$block = $this->selector . '{' . $this->css . '}';
			if ( $this->media_query ) {
				$this->media_query_output .= $block;
			} else {
				$this->output .= $block;
			}
			$this->css = '';
		}

		public function css_output() {
			$this->add_selector_rules_to_output();
			return $this->output;
		}
	}
}

if ( ! function_exists( '${fn}_build_kadence_dynamic_css' ) ) {
	/**
	 * Build minified Kadence-compatible Global Palette & layout CSS.
	 */
	function ${fn}_build_kadence_dynamic_css() {
		$css = new ${fn}_Kadence_Dynamic_CSS();

		$container_max  = absint( get_theme_mod( '${fn}_container_width', ${bp.typography.containerMaxPx} ) );
		$container_max  = max( 960, min( 1440, $container_max ) );
		$narrow_max     = max( 640, min( 960, absint( round( $container_max * 0.72 ) ) ) );
		$header_desktop = max( 56, min( 140, absint( get_theme_mod( '${fn}_header_height_desktop', ${headerCfg.desktopHeightPx} ) ) ) );
		$header_mobile  = max( 48, min( 96, absint( get_theme_mod( '${fn}_header_height_mobile', ${headerCfg.mobileHeightPx} ) ) ) );
		$header_shrink  = max( 44, min( $header_desktop, absint( get_theme_mod( '${fn}_header_shrink_height', ${headerCfg.shrinkHeightPx} ) ) ) );
		$header_mshrink = max( 44, min( $header_mobile, absint( round( $header_mobile - max( 0, $header_desktop - $header_shrink ) * 0.5 ) ) ) );

		$palette1 = sanitize_hex_color( get_theme_mod( '${fn}_palette_1', '${lightPalette.palette1}' ) ) ?: '${lightPalette.palette1}';
		$palette2 = sanitize_hex_color( get_theme_mod( '${fn}_palette_2', '${lightPalette.palette2}' ) ) ?: '${lightPalette.palette2}';
		$palette3 = sanitize_hex_color( get_theme_mod( '${fn}_palette_3', '${lightPalette.palette3}' ) ) ?: '${lightPalette.palette3}';
		$palette4 = sanitize_hex_color( get_theme_mod( '${fn}_palette_4', '${lightPalette.palette4}' ) ) ?: '${lightPalette.palette4}';
		$palette5 = sanitize_hex_color( get_theme_mod( '${fn}_palette_5', '${lightPalette.palette5}' ) ) ?: '${lightPalette.palette5}';
		$palette6 = sanitize_hex_color( get_theme_mod( '${fn}_palette_6', '${lightPalette.palette6}' ) ) ?: '${lightPalette.palette6}';
		$palette7 = sanitize_hex_color( get_theme_mod( '${fn}_palette_7', '${lightPalette.palette7}' ) ) ?: '${lightPalette.palette7}';
		$palette8 = sanitize_hex_color( get_theme_mod( '${fn}_palette_8', '${lightPalette.palette8}' ) ) ?: '${lightPalette.palette8}';
		$palette9 = sanitize_hex_color( get_theme_mod( '${fn}_palette_9', '${lightPalette.palette9}' ) ) ?: '${lightPalette.palette9}';

		// Light Mode 9-token Kadence Global Palette
		$css->set_selector( ':root' )
			->add_property( '--global-palette1', $palette1 )
			->add_property( '--global-palette2', $palette2 )
			->add_property( '--global-palette3', $palette3 )
			->add_property( '--global-palette4', $palette4 )
			->add_property( '--global-palette5', $palette5 )
			->add_property( '--global-palette6', $palette6 )
			->add_property( '--global-palette7', $palette7 )
			->add_property( '--global-palette8', $palette8 )
			->add_property( '--global-palette9', $palette9 )
			->add_property( '--global-palette-highlight', 'var(--global-palette1)' )
			->add_property( '--global-palette-highlight-alt', 'var(--global-palette2)' )
			->add_property( '--global-palette-btn-bg', 'var(--global-palette1)' )
			->add_property( '--global-palette-btn-bg-hover', 'var(--global-palette2)' )
			->add_property( '--global-palette-btn', '#FFFFFF' )
			->add_property( '--global-content-width', $container_max . 'px' )
			->add_property( '--global-content-narrow-width', $narrow_max . 'px' )
			->add_property( '--global-content-edge-padding', '1.5rem' )
			->add_property( '--global-heading-font-family', "${escapePhpSingleQuoted(displayStack)}" )
			->add_property( '--global-body-font-family', "${escapePhpSingleQuoted(bodyStack)}" )
			->add_property( '--wp-container', $container_max . 'px' )
			->add_property( '--wp-header-height', $header_desktop . 'px' )
			->add_property( '--wp-header-height-mobile', $header_mobile . 'px' )
			->add_property( '--wp-header-shrink-height', $header_shrink . 'px' )
			->add_property( '--wp-header-shrink-height-mobile', $header_mshrink . 'px' )
			->add_property( '--wp-primary', $palette1 )
			->add_property( '--wp-bg', $palette9 )
			->add_property( '--wp-surface', $palette8 )
			->add_property( '--wp-ink', $palette3 )
			->add_property( '--wp-muted', $palette5 )
			->add_property( '--wp-border', $palette7 );

${
  bp.darkMode.strategy === 'off'
    ? ''
    : bp.darkMode.strategy === 'default-dark'
      ? `		// Dark Mode 9-token & --wp-* override (default-dark)
		$css->set_selector( ':root:not([data-theme="light"]), :root[data-theme="dark"]' )
			->add_property( '--global-palette1', '${darkPalette.palette1}' )
			->add_property( '--global-palette2', '${darkPalette.palette2}' )
			->add_property( '--global-palette3', '${darkPalette.palette3}' )
			->add_property( '--global-palette4', '${darkPalette.palette4}' )
			->add_property( '--global-palette5', '${darkPalette.palette5}' )
			->add_property( '--global-palette6', '${darkPalette.palette6}' )
			->add_property( '--global-palette7', '${darkPalette.palette7}' )
			->add_property( '--global-palette8', '${darkPalette.palette8}' )
			->add_property( '--global-palette9', '${darkPalette.palette9}' )
			->add_property( '--global-palette-accent', '${bp.darkMode.colors.accent}' )
			->add_property( '--wp-primary', '${bp.darkMode.colors.primary}' )
			->add_property( '--wp-accent', '${bp.darkMode.colors.accent}' )
			->add_property( '--wp-bg', '${bp.darkMode.colors.background}' )
			->add_property( '--wp-surface', '${bp.darkMode.colors.surface}' )
			->add_property( '--wp-ink', '${bp.darkMode.colors.ink}' )
			->add_property( '--wp-muted', '${bp.darkMode.colors.muted}' )
			->add_property( '--wp-border', '${bp.darkMode.colors.border}' );
`
      : `		// Dark Mode 9-token & --wp-* override (explicit toggle)
		$css->set_selector( ':root[data-theme="dark"]' )
			->add_property( '--global-palette1', '${darkPalette.palette1}' )
			->add_property( '--global-palette2', '${darkPalette.palette2}' )
			->add_property( '--global-palette3', '${darkPalette.palette3}' )
			->add_property( '--global-palette4', '${darkPalette.palette4}' )
			->add_property( '--global-palette5', '${darkPalette.palette5}' )
			->add_property( '--global-palette6', '${darkPalette.palette6}' )
			->add_property( '--global-palette7', '${darkPalette.palette7}' )
			->add_property( '--global-palette8', '${darkPalette.palette8}' )
			->add_property( '--global-palette9', '${darkPalette.palette9}' )
			->add_property( '--global-palette-accent', '${bp.darkMode.colors.accent}' )
			->add_property( '--wp-primary', '${bp.darkMode.colors.primary}' )
			->add_property( '--wp-accent', '${bp.darkMode.colors.accent}' )
			->add_property( '--wp-bg', '${bp.darkMode.colors.background}' )
			->add_property( '--wp-surface', '${bp.darkMode.colors.surface}' )
			->add_property( '--wp-ink', '${bp.darkMode.colors.ink}' )
			->add_property( '--wp-muted', '${bp.darkMode.colors.muted}' )
			->add_property( '--wp-border', '${bp.darkMode.colors.border}' );

		// System OS dark mode parity when user has not explicitly selected light mode
		$css->start_media_query( '@media (prefers-color-scheme: dark)' );
		$css->set_selector( ':root:not([data-theme="light"])' )
			->add_property( '--global-palette1', '${darkPalette.palette1}' )
			->add_property( '--global-palette2', '${darkPalette.palette2}' )
			->add_property( '--global-palette3', '${darkPalette.palette3}' )
			->add_property( '--global-palette4', '${darkPalette.palette4}' )
			->add_property( '--global-palette5', '${darkPalette.palette5}' )
			->add_property( '--global-palette6', '${darkPalette.palette6}' )
			->add_property( '--global-palette7', '${darkPalette.palette7}' )
			->add_property( '--global-palette8', '${darkPalette.palette8}' )
			->add_property( '--global-palette9', '${darkPalette.palette9}' )
			->add_property( '--global-palette-accent', '${bp.darkMode.colors.accent}' )
			->add_property( '--wp-primary', '${bp.darkMode.colors.primary}' )
			->add_property( '--wp-accent', '${bp.darkMode.colors.accent}' )
			->add_property( '--wp-bg', '${bp.darkMode.colors.background}' )
			->add_property( '--wp-surface', '${bp.darkMode.colors.surface}' )
			->add_property( '--wp-ink', '${bp.darkMode.colors.ink}' )
			->add_property( '--wp-muted', '${bp.darkMode.colors.muted}' )
			->add_property( '--wp-border', '${bp.darkMode.colors.border}' );
		$css->stop_media_query();
`
}

		// Container Width Modes (Normal / Narrow / Full Width)
		$css->set_selector( '.pf-container-narrow .pf-container, .content-width-narrow .pf-content-shell' )
			->add_property( 'max-width', 'var(--global-content-narrow-width, ${narrowWidth}px)' )
			->add_property( 'margin-left', 'auto' )
			->add_property( 'margin-right', 'auto' );

		$css->set_selector( '.pf-container-full-width .pf-container, .content-width-full-width .pf-content-shell' )
			->add_property( 'max-width', '100%' )
			->add_property( 'padding-left', '0' )
			->add_property( 'padding-right', '0' );

		// 3-Row Header & Footer Builder Base Styles
		$css->set_selector( '.site-header-row' )
			->add_property( 'border-bottom', '1px solid var(--global-palette7)' );

		$css->set_selector( '.site-top-header-wrap' )
			->add_property( 'background', 'var(--global-palette8)' )
			->add_property( 'font-size', '0.8125rem' )
			->add_property( 'min-height', '36px' );

		$css->set_selector( '.site-bottom-header-wrap' )
			->add_property( 'background', 'var(--global-palette9)' )
			->add_property( 'min-height', '44px' );

		$css->set_selector( '.site-footer-row' )
			->add_property( 'border-top', '1px solid var(--global-palette7)' );

		$css->set_selector( '.site-top-footer-wrap' )
			->add_property( 'background', 'var(--global-palette8)' )
			->add_property( 'padding', '1.75rem 0' );

		$css->set_selector( '.site-bottom-footer-wrap' )
			->add_property( 'background', 'var(--global-palette9)' )
			->add_property( 'padding', '1rem 0' )
			->add_property( 'font-size', '0.8125rem' )
			->add_property( 'color', 'var(--global-palette5)' );

		// Sidebar Grid Layout
		$css->set_selector( '.pf-content-shell' )
			->add_property( 'display', 'grid' )
			->add_property( 'grid-template-columns', 'minmax(0, 1fr)' )
			->add_property( 'gap', '2.5rem' )
			->add_property( 'align-items', 'start' );

		$css->start_media_query( '@media (min-width: 1024px)' );
		$css->set_selector( 'body.has-right-sidebar .pf-content-shell' )
			->add_property( 'grid-template-columns', 'minmax(0, 1fr) 300px' );
		$css->set_selector( 'body.has-left-sidebar .pf-content-shell' )
			->add_property( 'grid-template-columns', '300px minmax(0, 1fr)' );
		$css->set_selector( 'body.has-left-sidebar .pf-content-shell .primary-sidebar' )
			->add_property( 'order', '-1' );
		$css->stop_media_query();

		$css->set_selector( '.pf-sidebar .widget' )
			->add_property( 'background', 'var(--global-palette8)' )
			->add_property( 'border', '1px solid var(--global-palette7)' )
			->add_property( 'border-radius', '${bp.typography.radiusPx}px' )
			->add_property( 'padding', '1.25rem' )
			->add_property( 'margin-bottom', '1.25rem' );

		$css->set_selector( '.pf-breadcrumbs' )
			->add_property( 'font-size', '0.8125rem' )
			->add_property( 'color', 'var(--global-palette5)' )
			->add_property( 'padding', '0.85rem 0' )
			->add_property( 'border-bottom', '1px solid var(--global-palette7)' );

		$output = $css->css_output();

		/**
		 * Allow plugins and child themes to append dynamic CSS cleanly.
		 */
		return apply_filters( 'kadence_dynamic_css', apply_filters( '${fn}_dynamic_css_output', $output ) );
	}
}

if ( ! function_exists( '${fn}_enqueue_kadence_dynamic_css' ) ) {
	function ${fn}_enqueue_kadence_dynamic_css() {
		$dynamic_css = ${fn}_build_kadence_dynamic_css();
		if ( ! empty( $dynamic_css ) ) {
			wp_add_inline_style( '${slug}-style', $dynamic_css );
		}
	}
}
${k.dynamicStyles ? `add_action( 'wp_enqueue_scripts', '${fn}_enqueue_kadence_dynamic_css', 25 );` : '// Dynamic inline CSS disabled in Studio configuration.'}
`;
}

function buildHeaderFooterBuilderComponent(
  bp: WordPressThemeBlueprint,
  fn: string,
  slug: string,
): string {
  const k = resolveKadenceConfig(bp.ecosystem);
  const hr = k.headerRows;
  const fr = k.footerRows;

  return `<?php
/**
 * Kadence Architecture Standard — 3-Row Header & Footer Builder Config.
 *
 * Mirrors Kadence's Top / Main / Bottom row model for desktop and mobile contexts
 * and maps active rows directly to widgetized areas and Customizer controls.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! function_exists( '${fn}_get_header_builder_rows' ) ) {
	/**
	 * Return active 3-row header builder visibility map.
	 */
	function ${fn}_get_header_builder_rows() {
		return array(
			'top'           => (bool) get_theme_mod( '${fn}_header_top_row', ${hr.topRowEnabled || bp.chrome.showAnnouncementBar ? 'true' : 'false'} ),
			'main'          => (bool) get_theme_mod( '${fn}_header_main_row', ${hr.mainRowEnabled ? 'true' : 'false'} ),
			'bottom'        => (bool) get_theme_mod( '${fn}_header_bottom_row', ${hr.bottomRowEnabled ? 'true' : 'false'} ),
			'mobile_drawer' => (bool) get_theme_mod( '${fn}_mobile_drawer', ${hr.mobileDrawerEnabled ? 'true' : 'false'} ),
		);
	}
}

if ( ! function_exists( '${fn}_get_footer_builder_rows' ) ) {
	/**
	 * Return active footer builder row visibility map (100% widget-driven).
	 */
	function ${fn}_get_footer_builder_rows() {
		return array(
			'top'    => (bool) get_theme_mod( '${fn}_footer_top_row', ${fr.topRowEnabled ? 'true' : 'false'} ),
			'middle' => (bool) get_theme_mod( '${fn}_footer_middle_row', ${fr.middleRowEnabled ? 'true' : 'false'} ),
			'bottom' => (bool) get_theme_mod( '${fn}_footer_bottom_row', false ),
		);
	}
}

if ( ! function_exists( '${fn}_register_builder_widget_areas' ) ) {
	/**
	 * Register optional Top Header, Bottom Header, and Top Footer builder row areas.
	 */
	function ${fn}_register_builder_widget_areas() {
		$rows = array(
			'header-top-row'    => __( 'Header Builder — Top Row', '${slug}' ),
			'header-bottom-row' => __( 'Header Builder — Bottom Row', '${slug}' ),
			'footer-top-row'    => __( 'Footer Builder — Top Row', '${slug}' ),
		);
		foreach ( $rows as $id => $label ) {
			register_sidebar(
				array(
					'name'          => $label,
					'id'            => $id,
					'before_widget' => '<div id="%1$s" class="pf-builder-widget %2$s">',
					'after_widget'  => '</div>',
					'before_title'  => '<span class="screen-reader-text">',
					'after_title'   => '</span>',
				)
			);
		}
	}
}
add_action( 'widgets_init', '${fn}_register_builder_widget_areas', 15 );
`;
}

function buildPostSettingsMetaComponent(fn: string, slug: string): string {
  return `<?php
/**
 * Kadence Architecture Standard — Per-Page Post Settings Metabox.
 *
 * Nonce-verified, capability-checked editor controls mirroring Kadence's
 * Post Settings panel: Container Width, Sidebar Placement, and Disable Elements.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! function_exists( '${fn}_add_post_settings_metabox' ) ) {
	function ${fn}_add_post_settings_metabox() {
		$post_types = get_post_types( array( 'public' => true ), 'names' );
		foreach ( $post_types as $post_type ) {
			add_meta_box(
				'${fn}_kadence_post_settings',
				__( 'Post & Page Layout Settings', '${slug}' ),
				'${fn}_render_post_settings_metabox',
				$post_type,
				'side',
				'default'
			);
		}
	}
}
add_action( 'add_meta_boxes', '${fn}_add_post_settings_metabox' );

if ( ! function_exists( '${fn}_render_post_settings_metabox' ) ) {
	function ${fn}_render_post_settings_metabox( $post ) {
		wp_nonce_field( '${fn}_save_post_settings', '${fn}_post_settings_nonce' );
		$sidebar         = get_post_meta( $post->ID, '_kad_post_layout_sidebar', true );
		$container       = get_post_meta( $post->ID, '_kad_post_content_style', true );
		?>
		<p>
			<label for="${fn}_meta_sidebar"><strong><?php esc_html_e( 'Sidebar Layout', '${slug}' ); ?></strong></label><br />
			<select id="${fn}_meta_sidebar" name="${fn}_meta_sidebar" class="widefat">
				<option value="default" <?php selected( $sidebar, 'default' ); ?>><?php esc_html_e( 'Default (Customizer)', '${slug}' ); ?></option>
				<option value="no-sidebar" <?php selected( $sidebar, 'no-sidebar' ); ?>><?php esc_html_e( 'No Sidebar', '${slug}' ); ?></option>
				<option value="right-sidebar" <?php selected( $sidebar, 'right-sidebar' ); ?>><?php esc_html_e( 'Right Sidebar', '${slug}' ); ?></option>
				<option value="left-sidebar" <?php selected( $sidebar, 'left-sidebar' ); ?>><?php esc_html_e( 'Left Sidebar', '${slug}' ); ?></option>
			</select>
		</p>
		<p>
			<label for="${fn}_meta_container"><strong><?php esc_html_e( 'Content Width Style', '${slug}' ); ?></strong></label><br />
			<select id="${fn}_meta_container" name="${fn}_meta_container" class="widefat">
				<option value="default" <?php selected( $container, 'default' ); ?>><?php esc_html_e( 'Default (Customizer)', '${slug}' ); ?></option>
				<option value="normal" <?php selected( $container, 'normal' ); ?>><?php esc_html_e( 'Normal', '${slug}' ); ?></option>
				<option value="narrow" <?php selected( $container, 'narrow' ); ?>><?php esc_html_e( 'Narrow', '${slug}' ); ?></option>
				<option value="full-width" <?php selected( $container, 'full-width' ); ?>><?php esc_html_e( 'Full Width / Unboxed', '${slug}' ); ?></option>
			</select>
		</p>
		<p><strong><?php esc_html_e( 'Disable Elements', '${slug}' ); ?></strong></p>
		<?php
		$toggles = array(
			'header'         => __( 'Disable Header', '${slug}' ),
			'title'          => __( 'Disable Page Title', '${slug}' ),
			'featured_image' => __( 'Disable Featured Image', '${slug}' ),
			'footer'         => __( 'Disable Footer', '${slug}' ),
		);
		foreach ( $toggles as $key => $label ) :
			$checked = get_post_meta( $post->ID, '_kad_disable_' . $key, true ) === '1';
			?>
			<label style="display:block;margin-bottom:4px;">
				<input type="checkbox" name="${fn}_disable_<?php echo esc_attr( $key ); ?>" value="1" <?php checked( $checked ); ?> />
				<?php echo esc_html( $label ); ?>
			</label>
		<?php endforeach; ?>
		<?php
	}
}

if ( ! function_exists( '${fn}_save_post_settings_meta' ) ) {
	function ${fn}_save_post_settings_meta( $post_id ) {
		if ( ! isset( $_POST['${fn}_post_settings_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['${fn}_post_settings_nonce'] ) ), '${fn}_save_post_settings' ) ) {
			return;
		}
		if ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) {
			return;
		}
		if ( ! current_user_can( 'edit_post', $post_id ) ) {
			return;
		}

		if ( isset( $_POST['${fn}_meta_sidebar'] ) ) {
			$sidebar = sanitize_key( wp_unslash( $_POST['${fn}_meta_sidebar'] ) );
			if ( in_array( $sidebar, array( 'no-sidebar', 'right-sidebar', 'left-sidebar' ), true ) ) {
				update_post_meta( $post_id, '_kad_post_layout_sidebar', $sidebar );
			} else {
				delete_post_meta( $post_id, '_kad_post_layout_sidebar' );
			}
		}

		if ( isset( $_POST['${fn}_meta_container'] ) ) {
			$container = sanitize_key( wp_unslash( $_POST['${fn}_meta_container'] ) );
			if ( in_array( $container, array( 'normal', 'narrow', 'full-width' ), true ) ) {
				update_post_meta( $post_id, '_kad_post_content_style', $container );
			} else {
				delete_post_meta( $post_id, '_kad_post_content_style' );
			}
		}

		foreach ( array( 'header', 'title', 'featured_image', 'footer' ) as $key ) {
			if ( isset( $_POST[ '${fn}_disable_' . $key ] ) && '1' === wp_unslash( $_POST[ '${fn}_disable_' . $key ] ) ) {
				update_post_meta( $post_id, '_kad_disable_' . $key, '1' );
			} else {
				delete_post_meta( $post_id, '_kad_disable_' . $key );
			}
		}
	}
}
add_action( 'save_post', '${fn}_save_post_settings_meta' );
`;
}

function buildKadenceElementsComponent(fn: string, slug: string): string {
  return `<?php
/**
 * Kadence Architecture Standard — Hooked Elements Engine.
 *
 * Declarative conditional hook system modeled on Kadence Elements. Attach
 * custom callbacks to any kadence_* hook with location and exclusion rules
 * evaluated once at the wp hook for zero overhead on non-matching views.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! function_exists( '${fn}_matches_element_rule' ) ) {
	function ${fn}_matches_element_rule( $rule ) {
		switch ( $rule ) {
			case 'entire_site':
				return true;
			case 'front_page':
				return is_front_page();
			case 'singular':
				return is_singular();
			case 'archive':
				return is_archive() || is_home();
			case 'woocommerce':
				return function_exists( 'is_woocommerce' ) && ( is_woocommerce() || is_cart() || is_checkout() );
			case 'learndash':
				return is_singular( array( 'sfwd-courses', 'sfwd-lessons', 'sfwd-topic', 'sfwd-quiz' ) );
			default:
				return false;
		}
	}
}

if ( ! function_exists( '${fn}_dispatch_hooked_elements' ) ) {
	function ${fn}_dispatch_hooked_elements() {
		$elements = apply_filters( 'kadence_hooked_elements', apply_filters( '${fn}_hooked_elements', array() ) );
		if ( ! is_array( $elements ) || empty( $elements ) ) {
			return;
		}

		foreach ( $elements as $element ) {
			if ( empty( $element['hook'] ) || empty( $element['callback'] ) || ! is_callable( $element['callback'] ) ) {
				continue;
			}
			$display = isset( $element['display'] ) && is_array( $element['display'] ) ? $element['display'] : array( 'entire_site' );
			$exclude = isset( $element['exclude'] ) && is_array( $element['exclude'] ) ? $element['exclude'] : array();

			$should_show = false;
			foreach ( $display as $rule ) {
				if ( ${fn}_matches_element_rule( $rule ) ) {
					$should_show = true;
					break;
				}
			}
			if ( ! $should_show ) {
				continue;
			}
			foreach ( $exclude as $rule ) {
				if ( ${fn}_matches_element_rule( $rule ) ) {
					$should_show = false;
					break;
				}
			}
			if ( $should_show ) {
				$priority = isset( $element['priority'] ) ? absint( $element['priority'] ) : 10;
				add_action( sanitize_key( $element['hook'] ), $element['callback'], $priority );
			}
		}
	}
}
add_action( 'wp', '${fn}_dispatch_hooked_elements' );
`;
}

function buildFontsComponent(bp: WordPressThemeBlueprint, fn: string, slug: string): string {
  const k = resolveKadenceConfig(bp.ecosystem);
  const googleFontsUrl = buildGoogleFontsCssUrl([bp.typography.displayFont, bp.typography.bodyFont]);
  const strategy = k.fontDelivery;

  return `<?php
/**
 * Kadence Architecture Standard — Local Font Library Loader.
 *
 * Strategy: ${strategy}
 * Supports privacy-friendly local self-hosted fonts (/assets/fonts/fonts.css),
 * optional Google Fonts CDN with display=swap, or zero-network system stack.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! function_exists( '${fn}_enqueue_fonts' ) ) {
	function ${fn}_enqueue_fonts() {
		$strategy = apply_filters( 'kadence_font_delivery_strategy', '${escapePhpSingleQuoted(strategy)}' );

		if ( 'system-stack' === $strategy ) {
			return;
		}

		$local_fonts_css = get_template_directory() . '/assets/fonts/fonts.css';
		if ( 'local-library' === $strategy ) {
			if ( file_exists( $local_fonts_css ) ) {
				wp_enqueue_style(
					'${slug}-local-fonts',
					get_template_directory_uri() . '/assets/fonts/fonts.css',
					array(),
					wp_get_theme()->get( 'Version' )
				);
			}
			return;
		}

		wp_enqueue_style(
			'${slug}-google-fonts',
			'${escapePhpSingleQuoted(googleFontsUrl)}',
			array(),
			null
		);
	}
}
add_action( 'wp_enqueue_scripts', '${fn}_enqueue_fonts', 5 );

if ( ! function_exists( '${fn}_font_preconnect_hints' ) ) {
	function ${fn}_font_preconnect_hints( $hints, $relation_type ) {
		if ( 'google-fonts' === apply_filters( 'kadence_font_delivery_strategy', '${escapePhpSingleQuoted(strategy)}' ) && 'preconnect' === $relation_type ) {
			$hints[] = array( 'href' => 'https://fonts.googleapis.com', 'crossorigin' => 'anonymous' );
			$hints[] = array( 'href' => 'https://fonts.gstatic.com', 'crossorigin' => 'anonymous' );
		}
		return $hints;
	}
}
add_filter( 'wp_resource_hints', '${fn}_font_preconnect_hints', 10, 2 );
`;
}

function buildSeoCompatPhp(bp: WordPressThemeBlueprint, fn: string, slug: string): string {
  const seo = resolveSeoConfig(bp.ecosystem);
  return `<?php
/**
 * Yoast SEO & Rank Math Compatibility Bridge.
 *
 * Renders accessible breadcrumbs on interior views via kadence_before_main_content
 * and automatically suppresses duplicate theme schema whenever Yoast or Rank Math
 * outputs JSON-LD structured data.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! function_exists( '${fn}_seo_plugin_active' ) ) {
	function ${fn}_seo_plugin_active() {
		return defined( 'WPSEO_VERSION' ) || defined( 'RANK_MATH_VERSION' );
	}
}

if ( ! function_exists( '${fn}_render_seo_breadcrumbs' ) ) {
	function ${fn}_render_seo_breadcrumbs() {
		if ( is_front_page() ) {
			return;
		}
		if ( function_exists( 'yoast_breadcrumb' ) ) {
			yoast_breadcrumb( '<nav class="pf-breadcrumbs" aria-label="Breadcrumb"><div class="pf-container">', '</div></nav>' );
			return;
		}
		if ( function_exists( 'rank_math_the_breadcrumbs' ) ) {
			echo '<nav class="pf-breadcrumbs" aria-label="Breadcrumb"><div class="pf-container">';
			rank_math_the_breadcrumbs();
			echo '</div></nav>';
		}
	}
}
${seo.renderBreadcrumbs ? `add_action( 'kadence_before_main_content', '${fn}_render_seo_breadcrumbs', 5 );` : '// Breadcrumbs disabled in Studio configuration.'}

if ( ! function_exists( '${fn}_should_output_theme_schema' ) ) {
	function ${fn}_should_output_theme_schema( $enabled ) {
		if ( ${seo.deduplicateSchema ? 'true' : 'false'} && ${fn}_seo_plugin_active() ) {
			return false;
		}
		return $enabled;
	}
}
add_filter( 'kadence_microdata', '${fn}_should_output_theme_schema' );
add_filter( '${fn}_output_theme_schema', '${fn}_should_output_theme_schema' );
`;
}

function buildCustomFieldsCompatPhp(bp: WordPressThemeBlueprint, fn: string, slug: string): string {
  const cf = resolveCustomFieldsConfig(bp.ecosystem);
  return `<?php
/**
 * ACF & Meta Box Dynamic Custom Fields Compatibility Bridge.
 *
 * Provides safe field lookup helpers across ACF, Meta Box, and native WordPress
 * post meta plus CPT single-view Kadence hooks.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! function_exists( '${fn}_get_dynamic_field' ) ) {
	/**
	 * Safely retrieve a custom field value from ACF, Meta Box, or native post meta.
	 */
	function ${fn}_get_dynamic_field( $field_key, $post_id = null, $default = '' ) {
		$target_id = $post_id ? absint( $post_id ) : get_the_ID();
		if ( ! $target_id ) {
			return $default;
		}

		if ( function_exists( 'get_field' ) ) {
			$val = get_field( $field_key, $target_id );
			if ( null !== $val && '' !== $val ) {
				return $val;
			}
		}

		if ( function_exists( 'rwmb_meta' ) ) {
			$val = rwmb_meta( $field_key, array(), $target_id );
			if ( null !== $val && '' !== $val ) {
				return $val;
			}
		}

		$meta = get_post_meta( $target_id, $field_key, true );
		return ( '' !== $meta && null !== $meta ) ? $meta : $default;
	}
}

if ( ! function_exists( '${fn}_custom_fields_body_classes' ) ) {
	function ${fn}_custom_fields_body_classes( $classes ) {
		if ( class_exists( 'ACF' ) ) {
			$classes[] = 'pf-compat-acf';
		}
		if ( defined( 'RWMB_VER' ) ) {
			$classes[] = 'pf-compat-metabox';
		}
		if ( is_singular() && ! in_array( get_post_type(), array( 'post', 'page' ), true ) ) {
			$classes[] = 'pf-cpt-single';
			$classes[] = 'pf-cpt-' . sanitize_html_class( get_post_type() );
		}
		return $classes;
	}
}
${cf.registerCptHooks ? `add_filter( 'body_class', '${fn}_custom_fields_body_classes' );` : '// CPT hooks disabled in Studio configuration.'}
`;
}

function buildStarterSetupComponent(bp: WordPressThemeBlueprint, fn: string, slug: string): string {
  const safeThemeName = escapePhpSingleQuoted(bp.themeName);
  const safeContactHeading = escapePhpSingleQuoted(bp.formaForgeSection.heading || 'Contact Us');
  const safeContactSub = escapePhpSingleQuoted(
    bp.formaForgeSection.subheading ||
      'Have a project, question, or partnership inquiry? Send us a note and our team will reply within one business day.',
  );
  const safeHeroSummary = escapePhpSingleQuoted(bp.hero.subheadline);
  const safeShortcode = escapePhpSingleQuoted(
    bp.plugins.formaForge.enabled ? `[${bp.plugins.formaForge.shortcodeTag} id="primary"]` : '',
  );
  const wooEnabled = bp.ecosystem.woocommerce.enabled;
  const ldEnabled = bp.ecosystem.learnDash.enabled;

  return `<?php
/**
 * Preconfigured 3-Page Starter Setup & Basic Navigation.
 *
 * Idempotently provisions three ready-to-use pages (Home, Blog, Contact Us),
 * configures WordPress Reading Settings (static Front Page + Posts Page),
 * and builds & assigns a Primary Navigation menu upon theme activation.
 * Never overwrites existing site pages, Reading Settings, or assigned menus.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Resolve canonical WordPress URLs for preconfigured starter pages and nav fallbacks.
 *
 * @param string $key Page key (home, blog, contact, shop, courses).
 * @return string Safe URL.
 */
if ( ! function_exists( '${fn}_get_page_url' ) ) {
	function ${fn}_get_page_url( $key ) {
		$key = sanitize_key( (string) $key );

		if ( 'home' === $key ) {
			return home_url( '/' );
		}

		if ( 'blog' === $key ) {
			$posts_page_id = absint( get_option( 'page_for_posts' ) );
			if ( $posts_page_id > 0 ) {
				$url = get_permalink( $posts_page_id );
				if ( $url ) {
					return $url;
				}
			}
			$blog_page = get_page_by_path( 'blog' );
			if ( $blog_page instanceof WP_Post ) {
				return get_permalink( $blog_page );
			}
			return home_url( '/blog/' );
		}

		if ( 'contact' === $key || 'contact-us' === $key ) {
			$contact_page = get_page_by_path( 'contact-us' );
			if ( ! ( $contact_page instanceof WP_Post ) ) {
				$contact_page = get_page_by_path( 'contact' );
			}
			if ( $contact_page instanceof WP_Post ) {
				return get_permalink( $contact_page );
			}
			return home_url( '/contact-us/' );
		}

		if ( 'shop' === $key ) {
			if ( function_exists( 'wc_get_page_permalink' ) ) {
				$shop_url = wc_get_page_permalink( 'shop' );
				if ( $shop_url ) {
					return $shop_url;
				}
			}
			return home_url( '/shop/' );
		}

		if ( 'courses' === $key || 'course' === $key ) {
			$archive_url = get_post_type_archive_link( 'sfwd-courses' );
			if ( $archive_url ) {
				return $archive_url;
			}
			return home_url( '/courses/' );
		}

		$custom_page = get_page_by_path( $key );
		if ( $custom_page instanceof WP_Post ) {
			return get_permalink( $custom_page );
		}

		return home_url( '/' );
	}
}

/**
 * Register WordPress native Customizer Starter Content for fresh sites.
 */
if ( ! function_exists( '${fn}_register_starter_content' ) ) {
	function ${fn}_register_starter_content() {
		$nav_items = array(
			'link_home' => array(
				'type'      => 'post_type',
				'object'    => 'page',
				'object_id' => '{{home}}',
				'title'     => esc_html__( 'Home', '${slug}' ),
			),
			'page_blog' => array(
				'type'      => 'post_type',
				'object'    => 'page',
				'object_id' => '{{blog}}',
				'title'     => esc_html__( 'Blog', '${slug}' ),
			),
			'page_contact' => array(
				'type'      => 'post_type',
				'object'    => 'page',
				'object_id' => '{{contact-us}}',
				'title'     => esc_html__( 'Contact Us', '${slug}' ),
			),
		);

		add_theme_support(
			'starter-content',
			array(
				'posts'     => array(
					'home'       => array(
						'post_type'    => 'page',
						'post_title'   => esc_html__( 'Home', '${slug}' ),
						'post_name'    => 'home',
						'post_content' => '<!-- wp:paragraph --><p>${safeHeroSummary}</p><!-- /wp:paragraph -->',
					),
					'blog'       => array(
						'post_type'  => 'page',
						'post_title' => esc_html__( 'Blog', '${slug}' ),
						'post_name'  => 'blog',
					),
					'contact-us' => array(
						'post_type'    => 'page',
						'post_title'   => esc_html__( 'Contact Us', '${slug}' ),
						'post_name'    => 'contact-us',
						'template'     => 'page-contact-us.php',
						'post_content' => '<!-- wp:heading --><h2>${safeContactHeading}</h2><!-- /wp:heading --><!-- wp:paragraph --><p>${safeContactSub}</p><!-- /wp:paragraph -->${safeShortcode ? `<!-- wp:shortcode -->${safeShortcode}<!-- /wp:shortcode -->` : ''}',
					),
				),
				'options'   => array(
					'show_on_front'  => 'page',
					'page_on_front'  => '{{home}}',
					'page_for_posts' => '{{blog}}',
				),
				'nav_menus' => array(
					'primary' => array(
						'name'  => esc_html__( 'Primary Navigation', '${slug}' ),
						'items' => $nav_items,
					),
					'footer'  => array(
						'name'  => esc_html__( 'Footer Navigation', '${slug}' ),
						'items' => $nav_items,
					),
				),
			)
		);
	}
}
add_action( 'after_setup_theme', '${fn}_register_starter_content' );

/**
 * Helper: find an existing published/draft page by slug or create it safely.
 *
 * @param string $page_slug    Page slug.
 * @param string $page_title   Page title.
 * @param string $page_content Starter block content.
 * @param string $template     Optional page template filename.
 * @return int Page ID or 0 on failure.
 */
if ( ! function_exists( '${fn}_ensure_starter_page' ) ) {
	function ${fn}_ensure_starter_page( $page_slug, $page_title, $page_content = '', $template = '' ) {
		$existing = get_page_by_path( sanitize_title( $page_slug ) );
		if ( $existing instanceof WP_Post && 'trash' !== $existing->post_status ) {
			return absint( $existing->ID );
		}

		$page_id = wp_insert_post(
			array(
				'post_type'      => 'page',
				'post_status'    => 'publish',
				'post_title'     => wp_strip_all_tags( $page_title ),
				'post_name'      => sanitize_title( $page_slug ),
				'post_content'   => wp_kses_post( $page_content ),
				'comment_status' => 'closed',
			),
			true
		);

		if ( is_wp_error( $page_id ) || ! $page_id ) {
			return 0;
		}

		if ( '' !== $template ) {
			update_post_meta( absint( $page_id ), '_wp_page_template', sanitize_text_field( $template ) );
		}

		return absint( $page_id );
	}
}

/**
 * Auto-provision Home, Blog, Contact Us pages, Reading Settings, and Basic Navigation
 * menu on theme activation without overwriting existing user pages or assigned menus.
 */
if ( ! function_exists( '${fn}_provision_starter_pages_and_menu' ) ) {
	function ${fn}_provision_starter_pages_and_menu() {
		if ( ! apply_filters( '${fn}_enable_starter_setup', true ) ) {
			return;
		}

		if ( ! current_user_can( 'manage_options' ) && ! ( defined( 'WP_CLI' ) && WP_CLI ) ) {
			return;
		}

		if ( get_option( '${fn}_starter_setup_done' ) ) {
			return;
		}

		$home_id = ${fn}_ensure_starter_page(
			'home',
			__( 'Home', '${slug}' ),
			'<!-- wp:paragraph --><p>${safeHeroSummary}</p><!-- /wp:paragraph -->'
		);

		$blog_id = ${fn}_ensure_starter_page(
			'blog',
			__( 'Blog', '${slug}' ),
			''
		);

		$contact_id = ${fn}_ensure_starter_page(
			'contact-us',
			__( 'Contact Us', '${slug}' ),
			'<!-- wp:heading --><h2>${safeContactHeading}</h2><!-- /wp:heading --><!-- wp:paragraph --><p>${safeContactSub}</p><!-- /wp:paragraph -->${safeShortcode ? `<!-- wp:shortcode -->${safeShortcode}<!-- /wp:shortcode -->` : ''}',
			'page-contact-us.php'
		);

		// Ensure static Home Page & Posts Page Reading Settings are active so front-page.php runs immediately.
		$current_front_id = absint( get_option( 'page_on_front' ) );
		$front_page_valid = $current_front_id > 0 && 'publish' === get_post_status( $current_front_id );
		if ( $home_id > 0 && ( 'page' !== get_option( 'show_on_front' ) || ! $front_page_valid ) ) {
			update_option( 'show_on_front', 'page' );
			update_option( 'page_on_front', $home_id );
		}
		$current_posts_id = absint( get_option( 'page_for_posts' ) );
		$posts_page_valid = $current_posts_id > 0 && 'publish' === get_post_status( $current_posts_id );
		if ( $blog_id > 0 && ! $posts_page_valid ) {
			update_option( 'page_for_posts', $blog_id );
		}

		// Provision Basic Navigation menu and assign to 'primary' only if unassigned.
		$locations = get_theme_mod( 'nav_menu_locations', array() );
		if ( ! is_array( $locations ) ) {
			$locations = array();
		}

		if ( empty( $locations['primary'] ) ) {
			$menu_name = __( 'Primary Navigation', '${slug}' );
			$menu_obj  = wp_get_nav_menu_object( $menu_name );
			$menu_id   = $menu_obj ? absint( $menu_obj->term_id ) : wp_create_nav_menu( $menu_name );

			if ( ! is_wp_error( $menu_id ) && $menu_id > 0 ) {
				$existing_items = wp_get_nav_menu_items( $menu_id );
				if ( empty( $existing_items ) ) {
					$page_map = array(
						'home'       => $home_id,
						'blog'       => $blog_id,
						'contact'    => $contact_id,
						'contact-us' => $contact_id,
					);
					${
            wooEnabled
              ? `if ( class_exists( 'WooCommerce' ) && function_exists( 'wc_get_page_id' ) ) {
						$shop_page_id = absint( wc_get_page_id( 'shop' ) );
						if ( $shop_page_id > 0 ) {
							$page_map['shop'] = $shop_page_id;
						}
					}`
              : '// WooCommerce disabled in Studio build.'
          }
					${
            ldEnabled
              ? `// LearnDash courses archive resolved automatically via ${fn}_get_page_url( 'courses' ).`
              : '// LearnDash disabled in Studio build.'
          }
					$starter_menu_entries = array(
						array(
							'title'     => __( 'Home', '${slug}' ),
							'object_id' => $home_id,
							'url'       => home_url( '/' ),
						),
						array(
							'title'     => __( 'Blog', '${slug}' ),
							'object_id' => $blog_id,
							'url'       => ${fn}_get_page_url( 'blog' ),
						),
						${
              wooEnabled
                ? `array(
							'title'     => __( 'Shop', '${slug}' ),
							'object_id' => ! empty( $page_map['shop'] ) ? $page_map['shop'] : 0,
							'url'       => ${fn}_get_page_url( 'shop' ),
						),`
                : ''
            }
						${
              ldEnabled
                ? `array(
							'title'     => __( 'Courses', '${slug}' ),
							'object_id' => 0,
							'url'       => ${fn}_get_page_url( 'courses' ),
						),`
                : ''
            }
						array(
							'title'     => __( 'Contact Us', '${slug}' ),
							'object_id' => $contact_id,
							'url'       => ${fn}_get_page_url( 'contact' ),
						),
					);
					foreach ( $starter_menu_entries as $entry ) {
						if ( ! empty( $entry['object_id'] ) ) {
							wp_update_nav_menu_item(
								$menu_id,
								0,
								array(
									'menu-item-title'     => $entry['title'],
									'menu-item-object'    => 'page',
									'menu-item-object-id' => absint( $entry['object_id'] ),
									'menu-item-type'      => 'post_type',
									'menu-item-status'    => 'publish',
								)
							);
						} else {
							wp_update_nav_menu_item(
								$menu_id,
								0,
								array(
									'menu-item-title'  => $entry['title'],
									'menu-item-url'    => esc_url_raw( $entry['url'] ),
									'menu-item-type'   => 'custom',
									'menu-item-status' => 'publish',
								)
							);
						}
					}
				}

				$locations['primary'] = $menu_id;
				if ( empty( $locations['footer'] ) ) {
					$locations['footer'] = $menu_id;
				}
				set_theme_mod( 'nav_menu_locations', $locations );
			}
		}

	}
}

if ( ! function_exists( '${fn}_insert_block_widgets_if_empty' ) ) {
	/**
	 * Idempotently seed an ordered list of standard WordPress Block widgets into an empty widget area.
	 * Never touches a sidebar that already contains any active widget.
	 *
	 * @param string   $sidebar_id     Registered sidebar ID (e.g. 'header-left', 'footer-1').
	 * @param string[] $block_markups  Ordered array of Gutenberg block widget markup strings.
	 * @return bool True when one or more widgets were inserted, false when skipped.
	 */
	function ${fn}_insert_block_widgets_if_empty( $sidebar_id, $block_markups ) {
		$sidebar_id = sanitize_key( (string) $sidebar_id );
		if ( '' === $sidebar_id || ! is_array( $block_markups ) || empty( $block_markups ) ) {
			return false;
		}

		$sidebars = get_option( 'sidebars_widgets', array() );
		if ( ! is_array( $sidebars ) ) {
			$sidebars = array();
		}

		if ( ! empty( $sidebars[ $sidebar_id ] ) && is_array( $sidebars[ $sidebar_id ] ) ) {
			return false;
		}

		$block_widgets = get_option( 'widget_block', array() );
		if ( ! is_array( $block_widgets ) ) {
			$block_widgets = array();
		}

		$next_index = 2;
		foreach ( array_keys( $block_widgets ) as $k ) {
			if ( is_int( $k ) && $k >= $next_index ) {
				$next_index = $k + 1;
			}
		}

		$assigned = array();
		foreach ( $block_markups as $markup ) {
			$content = trim( (string) $markup );
			if ( '' === $content ) {
				continue;
			}
			$block_widgets[ $next_index ] = array(
				'content' => $content,
			);
			$assigned[] = 'block-' . $next_index;
			$next_index++;
		}

		if ( empty( $assigned ) ) {
			return false;
		}

		$block_widgets['_multiwidget'] = 1;
		update_option( 'widget_block', $block_widgets );

		$sidebars[ $sidebar_id ] = $assigned;
		update_option( 'sidebars_widgets', $sidebars );

		return true;
	}
}

if ( ! function_exists( '${fn}_insert_block_widget_if_empty' ) ) {
	/**
	 * Single-widget helper wrapping ${fn}_insert_block_widgets_if_empty().
	 *
	 * @param string $sidebar_id    Registered sidebar ID (e.g. 'homepage-hero', 'footer-1').
	 * @param string $block_markup  Gutenberg block HTML markup.
	 * @return bool True when a widget was inserted, false when skipped.
	 */
	function ${fn}_insert_block_widget_if_empty( $sidebar_id, $block_markup ) {
		return ${fn}_insert_block_widgets_if_empty( $sidebar_id, array( (string) $block_markup ) );
	}
}

if ( ! function_exists( '${fn}_seed_starter_widgets' ) ) {
	/**
	 * Non-destructively populate empty Header Zones, Homepage Hero, and Footer Columns
	 * with individual editable standard WordPress Block widgets on theme activation.
	 */
	function ${fn}_seed_starter_widgets() {
${(() => {
  const headerWidgets = resolveEffectiveHeaderWidgets(
    bp.chrome,
    bp.navItems,
    bp.darkMode.strategy !== 'off',
  );
  const footerWidgets = resolveEffectiveFooterWidgets(bp.chrome, bp.navItems);

  const buildHeaderBlockMarkup = (widget: HeaderWidgetItem): string | null => {
    switch (widget.type) {
      case 'brand':
        return '<!-- wp:shortcode -->[pf_site_brand]<!-- /wp:shortcode -->';
      case 'nav-menu': {
        const style = widget.styleVariant === 'underline' ? 'underline' : 'inline';
        return `<!-- wp:shortcode -->[pf_primary_nav style="${style}"]<!-- /wp:shortcode -->`;
      }
      case 'cta-button': {
        const safeUrl = escapeHtml(sanitizeWidgetUrl(widget.url, '#contact'));
        const safeLabel = escapeHtml(widget.label || 'Get Started');
        const isOutline = widget.styleVariant === 'outline';
        const btnCls = isOutline
          ? 'wp-block-button__link wp-element-button site-header__cta site-header__cta--outline'
          : 'wp-block-button__link wp-element-button site-header__cta';
        return `<!-- wp:buttons --><div class="wp-block-buttons"><!-- wp:button --><div class="wp-block-button"><a class="${btnCls}" data-pf-header-utility="true" href="${safeUrl}">${safeLabel}</a></div><!-- /wp:button --></div><!-- /wp:buttons -->`;
      }
      case 'search': {
        const style = widget.styleVariant === 'inline' ? 'inline' : 'outline';
        const safeLabel = escapeHtml(widget.label || 'Search').replace(/"/g, '');
        return `<!-- wp:shortcode -->[pf_header_search style="${style}" label="${safeLabel}"]<!-- /wp:shortcode -->`;
      }
      case 'cart': {
        const safeLabel = escapeHtml(widget.label || 'Cart').replace(/"/g, '');
        return `<!-- wp:shortcode -->[pf_woo_cart label="${safeLabel}"]<!-- /wp:shortcode -->`;
      }
      case 'dark-toggle':
        return '<!-- wp:shortcode -->[pf_dark_toggle]<!-- /wp:shortcode -->';
      case 'social-links': {
        const channels =
          widget.items && widget.items.length > 0 ? widget.items : ['Instagram', 'LinkedIn'];
        const linksHtml = channels
          .map((ch) => `<a href="#contact">${escapeHtml(ch)}</a>`)
          .join(' ');
        return `<!-- wp:paragraph {"className":"site-header__social"} --><p class="site-header__social" data-pf-header-utility="true">${linksHtml}</p><!-- /wp:paragraph -->`;
      }
      case 'contact-info': {
        const safeUrl = escapeHtml(sanitizeWidgetUrl(widget.url, '#contact'));
        const safeLabel = escapeHtml(widget.label || 'hello@studio.example');
        return `<!-- wp:paragraph {"className":"site-header__contact"} --><p class="site-header__contact" data-pf-header-utility="true"><a href="${safeUrl}">${safeLabel}</a></p><!-- /wp:paragraph -->`;
      }
      case 'announcement': {
        const safeLabel = escapeHtml(widget.label || 'Now booking new projects · [pf_date format="M j, Y"]');
        const href = widget.url ? escapeHtml(sanitizeWidgetUrl(widget.url, '')) : '';
        const inner = href ? `<a href="${href}">${safeLabel}</a>` : safeLabel;
        return `<!-- wp:paragraph {"className":"site-header__announcement"} --><p class="site-header__announcement" data-pf-header-utility="true">${inner}</p><!-- /wp:paragraph -->`;
      }
      case 'custom-slot': {
        const sc = (widget.shortcode || '').trim();
        if (sc.startsWith('[') && sc.endsWith(']')) {
          return `<!-- wp:shortcode -->${escapeHtml(sc)}<!-- /wp:shortcode -->`;
        }
        return `<!-- wp:paragraph {"className":"site-header__custom-slot"} --><p class="site-header__custom-slot" data-pf-header-utility="true">${escapeHtml(widget.label || 'Header Widget Slot')}</p><!-- /wp:paragraph -->`;
      }
    }
  };

  const buildFooterBlockMarkup = (widget: FooterWidgetItem): string => {
    switch (widget.type) {
      case 'brand-bio': {
        const bioText = escapeHtml(widget.text || bp.footerTagline);
        return `<!-- wp:heading {"level":3,"className":"site-footer__heading"} --><h3 class="wp-block-heading site-footer__heading">[pf_site_name]</h3><!-- /wp:heading --><!-- wp:paragraph --><p>${bioText}</p><!-- /wp:paragraph -->`;
      }
      case 'link-list': {
        const heading = escapeHtml(widget.title || 'Explore');
        const links =
          widget.links && widget.links.length > 0
            ? widget.links
            : bp.navItems.slice(0, 4).map((label) => ({
                label,
                url: `#${label.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'section'}`,
              }));
        const itemsHtml = links
          .map(
            (link) =>
              `<li><a href="${escapeHtml(sanitizeWidgetUrl(link.url, '#preview-top'))}">${escapeHtml(link.label)}</a></li>`,
          )
          .join('');
        return `<!-- wp:heading {"level":3,"className":"site-footer__heading"} --><h3 class="wp-block-heading site-footer__heading">${heading}</h3><!-- /wp:heading --><!-- wp:list {"className":"site-footer__links"} --><ul class="site-footer__links">${itemsHtml}</ul><!-- /wp:list -->`;
      }
      case 'newsletter': {
        const heading = escapeHtml(widget.title || 'Newsletter');
        const copy = widget.text
          ? `<!-- wp:paragraph --><p>${escapeHtml(widget.text)}</p><!-- /wp:paragraph -->`
          : '';
        const placeholder = escapeHtml(widget.placeholder || 'Subscribe for updates...');
        const btnLabel = escapeHtml(widget.buttonLabel || 'Subscribe');
        return `<!-- wp:heading {"level":3,"className":"site-footer__heading"} --><h3 class="wp-block-heading site-footer__heading">${heading}</h3><!-- /wp:heading -->${copy}<!-- wp:html --><form class="site-footer__newsletter" method="post" action="#contact"><input type="email" name="email" placeholder="${placeholder}" aria-label="Email address" required /><button type="submit" class="pf-btn pf-btn--primary">${btnLabel}</button></form><!-- /wp:html -->`;
      }
      case 'contact-card': {
        const heading = escapeHtml(widget.title || 'Contact');
        const rows: string[] = [];
        if (widget.email) {
          const email = escapeHtml(widget.email);
          rows.push(`<li><a href="mailto:${email}">${email}</a></li>`);
        }
        if (widget.phone) {
          const phone = escapeHtml(widget.phone);
          const phoneHref = escapeHtml(widget.phone.replace(/[^0-9+]/g, ''));
          rows.push(`<li><a href="tel:${phoneHref}">${phone}</a></li>`);
        }
        if (widget.address) {
          rows.push(`<li>${escapeHtml(widget.address)}</li>`);
        }
        return `<!-- wp:heading {"level":3,"className":"site-footer__heading"} --><h3 class="wp-block-heading site-footer__heading">${heading}</h3><!-- /wp:heading --><!-- wp:list {"className":"site-footer__contact"} --><ul class="site-footer__contact">${rows.join('')}</ul><!-- /wp:list -->`;
      }
      case 'social-links': {
        const heading = escapeHtml(widget.title || 'Follow Us');
        const channels =
          widget.socialChannels && widget.socialChannels.length > 0
            ? widget.socialChannels
            : ['Instagram', 'LinkedIn', 'X'];
        const linksHtml = channels
          .map((ch) => `<a href="#contact">${escapeHtml(ch)}</a>`)
          .join(' ');
        return `<!-- wp:heading {"level":3,"className":"site-footer__heading"} --><h3 class="wp-block-heading site-footer__heading">${heading}</h3><!-- /wp:heading --><!-- wp:paragraph {"className":"site-footer__social"} --><p class="site-footer__social">${linksHtml}</p><!-- /wp:paragraph -->`;
      }
      case 'cta-card': {
        const heading = escapeHtml(widget.title || 'Start a Project');
        const copy = widget.text
          ? `<!-- wp:paragraph --><p>${escapeHtml(widget.text)}</p><!-- /wp:paragraph -->`
          : '';
        const btnLabel = escapeHtml(widget.buttonLabel || 'Get in Touch');
        const btnUrl = escapeHtml(sanitizeWidgetUrl(widget.buttonUrl, '#contact'));
        return `<!-- wp:group {"className":"site-footer__cta-card"} --><div class="wp-block-group site-footer__cta-card"><!-- wp:heading {"level":3,"className":"site-footer__heading"} --><h3 class="wp-block-heading site-footer__heading">${heading}</h3><!-- /wp:heading -->${copy}<!-- wp:buttons --><div class="wp-block-buttons"><!-- wp:button --><div class="wp-block-button"><a class="wp-block-button__link wp-element-button pf-btn pf-btn--primary" href="${btnUrl}">${btnLabel}</a></div><!-- /wp:button --></div><!-- /wp:buttons --></div><!-- /wp:group -->`;
      }
      case 'recent-posts': {
        const heading = escapeHtml(widget.title || 'Latest Posts');
        const count = widget.postCount ?? 3;
        return `<!-- wp:heading {"level":3,"className":"site-footer__heading"} --><h3 class="wp-block-heading site-footer__heading">${heading}</h3><!-- /wp:heading --><!-- wp:latest-posts {"postsToShow":${count}} /-->`;
      }
      case 'copyright': {
        const escapeShortcodeNode = (raw: string) =>
          raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const tpl = buildCopyrightShortcodeTemplate(widget);
        const primaryEsc = escapeShortcodeNode(tpl.primaryLine);
        const datePart = tpl.dateLine
          ? `<!-- wp:paragraph {"className":"site-footer__copyright-date"} --><p class="site-footer__copyright-date">${escapeShortcodeNode(tpl.dateLine)}</p><!-- /wp:paragraph -->`
          : '';
        return `<!-- wp:group {"className":"site-footer__copyright"} --><div class="wp-block-group site-footer__copyright"><!-- wp:paragraph --><p>${primaryEsc}</p><!-- /wp:paragraph -->${datePart}</div><!-- /wp:group -->`;
      }
      case 'custom-widget': {
        const escapeShortcodeNode = (raw: string) =>
          raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const heading = escapeHtml(widget.title || 'Custom Widget');
        const copy = widget.text
          ? `<!-- wp:paragraph --><p>${escapeShortcodeNode(widget.text)}</p><!-- /wp:paragraph -->`
          : '';
        const sc = (widget.shortcode || '').trim();
        const scOut =
          sc.startsWith('[') && sc.endsWith(']')
            ? `<!-- wp:shortcode -->${escapeShortcodeNode(sc)}<!-- /wp:shortcode -->`
            : '';
        return `<!-- wp:heading {"level":3,"className":"site-footer__heading"} --><h3 class="wp-block-heading site-footer__heading">${heading}</h3><!-- /wp:heading -->${copy}${scOut}`;
      }
    }
  };

  const lines: string[] = [];

  // 1. Header Top Row announcement widget when announcement bar is enabled
  if (bp.chrome.showAnnouncementBar && bp.chrome.announcementText.trim()) {
    const safeAnnounce = bp.chrome.announcementText
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const announceMarkup = `<!-- wp:paragraph {"className":"pf-announcement-bar"} --><p class="pf-announcement-bar">${safeAnnounce}</p><!-- /wp:paragraph -->`;
    lines.push(
      `\t\t${fn}_insert_block_widgets_if_empty( 'header-top-row', array( '${escapePhpSingleQuoted(announceMarkup)}' ) );`,
    );
  }

  // 2. Header Zones (header-left, header-center, header-right)
  (['left', 'center', 'right'] as HeaderWidgetZone[]).forEach((zone) => {
    const blocks = headerWidgets
      .filter((w) => w.zone === zone)
      .map(buildHeaderBlockMarkup)
      .filter((b): b is string => Boolean(b));
    if (blocks.length > 0) {
      lines.push(
        `\t\t${fn}_insert_block_widgets_if_empty( 'header-${zone}', array(\n${blocks.map((b) => `\t\t\t'${escapePhpSingleQuoted(b)}',`).join('\n')}\n\t\t) );`,
      );
    }
  });

  // 3. Homepage Full-Width Hero Slider widget area
  if (bp.plugins.slideStudioPro.enabled) {
    lines.push(`\t\tif ( function_exists( '${fn}_is_slidestudio_active' ) && ${fn}_is_slidestudio_active() ) {
\t\t\t$hero_markup = '<!-- wp:shortcode -->[${escapePhpSingleQuoted(bp.plugins.slideStudioPro.shortcodeTag)} id="hero"]<!-- /wp:shortcode -->';
\t\t\t${fn}_insert_block_widget_if_empty( 'homepage-hero', $hero_markup );
\t\t}`);
  } else {
    lines.push(`\t\t$hero_markup = '<!-- wp:group {"layout":{"type":"constrained"}} --><div class="wp-block-group"><!-- wp:heading {"level":1} --><h1>${escapePhpSingleQuoted(bp.hero.headline)}</h1><!-- /wp:heading --><!-- wp:paragraph --><p>${safeHeroSummary}</p><!-- /wp:paragraph --></div><!-- /wp:group -->';
\t\t${fn}_insert_block_widget_if_empty( 'homepage-hero', $hero_markup );`);
  }

  // 4. Footer Columns (footer-1 .. footer-N) including Dynamic Copyright & Date shortcode widget
  for (let col = 1; col <= bp.chrome.footerColumns; col += 1) {
    const colBlocks = footerWidgets
      .filter((w) => w.column === col)
      .map(buildFooterBlockMarkup);
    if (colBlocks.length > 0) {
      lines.push(
        `\t\t${fn}_insert_block_widgets_if_empty( 'footer-${col}', array(\n${colBlocks.map((b) => `\t\t\t'${escapePhpSingleQuoted(b)}',`).join('\n')}\n\t\t) );`,
      );
    }
  }

  return lines.join('\n\n');
})()}
	}
}

if ( ! function_exists( '${fn}_seed_starter_posts' ) ) {
	/**
	 * Seed 3 starter blog posts ONLY when the site has no user-authored published posts yet,
	 * so the Homepage Recent Posts grid displays clean native WordPress posts right away.
	 */
	function ${fn}_seed_starter_posts() {
		$existing = get_posts(
			array(
				'post_type'      => 'post',
				'post_status'    => array( 'publish', 'draft' ),
				'posts_per_page' => 5,
				'fields'         => 'ids',
			)
		);

		$user_post_count = 0;
		foreach ( $existing as $pid ) {
			if ( 'hello-world' !== get_post_field( 'post_name', $pid ) ) {
				$user_post_count++;
			}
		}

		if ( $user_post_count > 0 ) {
			return;
		}

		$starter_posts = array(
${bp.recentPostsItems
  .slice(0, 3)
  .map(
    (item) => `\t\t\tarray(
\t\t\t\t'title'    => '${escapePhpSingleQuoted(item.title)}',
\t\t\t\t'excerpt'  => '${escapePhpSingleQuoted(item.excerpt)}',
\t\t\t\t'category' => '${escapePhpSingleQuoted(item.category)}',
\t\t\t),`,
  )
  .join('\n')}
		);

		foreach ( $starter_posts as $entry ) {
			$term_id = 0;
			if ( ! empty( $entry['category'] ) ) {
				$term = term_exists( $entry['category'], 'category' );
				if ( ! $term ) {
					$term = wp_insert_term( $entry['category'], 'category' );
				}
				if ( is_array( $term ) && ! empty( $term['term_id'] ) ) {
					$term_id = absint( $term['term_id'] );
				}
			}

			$post_args = array(
				'post_type'    => 'post',
				'post_status'  => 'publish',
				'post_title'   => wp_strip_all_tags( $entry['title'] ),
				'post_excerpt' => wp_strip_all_tags( $entry['excerpt'] ),
				'post_content' => '<!-- wp:paragraph --><p>' . esc_html( $entry['excerpt'] ) . '</p><!-- /wp:paragraph -->',
			);
			if ( $term_id > 0 ) {
				$post_args['post_category'] = array( $term_id );
			}
			wp_insert_post( $post_args );
		}
	}
}

if ( ! function_exists( '${fn}_get_starter_setup_status' ) ) {
	/**
	 * Inspect live readiness of starter pages, menus, header/footer widgets, and posts for Appearance -> Theme Setup.
	 *
	 * @return array<string, bool>
	 */
	function ${fn}_get_starter_setup_status() {
		$front_id    = absint( get_option( 'page_on_front' ) );
		$posts_id    = absint( get_option( 'page_for_posts' ) );
		$pages_ready = 'page' === get_option( 'show_on_front' )
			&& $front_id > 0 && 'publish' === get_post_status( $front_id )
			&& $posts_id > 0 && 'publish' === get_post_status( $posts_id );

		$locations   = get_theme_mod( 'nav_menu_locations', array() );
		$menus_ready = is_array( $locations ) && ! empty( $locations['primary'] );

		$sidebars     = get_option( 'sidebars_widgets', array() );
		$header_ready = is_array( $sidebars ) && ( ! empty( $sidebars['header-left'] ) || ! empty( $sidebars['header-center'] ) || ! empty( $sidebars['header-right'] ) );
		$hero_ready   = is_array( $sidebars ) && ! empty( $sidebars['homepage-hero'] );
		$footer_ready = is_array( $sidebars ) && ! empty( $sidebars['footer-1'] );

		$post_counts = wp_count_posts( 'post' );
		$posts_ready = isset( $post_counts->publish ) && absint( $post_counts->publish ) >= 1;

		return array(
			'pages_ready'  => $pages_ready,
			'menus_ready'  => $menus_ready,
			'header_ready' => $header_ready,
			'hero_ready'   => $hero_ready,
			'footer_ready' => $footer_ready,
			'posts_ready'  => $posts_ready,
			'all_ready'    => $pages_ready && $menus_ready && $header_ready && $hero_ready && $footer_ready && $posts_ready,
		);
	}
}

if ( ! function_exists( '${fn}_run_full_starter_setup' ) ) {
	/**
	 * Run the complete idempotent starter setup (pages, Reading Settings, menus, empty header/footer/hero widgets & sample posts).
	 *
	 * @param bool $force True when manually triggered from Appearance -> Theme Setup.
	 */
	function ${fn}_run_full_starter_setup( $force = false ) {
		if ( ! apply_filters( '${fn}_enable_starter_setup', true ) ) {
			return;
		}
		if ( ! current_user_can( 'edit_theme_options' ) && ! current_user_can( 'manage_options' ) && ! ( defined( 'WP_CLI' ) && WP_CLI ) ) {
			return;
		}
		if ( ! $force && get_option( '${fn}_starter_setup_done' ) ) {
			return;
		}

		${fn}_provision_starter_pages_and_menu( $force );
		${fn}_seed_starter_widgets();
		${fn}_seed_starter_posts();

		update_option( '${fn}_starter_setup_done', '${safeThemeName}:v3', false );
	}
}
add_action( 'after_switch_theme', '${fn}_run_full_starter_setup' );

if ( ! function_exists( '${fn}_ensure_front_page_active' ) ) {
	/**
	 * Guarantee front-page.php is actively bound to a published static Front Page on theme switch
	 * even if starter setup ran previously, without overriding an existing valid static homepage.
	 */
	function ${fn}_ensure_front_page_active() {
		if ( ! current_user_can( 'manage_options' ) && ! ( defined( 'WP_CLI' ) && WP_CLI ) ) {
			return;
		}
		$front_id = absint( get_option( 'page_on_front' ) );
		if ( 'page' === get_option( 'show_on_front' ) && $front_id > 0 && 'publish' === get_post_status( $front_id ) ) {
			return;
		}
		$home_id = ${fn}_ensure_starter_page(
			'home',
			__( 'Home', '${slug}' ),
			'<!-- wp:paragraph --><p>${safeHeroSummary}</p><!-- /wp:paragraph -->'
		);
		if ( $home_id > 0 ) {
			update_option( 'show_on_front', 'page' );
			update_option( 'page_on_front', $home_id );
		}
	}
}
add_action( 'after_switch_theme', '${fn}_ensure_front_page_active', 20 );
`;
}

export function generateKadenceArchitectureFiles(
  bp: WordPressThemeBlueprint,
): Array<Omit<GeneratedThemeFile, 'sizeBytes'>> {
  const fn = sanitizePhpPrefix(bp.slug);
  const slug = bp.slug;
  const k = resolveKadenceConfig(bp.ecosystem);
  const seo = resolveSeoConfig(bp.ecosystem);
  const cf = resolveCustomFieldsConfig(bp.ecosystem);

  const files: Array<Omit<GeneratedThemeFile, 'sizeBytes'>> = [];

  if (k.modularComponents) {
    files.push(
      makeFile('inc/components/layout.php', 'php', buildKadenceLayoutComponent(bp, fn, slug), 'architecture'),
      makeFile('inc/components/hooks.php', 'php', buildKadenceHooksComponent(fn, slug), 'architecture'),
    );
  }

  if (k.dynamicStyles) {
    files.push(
      makeFile('inc/components/styles.php', 'php', buildKadenceStylesComponent(bp, fn, slug), 'architecture'),
    );
  }

  files.push(
    makeFile(
      'inc/components/header-footer-builder.php',
      'php',
      buildHeaderFooterBuilderComponent(bp, fn, slug),
      'architecture',
    ),
    makeFile(
      'inc/components/starter-setup.php',
      'php',
      buildStarterSetupComponent(bp, fn, slug),
      'architecture',
    ),
  );

  if (k.postSettingsMetabox) {
    files.push(
      makeFile('inc/components/meta.php', 'php', buildPostSettingsMetaComponent(fn, slug), 'architecture'),
    );
  }

  if (k.hookedElements) {
    files.push(
      makeFile('inc/components/elements.php', 'php', buildKadenceElementsComponent(fn, slug), 'architecture'),
    );
  }

  files.push(
    makeFile('inc/components/fonts.php', 'php', buildFontsComponent(bp, fn, slug), 'architecture'),
  );

  if (seo.enabled) {
    files.push(
      makeFile('inc/seo-compat.php', 'php', buildSeoCompatPhp(bp, fn, slug), 'ecosystem'),
    );
  }

  if (cf.enabled) {
    files.push(
      makeFile('inc/custom-fields-compat.php', 'php', buildCustomFieldsCompatPhp(bp, fn, slug), 'ecosystem'),
    );
  }

  return files;
}
