import type {
  FooterWidgetItem,
  GeneratedThemeFile,
  HeaderWidgetItem,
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
  sanitizeHeaderCommentText,
  sanitizePhpPrefix,
  sanitizeSlug,
} from './sanitizers';

function buildWooCommerceCompatPhp(bp: WordPressThemeBlueprint): string {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const fn = sanitizePhpPrefix(slug);
  const wc = bp.ecosystem.woocommerce;

  const gallerySupports: string[] = [];
  if (wc.enableGalleryZoom) gallerySupports.push(`\tadd_theme_support( 'wc-product-gallery-zoom' );`);
  if (wc.enableGalleryLightbox)
    gallerySupports.push(`\tadd_theme_support( 'wc-product-gallery-lightbox' );`);
  if (wc.enableGallerySlider)
    gallerySupports.push(`\tadd_theme_support( 'wc-product-gallery-slider' );`);

  return `<?php
/**
 * Core WooCommerce theme support and token-synchronized styling.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Declare official WooCommerce support and responsive shop grid defaults.
 */
function ${fn}_woocommerce_setup() {
	add_theme_support(
		'woocommerce',
		array(
			'thumbnail_image_width' => 480,
			'single_image_width'    => 760,
			'product_grid'          => array(
				'default_rows'    => 3,
				'min_rows'        => 1,
				'default_columns' => ${wc.shopColumns},
				'min_columns'     => 1,
				'max_columns'     => 4,
			),
		)
	);
${gallerySupports.join('\n')}
}
add_action( 'after_setup_theme', '${fn}_woocommerce_setup' );

/**
 * Enqueue WooCommerce token stylesheet only when WooCommerce is active.
 */
function ${fn}_enqueue_woocommerce_assets() {
	if ( ! class_exists( 'WooCommerce' ) ) {
		return;
	}
	wp_enqueue_style(
		'${slug}-woocommerce-compat',
		get_template_directory_uri() . '/assets/css/woocommerce-compat.css',
		array( '${slug}-style' ),
		${fn.toUpperCase()}_VERSION
	);
}
add_action( 'wp_enqueue_scripts', '${fn}_enqueue_woocommerce_assets', 25 );

/**
 * Align default catalog columns with theme configuration.
 */
function ${fn}_woocommerce_loop_columns() {
	return ${wc.shopColumns};
}
add_filter( 'loop_shop_columns', '${fn}_woocommerce_loop_columns' );
`;
}

function buildWooCommerceCompatCss(bp: WordPressThemeBlueprint): string {
  const wc = bp.ecosystem.woocommerce;
  return `/*
 * WooCommerce Core Compatibility Stylesheet
 * Synchronized with ${sanitizeHeaderCommentText(bp.themeName)} CSS variables
 */

.woocommerce ul.products,
.woocommerce-page ul.products {
  display: grid;
  grid-template-columns: repeat(${wc.shopColumns}, minmax(0, 1fr));
  gap: clamp(1.25rem, 2.5vw, 2rem);
  list-style: none;
  padding: 0;
  margin: 0 0 2.5rem;
}

.woocommerce ul.products::before,
.woocommerce ul.products::after {
  display: none;
}

.woocommerce ul.products li.product,
.woocommerce-page ul.products li.product {
  width: 100% !important;
  float: none !important;
  margin: 0 !important;
  background-color: var(--wp-surface);
  border: 1px solid var(--wp-border);
  border-radius: var(--wp-radius);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  padding: 1.15rem;
}

.woocommerce ul.products li.product a img {
  border-radius: var(--wp-radius-sm);
  aspect-ratio: 4 / 3;
  width: 100%;
  object-fit: cover;
  margin-bottom: 0.9rem;
}

.woocommerce ul.products li.product .woocommerce-loop-product__title {
  font-family: var(--wp-font-display);
  font-size: 1.0625rem;
  color: var(--wp-ink);
  padding: 0;
  margin: 0 0 0.35rem;
}

.woocommerce ul.products li.product .price,
.woocommerce div.product p.price,
.woocommerce div.product span.price {
  color: var(--wp-primary);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  margin-bottom: 0.85rem;
}

.woocommerce span.onsale {
  background-color: var(--wp-accent);
  color: #ffffff;
  border-radius: var(--wp-radius-sm);
  min-height: auto;
  min-width: auto;
  line-height: 1.2;
  padding: 0.3rem 0.6rem;
  font-size: 0.75rem;
  font-weight: 600;
}

.woocommerce a.button,
.woocommerce button.button,
.woocommerce input.button,
.woocommerce #respond input#submit,
.woocommerce a.button.alt,
.woocommerce button.button.alt,
.woocommerce input.button.alt {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.65rem 1.35rem;
  border-radius: var(--wp-radius-sm);
  background-color: var(--wp-primary);
  color: #ffffff;
  font-family: var(--wp-font-body);
  font-weight: 600;
  border: 1px solid transparent;
  transition: filter 150ms ease;
}

.woocommerce a.button:hover,
.woocommerce button.button:hover,
.woocommerce a.button.alt:hover,
.woocommerce button.button.alt:hover {
  background-color: var(--wp-primary);
  color: #ffffff;
  filter: brightness(1.08);
}

.woocommerce form .form-row input.input-text,
.woocommerce form .form-row textarea,
.woocommerce form .form-row select {
  min-height: 44px;
  padding: 0.65rem 0.85rem;
  border: 1px solid var(--wp-border);
  border-radius: var(--wp-radius-sm);
  background-color: var(--wp-surface);
  color: var(--wp-ink);
  font-family: var(--wp-font-body);
}

.woocommerce-message,
.woocommerce-info,
.woocommerce-error {
  border-top-color: var(--wp-primary);
  background-color: var(--wp-surface);
  color: var(--wp-ink);
  border: 1px solid var(--wp-border);
  border-radius: var(--wp-radius-sm);
}

/* Responsive table & grid safety across tablets and phones */
.woocommerce-cart-form {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

@media (max-width: 1024px) {
  .woocommerce ul.products,
  .woocommerce-page ul.products {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .woocommerce ul.products,
  .woocommerce-page ul.products {
    grid-template-columns: 1fr;
  }

  .woocommerce div.product div.images,
  .woocommerce div.product div.summary {
    width: 100% !important;
    float: none !important;
  }
}
`;
}

function buildLearnDashCompatPhp(bp: WordPressThemeBlueprint): string {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const fn = sanitizePhpPrefix(slug);
  const ld = bp.ecosystem.learnDash;

  return `<?php
/**
 * Core LearnDash 3.0 (LD30) LMS compatibility and course grid stylesheet loader.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Declare explicit LearnDash 3.0 support with theme design token alignment.
 */
function ${fn}_learndash_setup() {
	add_theme_support(
		'learndash',
		array(
			'template'       => 'ld30',
			'course_columns' => ${ld.courseColumns},
			'progress_bars'  => ${ld.showProgressBars ? 'true' : 'false'},
		)
	);
}
add_action( 'after_setup_theme', '${fn}_learndash_setup' );

/**
 * Enqueue LearnDash 3.0 stylesheet only when LearnDash LMS is active.
 */
function ${fn}_enqueue_learndash_assets() {
	if ( ! defined( 'LEARNDASH_VERSION' ) && ! class_exists( 'SFWD_LMS' ) ) {
		return;
	}
	wp_enqueue_style(
		'${slug}-learndash-compat',
		get_template_directory_uri() . '/assets/css/learndash-compat.css',
		array( '${slug}-style' ),
		${fn.toUpperCase()}_VERSION
	);
}
add_action( 'wp_enqueue_scripts', '${fn}_enqueue_learndash_assets', 25 );

/**
 * Add body marker class when viewing LearnDash LMS post types.
 */
function ${fn}_learndash_body_class( $classes ) {
	if ( is_singular( array( 'sfwd-courses', 'sfwd-lessons', 'sfwd-topic', 'sfwd-quiz' ) ) ) {
		$classes[] = 'pf-learndash-view';
	}
	return $classes;
}
add_filter( 'body_class', '${fn}_learndash_body_class' );
`;
}

function buildLearnDashCompatCss(bp: WordPressThemeBlueprint): string {
  const ld = bp.ecosystem.learnDash;
  return `/*
 * LearnDash 3.0 (LD30) Core & Course Grid Compatibility Stylesheet
 * Synchronized with ${sanitizeHeaderCommentText(bp.themeName)} CSS variables
 */

.learndash-wrapper {
  font-family: var(--wp-font-body);
  color: var(--wp-ink);
}

.learndash-wrapper h1,
.learndash-wrapper h2,
.learndash-wrapper h3,
.ld-course-list-items .entry-title {
  font-family: var(--wp-font-display);
  color: var(--wp-ink);
}

/* Course Grid Add-on & Shortcode Archive */
.ld-course-list-items,
.ld-course-list-items .row {
  display: grid;
  grid-template-columns: repeat(${ld.courseColumns}, minmax(0, 1fr));
  gap: clamp(1.25rem, 2.5vw, 2rem);
}

.ld_course_grid .thumbnail.course,
.ld-course-list-items .ld_course_grid {
  background-color: var(--wp-surface);
  border: 1px solid var(--wp-border);
  border-radius: var(--wp-radius);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  height: 100%;
  box-shadow: none;
}

.ld_course_grid .thumbnail.course img {
  width: 100%;
  aspect-ratio: 16 / 10;
  object-fit: cover;
}

.ld_course_grid .caption {
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  flex: 1;
}

.ld_course_grid .ribbon {
  background-color: var(--wp-accent);
  color: #ffffff;
  font-weight: 600;
  font-size: 0.75rem;
  border-radius: var(--wp-radius-sm);
}

/* Progress Bars & Status Indicators */
.learndash-wrapper .ld-progress .ld-progress-bar {
  background-color: color-mix(in srgb, var(--wp-ink) 10%, var(--wp-surface));
  border-radius: 999px;
  height: 8px;
  overflow: hidden;
}

.learndash-wrapper .ld-progress .ld-progress-bar .ld-progress-bar-percentage {
  background-color: var(--wp-primary);
}

.learndash-wrapper .ld-status-complete,
.learndash-wrapper .ld-status-icon.ld-status-complete {
  background-color: #16a34a;
  color: #ffffff;
}

.learndash-wrapper .ld-item-list .ld-item-list-item {
  background-color: var(--wp-surface);
  border: 1px solid var(--wp-border);
  border-radius: var(--wp-radius-sm);
}

/* Buttons & Breadcrumbs */
.learndash-wrapper .ld-button,
.learndash-wrapper .btn-join,
.learndash-wrapper #btn-join,
.ld_course_grid .ld_course_grid_button a {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.65rem 1.35rem;
  border-radius: var(--wp-radius-sm);
  background-color: var(--wp-primary) !important;
  color: #ffffff !important;
  font-weight: 600;
  text-decoration: none;
  border: 0;
}

.learndash-wrapper .ld-breadcrumbs {
  background-color: var(--wp-surface);
  border: 1px solid var(--wp-border);
  border-radius: var(--wp-radius-sm);
  padding: 0.75rem 1rem;
  font-size: 0.875rem;
}

@media (max-width: 1024px) {
  .ld-course-list-items,
  .ld-course-list-items .row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .ld-course-list-items,
  .ld-course-list-items .row {
    grid-template-columns: 1fr;
  }

  .learndash-wrapper .ld-content-actions {
    flex-direction: column;
    gap: 0.75rem;
  }
}
`;
}

function buildThemeSystemsCompatPhp(bp: WordPressThemeBlueprint): string {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const fn = sanitizePhpPrefix(slug);
  const ts = bp.ecosystem.themeSystems;

  const elementorBlock = ts.elementorThemeBuilder
    ? `/**
 * Register all Elementor Pro Theme Builder core locations (Header, Footer, Single, Archive, 404).
 *
 * @param object $elementor_theme_manager Elementor Theme Manager instance.
 */
function ${fn}_register_elementor_locations( $elementor_theme_manager ) {
	if ( is_object( $elementor_theme_manager ) && method_exists( $elementor_theme_manager, 'register_all_core_location' ) ) {
		$elementor_theme_manager->register_all_core_location();
	}
}
add_action( 'elementor/theme/register_locations', '${fn}_register_elementor_locations' );`
    : '';

  const hookBridgeBlock = ts.themeHookBridge
    ? `/**
 * Universal Theme Hook Bridge
 * Fires standardized hooks compatible with GeneratePress, Kadence, Astra, and Theme Hook Alliance (THA)
 * so third-party extensions and snippets attach cleanly without modifying template files.
 */
function ${fn}_do_header_before_hooks() {
	do_action( 'tha_header_before' );
	do_action( 'generate_before_header' );
	do_action( 'kadence_before_header' );
	do_action( 'astra_header_before' );
}

function ${fn}_do_header_after_hooks() {
	do_action( 'tha_header_after' );
	do_action( 'generate_after_header' );
	do_action( 'kadence_after_header' );
	do_action( 'astra_header_after' );
}

function ${fn}_do_content_before_hooks() {
	do_action( 'tha_content_before' );
	do_action( 'generate_before_main_content' );
	do_action( 'kadence_before_main_content' );
	do_action( 'astra_content_before' );
}

function ${fn}_do_content_after_hooks() {
	do_action( 'tha_content_after' );
	do_action( 'generate_after_main_content' );
	do_action( 'kadence_after_main_content' );
	do_action( 'astra_content_after' );
}

function ${fn}_do_footer_before_hooks() {
	do_action( 'tha_footer_before' );
	do_action( 'generate_before_footer' );
	do_action( 'kadence_before_footer' );
	do_action( 'astra_footer_before' );
}

function ${fn}_do_footer_after_hooks() {
	do_action( 'tha_footer_after' );
	do_action( 'generate_after_footer' );
	do_action( 'kadence_after_footer' );
	do_action( 'astra_footer_after' );
}`
    : '';

  const builderBodyClasses = ts.pageBuilderCanvas
    ? `/**
 * Add helper body classes when popular visual builders (Elementor, Bricks, Beaver Builder, Divi) are active.
 */
function ${fn}_builder_body_classes( $classes ) {
	if ( defined( 'ELEMENTOR_VERSION' ) ) {
		$classes[] = 'pf-compat-elementor';
	}
	if ( defined( 'BRICKS_VERSION' ) ) {
		$classes[] = 'pf-compat-bricks';
	}
	if ( class_exists( 'FLBuilder' ) ) {
		$classes[] = 'pf-compat-beaver-builder';
	}
	if ( defined( 'ET_BUILDER_PLUGIN_VERSION' ) || function_exists( 'et_setup_theme' ) ) {
		$classes[] = 'pf-compat-divi';
	}
	return $classes;
}
add_filter( 'body_class', '${fn}_builder_body_classes' );

/**
 * Integrate Beaver Themer headers and footers automatically when active.
 */
function ${fn}_beaver_themer_compat() {
	if ( ! class_exists( 'FLThemeBuilderLayoutData' ) ) {
		return;
	}
	$header_ids = FLThemeBuilderLayoutData::get_current_page_header_ids();
	if ( ! empty( $header_ids ) ) {
		add_filter( '${fn}_is_element_disabled', function( $disabled, $element ) {
			return 'header' === $element ? true : $disabled;
		}, 10, 2 );
		add_action( 'kadence_before_header', array( 'FLThemeBuilderLayoutRenderer', 'render_header' ) );
	}
	$footer_ids = FLThemeBuilderLayoutData::get_current_page_footer_ids();
	if ( ! empty( $footer_ids ) ) {
		add_filter( '${fn}_is_element_disabled', function( $disabled, $element ) {
			return 'footer' === $element ? true : $disabled;
		}, 10, 2 );
		add_action( 'kadence_after_footer', array( 'FLThemeBuilderLayoutRenderer', 'render_footer' ) );
	}
}
add_action( 'wp', '${fn}_beaver_themer_compat' );

/**
 * Keep Bricks Builder frontend canvas compatible with theme typography and spacing tokens.
 */
function ${fn}_bricks_compat_assets() {
	if ( ! defined( 'BRICKS_VERSION' ) ) {
		return;
	}
	$css = '.pf-compat-bricks .pf-container{max-width:var(--wp-container);}'
		. '.pf-compat-bricks.full-width-content .pf-container{max-width:100%;padding-inline:0;}';
	wp_add_inline_style( '${slug}-style', $css );
}
add_action( 'wp_enqueue_scripts', '${fn}_bricks_compat_assets', 30 );`
    : '';

  return `<?php
/**
 * Universal WordPress Theme Systems & Page Builder Compatibility Bridge.
 * Supports Gutenberg FSE, Elementor Pro, Bricks, Beaver Builder, Divi, GeneratePress, Kadence, and Astra hooks.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Declare universal builder and Gutenberg block-theme support flags.
 */
function ${fn}_theme_systems_setup() {
	add_theme_support( 'custom-spacing' );
	add_theme_support( 'custom-units' );
	add_theme_support( 'custom-line-height' );
	add_theme_support( 'appearance-tools' );
	add_theme_support( 'block-template-parts' );
	add_theme_support( 'fl-theme-builder-headers' );
	add_theme_support( 'fl-theme-builder-footers' );
	add_theme_support( 'fl-theme-builder-parts' );
}
add_action( 'after_setup_theme', '${fn}_theme_systems_setup', 12 );

${elementorBlock}

${builderBodyClasses}

${hookBridgeBlock}
`;
}

function buildBuilderCanvasTemplatePhp(bp: WordPressThemeBlueprint): string {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  return `<?php
/**
 * Template Name: Full-Width Builder Canvas (Elementor / Bricks / Beaver / Divi)
 * Template Post Type: page, post, sfwd-courses, product
 *
 * Zero-constraint full-width canvas template designed for visual page builders
 * while preserving WordPress header/footer hooks, typography tokens, and accessibility.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

get_header();
?>
<main id="primary-content" class="pf-builder-canvas" role="main">
	<?php
	while ( have_posts() ) :
		the_post();
		the_content();
	endwhile;
	?>
</main>
<?php
get_footer();
`;
}

function buildBlockPartHeaderHtml(bp: WordPressThemeBlueprint): string {
  const safeName = escapePhpSingleQuoted(bp.themeName);
  const headerWidgets = resolveEffectiveHeaderWidgets(
    bp.chrome,
    bp.navItems,
    bp.darkMode.strategy !== 'off',
  );

  const renderBlockHeaderWidget = (w: HeaderWidgetItem): string => {
    switch (w.type) {
      case 'brand':
        return `\t\t<!-- wp:site-title {"level":0} /-->`;
      case 'nav-menu':
        return `\t\t<!-- wp:navigation {"overlayMenu":"mobile","layout":{"type":"flex","justifyContent":"center"}} /-->`;
      case 'search':
        return `\t\t<!-- wp:search {"label":"${escapeHtml(w.label || 'Search')}","showLabel":false,"placeholder":"${escapeHtml(w.placeholder || 'Search...')}","buttonUseIcon":true} /-->`;
      case 'cta-button':
        return `\t\t<!-- wp:buttons -->\n\t\t<div class="wp-block-buttons"><!-- wp:button --><div class="wp-block-button"><a class="wp-block-button__link wp-element-button" href="${escapeHtml(sanitizeWidgetUrl(w.url, '#contact'))}">${escapeHtml(w.label || 'Get Started')}</a></div><!-- /wp:button --></div>\n\t\t<!-- /wp:buttons -->`;
      case 'social-links':
        return `\t\t<!-- wp:social-links {"size":"has-small-icon-size"} --><ul class="wp-block-social-links has-small-icon-size"></ul><!-- /wp:social-links -->`;
      case 'contact-info':
        return `\t\t<!-- wp:paragraph --><p><a href="${escapeHtml(sanitizeWidgetUrl(w.url, '#contact'))}">${escapeHtml(w.label || 'hello@studio.example')}</a></p><!-- /wp:paragraph -->`;
      case 'announcement': {
        const noticeText = escapeHtml(w.label || bp.chrome.announcementText || 'New release available.');
        return w.url && w.url !== '#'
          ? `\t\t<!-- wp:paragraph {"className":"site-header__announcement"} --><p class="site-header__announcement"><a href="${escapeHtml(sanitizeWidgetUrl(w.url, '#'))}">${noticeText}</a></p><!-- /wp:paragraph -->`
          : `\t\t<!-- wp:paragraph {"className":"site-header__announcement"} --><p class="site-header__announcement">${noticeText}</p><!-- /wp:paragraph -->`;
      }
      case 'custom-slot':
        return w.shortcode
          ? `\t\t<!-- wp:shortcode -->${escapeHtml(w.shortcode)}<!-- /wp:shortcode -->`
          : `\t\t<!-- wp:paragraph --><p>${escapeHtml(w.label || 'Custom Widget')}</p><!-- /wp:paragraph -->`;
      default:
        return '';
    }
  };

  const innerBlocks = headerWidgets.map(renderBlockHeaderWidget).filter(Boolean).join('\n');

  return `<!-- wp:group {"tagName":"header","className":"site-header","layout":{"type":"constrained"}} -->
<header class="wp-block-group site-header">
	<!-- wp:group {"align":"wide","layout":{"type":"flex","justifyContent":"space-between","flexWrap":"wrap"}} -->
	<div class="wp-block-group alignwide">
${innerBlocks || '\t\t<!-- wp:site-title {"level":0} /-->\n\t\t<!-- wp:navigation {"overlayMenu":"mobile","layout":{"type":"flex","justifyContent":"right"}} /-->'}
	</div>
	<!-- /wp:group -->
</header>
<!-- /wp:group -->
<!-- PressForge Block Header Part for ${safeName} -->
`;
}

function buildBlockPartFooterHtml(bp: WordPressThemeBlueprint): string {
  const footerWidgets = resolveEffectiveFooterWidgets(bp.chrome, bp.navItems);

  const renderBlockFooterWidget = (w: FooterWidgetItem): string => {
    switch (w.type) {
      case 'brand-bio':
        return `\t\t\t<!-- wp:site-title {"level":0} /-->\n\t\t\t<!-- wp:paragraph --><p>${escapeHtml(w.text || bp.footerTagline)}</p><!-- /wp:paragraph -->`;
      case 'link-list': {
        const items = (w.links && w.links.length > 0 ? w.links : bp.navItems.map((l) => ({ label: l, url: `#${sanitizeSlug(l, 'section')}` })))
          .map((l) => `<li><a href="${escapeHtml(sanitizeWidgetUrl(l.url, '#preview-top'))}">${escapeHtml(l.label)}</a></li>`)
          .join('');
        return `\t\t\t<!-- wp:heading {"level":3} --><h3>${escapeHtml(w.title || 'Explore')}</h3><!-- /wp:heading -->\n\t\t\t<!-- wp:list --><ul>${items}</ul><!-- /wp:list -->`;
      }
      case 'newsletter':
        return `\t\t\t<!-- wp:heading {"level":3} --><h3>${escapeHtml(w.title || 'Newsletter')}</h3><!-- /wp:heading -->\n\t\t\t<!-- wp:paragraph --><p>${escapeHtml(w.text || 'Subscribe for updates.')}</p><!-- /wp:paragraph -->`;
      case 'contact-card':
        return `\t\t\t<!-- wp:heading {"level":3} --><h3>${escapeHtml(w.title || 'Contact')}</h3><!-- /wp:heading -->\n\t\t\t<!-- wp:paragraph --><p>${escapeHtml([w.email, w.phone, w.address].filter(Boolean).join(' · '))}</p><!-- /wp:paragraph -->`;
      case 'social-links':
        return `\t\t\t<!-- wp:heading {"level":3} --><h3>${escapeHtml(w.title || 'Follow Us')}</h3><!-- /wp:heading -->\n\t\t\t<!-- wp:social-links --><ul class="wp-block-social-links"></ul><!-- /wp:social-links -->`;
      case 'cta-card':
        return `\t\t\t<!-- wp:heading {"level":3} --><h3>${escapeHtml(w.title || 'Start a Project')}</h3><!-- /wp:heading -->\n\t\t\t<!-- wp:paragraph --><p>${escapeHtml(w.text || '')}</p><!-- /wp:paragraph -->\n\t\t\t<!-- wp:buttons --><div class="wp-block-buttons"><!-- wp:button --><div class="wp-block-button"><a class="wp-block-button__link wp-element-button" href="${escapeHtml(sanitizeWidgetUrl(w.buttonUrl, '#contact'))}">${escapeHtml(w.buttonLabel || 'Get in Touch')}</a></div><!-- /wp:button --></div><!-- /wp:buttons -->`;
      case 'recent-posts':
        return `\t\t\t<!-- wp:heading {"level":3} --><h3>${escapeHtml(w.title || 'Latest Posts')}</h3><!-- /wp:heading -->\n\t\t\t<!-- wp:latest-posts {"postsToShow":${w.postCount ?? 3}} /-->`;
      case 'copyright': {
        const escapeShortcodeNode = (raw: string) =>
          raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const tpl = buildCopyrightShortcodeTemplate(w);
        const dateBlock = tpl.dateLine
          ? `\n\t\t\t<!-- wp:paragraph {"className":"site-footer__copyright-date"} --><p class="site-footer__copyright-date">${escapeShortcodeNode(tpl.dateLine)}</p><!-- /wp:paragraph -->`
          : '';
        return `\t\t\t<!-- wp:group {"className":"site-footer__copyright","layout":{"type":"constrained"}} --><div class="wp-block-group site-footer__copyright"><!-- wp:paragraph --><p>${escapeShortcodeNode(tpl.primaryLine)}</p><!-- /wp:paragraph -->${dateBlock}</div><!-- /wp:group -->`;
      }
      case 'custom-widget':
        return w.shortcode
          ? `\t\t\t<!-- wp:heading {"level":3} --><h3>${escapeHtml(w.title || 'Widget')}</h3><!-- /wp:heading -->\n\t\t\t<!-- wp:shortcode -->${escapeHtml(w.shortcode)}<!-- /wp:shortcode -->`
          : `\t\t\t<!-- wp:heading {"level":3} --><h3>${escapeHtml(w.title || 'Widget')}</h3><!-- /wp:heading -->\n\t\t\t<!-- wp:paragraph --><p>${escapeHtml(w.text || '')}</p><!-- /wp:paragraph -->`;
      default:
        return '';
    }
  };

  const columnsMarkup: string[] = [];
  for (let col = 1; col <= bp.chrome.footerColumns; col += 1) {
    const colWidgets = footerWidgets.filter((w) => w.column === col);
    columnsMarkup.push(`\t\t<!-- wp:column -->
\t\t<div class="wp-block-column">
${colWidgets.map(renderBlockFooterWidget).filter(Boolean).join('\n')}
\t\t</div>
\t\t<!-- /wp:column -->`);
  }

  return `<!-- wp:group {"tagName":"footer","className":"site-footer","layout":{"type":"constrained"}} -->
<footer class="wp-block-group site-footer">
	<!-- wp:columns {"align":"wide"} -->
	<div class="wp-block-columns alignwide">
${columnsMarkup.join('\n')}
	</div>
	<!-- /wp:columns -->
</footer>
<!-- /wp:group -->
`;
}

function buildBlockTemplateIndexHtml(): string {
  return `<!-- wp:template-part {"slug":"header","tagName":"header"} /-->

<!-- wp:group {"tagName":"main","layout":{"type":"constrained"}} -->
<main class="wp-block-group pf-section">
	<!-- wp:query-title {"type":"archive","align":"wide"} /-->
	<!-- wp:query {"query":{"perPage":9,"pages":0,"offset":0,"postType":"post","inherit":true},"align":"wide"} -->
	<div class="wp-block-query alignwide">
		<!-- wp:post-template {"layout":{"type":"grid","columnCount":3}} -->
			<!-- wp:post-featured-image {"isLink":true,"aspectRatio":"4/3"} /-->
			<!-- wp:post-date /-->
			<!-- wp:post-title {"isLink":true,"level":3} /-->
			<!-- wp:post-excerpt /-->
		<!-- /wp:post-template -->
		<!-- wp:query-pagination {"layout":{"type":"flex","justifyContent":"center"}} -->
			<!-- wp:query-pagination-previous /-->
			<!-- wp:query-pagination-numbers /-->
			<!-- wp:query-pagination-next /-->
		<!-- /wp:query-pagination -->
	</div>
	<!-- /wp:query -->
</main>
<!-- /wp:group -->

<!-- wp:template-part {"slug":"footer","tagName":"footer"} /-->
`;
}

function buildBlockTemplateHomeHtml(): string {
  return `<!-- wp:template-part {"slug":"header","tagName":"header"} /-->

<!-- wp:group {"tagName":"main","layout":{"type":"constrained"}} -->
<main class="wp-block-group pf-section">
	<!-- wp:heading {"level":1,"align":"wide"} -->
	<h1 class="wp-block-heading alignwide">Blog</h1>
	<!-- /wp:heading -->
	<!-- wp:categories {"displayAsDropdown":false,"showPostCounts":false,"align":"wide"} /-->
	<!-- wp:query {"query":{"perPage":9,"pages":0,"offset":0,"postType":"post","inherit":true},"align":"wide"} -->
	<div class="wp-block-query alignwide">
		<!-- wp:post-template {"layout":{"type":"grid","columnCount":3}} -->
			<!-- wp:post-featured-image {"isLink":true,"aspectRatio":"4/3"} /-->
			<!-- wp:post-terms {"term":"category"} /-->
			<!-- wp:post-date /-->
			<!-- wp:post-title {"isLink":true,"level":3} /-->
			<!-- wp:post-excerpt /-->
		<!-- /wp:post-template -->
		<!-- wp:query-pagination {"layout":{"type":"flex","justifyContent":"center"}} -->
			<!-- wp:query-pagination-previous /-->
			<!-- wp:query-pagination-numbers /-->
			<!-- wp:query-pagination-next /-->
		<!-- /wp:query-pagination -->
	</div>
	<!-- /wp:query -->
</main>
<!-- /wp:group -->

<!-- wp:template-part {"slug":"footer","tagName":"footer"} /-->
`;
}

function buildBlockTemplateContactUsHtml(bp: WordPressThemeBlueprint): string {
  const safeEmail = escapeHtml(`hello@${sanitizeSlug(bp.slug || bp.themeName)}.com`);
  const safeRegion = escapeHtml(bp.hero.eyebrow || bp.themeName);
  const safeHeading = escapeHtml(bp.formaForgeSection.heading || 'Contact Us');
  const safeSub = escapeHtml(
    bp.formaForgeSection.subheading ||
      'Reach out directly for project inquiries, consultations, or support.',
  );
  const shortcodeBlock = bp.plugins.formaForge.enabled
    ? `<!-- wp:shortcode -->[${escapeHtml(bp.plugins.formaForge.shortcodeTag)} id="primary"]<!-- /wp:shortcode -->`
    : `<!-- wp:paragraph --><p>Add your contact form block or shortcode here.</p><!-- /wp:paragraph -->`;

  return `<!-- wp:template-part {"slug":"header","tagName":"header"} /-->

<!-- wp:group {"tagName":"main","layout":{"type":"constrained"}} -->
<main class="wp-block-group pf-section">
	<!-- wp:post-title {"level":1,"align":"wide"} /-->
	<!-- wp:columns {"align":"wide"} -->
	<div class="wp-block-columns alignwide">
		<!-- wp:column -->
		<div class="wp-block-column">
			<!-- wp:heading {"level":2} --><h2>${safeHeading}</h2><!-- /wp:heading -->
			<!-- wp:paragraph --><p>${safeSub}</p><!-- /wp:paragraph -->
			<!-- wp:paragraph --><p><strong>Email:</strong> ${safeEmail}</p><!-- /wp:paragraph -->
			<!-- wp:paragraph --><p><strong>Region:</strong> ${safeRegion}</p><!-- /wp:paragraph -->
		</div>
		<!-- /wp:column -->
		<!-- wp:column -->
		<div class="wp-block-column">
			${shortcodeBlock}
		</div>
		<!-- /wp:column -->
	</div>
	<!-- /wp:columns -->
	<!-- wp:post-content {"align":"wide","layout":{"type":"constrained"}} /-->
</main>
<!-- /wp:group -->

<!-- wp:template-part {"slug":"footer","tagName":"footer"} /-->
`;
}

function buildBlockTemplateSingleHtml(): string {
  return `<!-- wp:template-part {"slug":"header","tagName":"header"} /-->

<!-- wp:group {"tagName":"main","layout":{"type":"constrained"}} -->
<main class="wp-block-group pf-section">
	<!-- wp:post-date /-->
	<!-- wp:post-title {"level":1} /-->
	<!-- wp:post-featured-image /-->
	<!-- wp:post-content {"layout":{"type":"constrained"}} /-->
</main>
<!-- /wp:group -->

<!-- wp:template-part {"slug":"footer","tagName":"footer"} /-->
`;
}

function buildBlockTemplatePageHtml(): string {
  return `<!-- wp:template-part {"slug":"header","tagName":"header"} /-->

<!-- wp:group {"tagName":"header","className":"pf-page-title-band","layout":{"type":"constrained"}} -->
<header class="wp-block-group pf-page-title-band">
	<!-- wp:post-title {"level":1,"align":"wide","className":"pf-page-title-band__title"} /-->
</header>
<!-- /wp:group -->

<!-- wp:group {"tagName":"main","layout":{"type":"constrained"}} -->
<main class="wp-block-group pf-section">
	<!-- wp:post-content {"layout":{"type":"constrained"}} /-->
</main>
<!-- /wp:group -->

<!-- wp:template-part {"slug":"footer","tagName":"footer"} /-->
`;
}

function buildBlockTemplateFrontPageHtml(bp: WordPressThemeBlueprint): string {
  const ssTag = sanitizeSlug(bp.plugins.slideStudioPro.shortcodeTag || 'slidestudio_pro').replace(
    /-/g,
    '_',
  );
  const sliderBlock = bp.plugins.slideStudioPro.enabled
    ? `<!-- wp:shortcode -->[${ssTag} id="hero"]<!-- /wp:shortcode -->`
    : `<!-- wp:paragraph {"align":"center"} --><p class="has-text-align-center">Full-Width Homepage Hero Slider — Insert a Slider, Shortcode, or Cover block here.</p><!-- /wp:paragraph -->`;

  return `<!-- wp:template-part {"slug":"header","tagName":"header"} /-->

<!-- wp:group {"tagName":"section","align":"full","className":"pf-front-hero-fullwidth","layout":{"type":"default"}} -->
<section class="wp-block-group alignfull pf-front-hero-fullwidth">
	${sliderBlock}
</section>
<!-- /wp:group -->

<!-- wp:group {"tagName":"main","layout":{"type":"constrained"}} -->
<main class="wp-block-group pf-section">
	<!-- wp:post-content {"layout":{"type":"constrained"}} /-->
</main>
<!-- /wp:group -->

<!-- wp:template-part {"slug":"footer","tagName":"footer"} /-->
`;
}

export function generateEcosystemFiles(
  bp: WordPressThemeBlueprint,
): Array<Omit<GeneratedThemeFile, 'sizeBytes'>> {
  const files: Array<Omit<GeneratedThemeFile, 'sizeBytes'>> = [];

  files.push({
    path: 'inc/theme-systems-compat.php',
    language: 'php',
    category: 'ecosystem',
    content: buildThemeSystemsCompatPhp(bp),
  });

  if (bp.ecosystem.themeSystems.pageBuilderCanvas) {
    files.push({
      path: 'page-templates/template-builder-canvas.php',
      language: 'php',
      category: 'ecosystem',
      content: buildBuilderCanvasTemplatePhp(bp),
    });
  }

  if (bp.ecosystem.themeSystems.gutenbergFse) {
    files.push(
      {
        path: 'parts/header.html',
        language: 'html',
        category: 'block-theme',
        content: buildBlockPartHeaderHtml(bp),
      },
      {
        path: 'parts/footer.html',
        language: 'html',
        category: 'block-theme',
        content: buildBlockPartFooterHtml(bp),
      },
      {
        path: 'templates/front-page.html',
        language: 'html',
        category: 'block-theme',
        content: buildBlockTemplateFrontPageHtml(bp),
      },
      {
        path: 'templates/index.html',
        language: 'html',
        category: 'block-theme',
        content: buildBlockTemplateIndexHtml(),
      },
      {
        path: 'templates/home.html',
        language: 'html',
        category: 'block-theme',
        content: buildBlockTemplateHomeHtml(),
      },
      {
        path: 'templates/page-contact-us.html',
        language: 'html',
        category: 'block-theme',
        content: buildBlockTemplateContactUsHtml(bp),
      },
      {
        path: 'templates/single.html',
        language: 'html',
        category: 'block-theme',
        content: buildBlockTemplateSingleHtml(),
      },
      {
        path: 'templates/page.html',
        language: 'html',
        category: 'block-theme',
        content: buildBlockTemplatePageHtml(),
      },
    );
  }

  if (bp.ecosystem.woocommerce.enabled) {
    files.push(
      {
        path: 'inc/woocommerce-compat.php',
        language: 'php',
        category: 'ecosystem',
        content: buildWooCommerceCompatPhp(bp),
      },
      {
        path: 'assets/css/woocommerce-compat.css',
        language: 'css',
        category: 'ecosystem',
        content: buildWooCommerceCompatCss(bp),
      },
    );
  }

  if (bp.ecosystem.learnDash.enabled) {
    files.push(
      {
        path: 'inc/learndash-compat.php',
        language: 'php',
        category: 'ecosystem',
        content: buildLearnDashCompatPhp(bp),
      },
      {
        path: 'assets/css/learndash-compat.css',
        language: 'css',
        category: 'ecosystem',
        content: buildLearnDashCompatCss(bp),
      },
    );
  }

  return files;
}
