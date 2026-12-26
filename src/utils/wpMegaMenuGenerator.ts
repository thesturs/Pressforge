import type { MegaMenuConfig, MegaMenuItem, WordPressThemeBlueprint } from '../types/theme';
import {
  MEGA_MENU_ICONS,
  MEGA_MENU_WIDGET_AREA_SLOTS,
  buildMegaMenuTree,
  resolveEffectiveMegaMenu,
  resolveMegaMenuMobileSettings,
} from './megaMenu';
import { escapePhpSingleQuoted, sanitizeSlug } from './sanitizers';

function buildPhpIconMapEntries(): string {
  return MEGA_MENU_ICONS.map((icon) => {
    const svg = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon.svgPath}</svg>`;
    return `\t\t\t'${escapePhpSingleQuoted(icon.key)}' => '${escapePhpSingleQuoted(svg)}',`;
  }).join('\n');
}

function buildPhpIconSelectOptions(): string {
  return MEGA_MENU_ICONS.map(
    (icon) =>
      `\t\t\t'${escapePhpSingleQuoted(icon.key)}' => __( '${escapePhpSingleQuoted(icon.label)}', '__SLUG__' ),`,
  ).join('\n');
}

/**
 * Generates inc/mega-menu.php — Native WordPress Appearance -> Menus Mega Menu Builder,
 * 4 dedicated Mega Menu Widget Areas (mega-menu-1..4), Custom Walker_Nav_Menu, and
 * secure nonce-verified menu item custom fields.
 */
export function generateWpMegaMenuPhp(
  bp: WordPressThemeBlueprint,
  fn: string,
  slug: string,
): string {
  const mega = resolveEffectiveMegaMenu(bp);
  const megaMobile = resolveMegaMenuMobileSettings(mega);
  const iconOptions = buildPhpIconSelectOptions().replaceAll('__SLUG__', slug);
  const widgetAreaOptions = MEGA_MENU_WIDGET_AREA_SLOTS.map(
    (slot) => `\t\t\t'${slot.slot}' => __( '${escapePhpSingleQuoted(slot.label)}', '${slug}' ),`,
  ).join('\n');

  return `<?php
/**
 * Native WordPress Mega Menu Module (Appearance -> Menus & Widget Areas).
 *
 * Extends WordPress's built-in Appearance -> Menus drag-and-indent screen with
 * Mega Menu controls (columns, panel width, icons, badges, featured images,
 * promotional cards, live WordPress Widget Areas, and per-item mobile visibility)
 * plus an accessible Walker_Nav_Menu renderer and responsive full-screen mobile
 * accordion overlay with zero external plugin dependencies.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! function_exists( '${fn}_is_mega_menu_enabled' ) ) {
	/**
	 * Determine whether Mega Menu rendering is enabled via Theme Options.
	 */
	function ${fn}_is_mega_menu_enabled() {
		return (bool) get_theme_mod( '${fn}_mega_menu_enabled', ${mega.enabled ? 'true' : 'false'} );
	}
}

if ( ! function_exists( '${fn}_get_mega_menu_trigger_mode' ) ) {
	/**
	 * Return Mega Menu trigger mode: 'hover-click' or 'click'.
	 */
	function ${fn}_get_mega_menu_trigger_mode() {
		$mode = get_theme_mod( '${fn}_mega_menu_trigger', '${mega.triggerMode}' );
		return in_array( $mode, array( 'hover-click', 'click' ), true ) ? $mode : 'hover-click';
	}
}

if ( ! function_exists( '${fn}_get_mega_menu_mobile_breakpoint' ) ) {
	/**
	 * Return pixel width below which the Mega Menu transforms into a full-screen mobile overlay.
	 */
	function ${fn}_get_mega_menu_mobile_breakpoint() {
		$bp = absint( get_theme_mod( '${fn}_mega_mobile_breakpoint', ${megaMobile.mobileBreakpointPx} ) );
		return max( 600, min( 1280, $bp ) );
	}
}

if ( ! function_exists( '${fn}_show_mega_widgets_on_mobile' ) ) {
	/**
	 * Determine whether embedded Mega Menu widgets appear inside mobile accordions.
	 */
	function ${fn}_show_mega_widgets_on_mobile() {
		return (bool) get_theme_mod( '${fn}_mega_mobile_widgets', ${megaMobile.showWidgetsOnMobile ? 'true' : 'false'} );
	}
}

if ( ! function_exists( '${fn}_show_mega_promos_on_mobile' ) ) {
	/**
	 * Determine whether Mega Menu promo cards appear inside mobile accordions.
	 */
	function ${fn}_show_mega_promos_on_mobile() {
		return (bool) get_theme_mod( '${fn}_mega_mobile_promos', ${megaMobile.showPromoCardsOnMobile ? 'true' : 'false'} );
	}
}

if ( ! function_exists( '${fn}_get_mega_menu_icon_map' ) ) {
	/**
	 * Curated inline SVG icon map for Mega Menu links and column headers.
	 *
	 * @return array<string, string>
	 */
	function ${fn}_get_mega_menu_icon_map() {
		return array(
${buildPhpIconMapEntries()}
		);
	}
}

if ( ! function_exists( '${fn}_get_mega_menu_icon_svg' ) ) {
	/**
	 * Return safe inline SVG markup for an allowlisted Mega Menu icon key.
	 *
	 * @param string $key Icon identifier.
	 * @return string SVG markup or empty string.
	 */
	function ${fn}_get_mega_menu_icon_svg( $key ) {
		$key = sanitize_key( (string) $key );
		if ( '' === $key || 'none' === $key ) {
			return '';
		}
		$map = ${fn}_get_mega_menu_icon_map();
		return isset( $map[ $key ] ) ? $map[ $key ] : '';
	}
}

if ( ! function_exists( '${fn}_register_mega_menu_widget_areas' ) ) {
	/**
	 * Register 4 dedicated Mega Menu Widget Areas (mega-menu-1..4) under Appearance -> Widgets.
	 */
	function ${fn}_register_mega_menu_widget_areas() {
		$areas = array(
			'mega-menu-1' => array(
				'name'        => __( 'Mega Menu Widget Area 1 (Search & Tools)', '${slug}' ),
				'description' => __( 'Assign to any menu item inside Appearance -> Menus to embed live widgets inside a Mega Menu panel.', '${slug}' ),
			),
			'mega-menu-2' => array(
				'name'        => __( 'Mega Menu Widget Area 2 (Featured CTA)', '${slug}' ),
				'description' => __( 'Ideal for promotional callouts, buttons, or featured banners inside a Mega Menu column.', '${slug}' ),
			),
			'mega-menu-3' => array(
				'name'        => __( 'Mega Menu Widget Area 3 (Recent Posts / Feed)', '${slug}' ),
				'description' => __( 'Ideal for Latest Posts, Categories, or WooCommerce product blocks inside a Mega Menu.', '${slug}' ),
			),
			'mega-menu-4' => array(
				'name'        => __( 'Mega Menu Widget Area 4 (Newsletter & Contact)', '${slug}' ),
				'description' => __( 'Ideal for signup forms, contact info, or custom HTML blocks inside a Mega Menu.', '${slug}' ),
			),
		);

		foreach ( $areas as $id => $meta ) {
			register_sidebar(
				array(
					'name'          => $meta['name'],
					'id'            => $id,
					'description'   => $meta['description'],
					'before_widget' => '<div id="%1$s" class="pf-mega-widget %2$s">',
					'after_widget'  => '</div>',
					'before_title'  => '<h4 class="pf-mega-widget__title">',
					'after_title'   => '</h4>',
				)
			);
		}
	}
}
add_action( 'widgets_init', '${fn}_register_mega_menu_widget_areas', 16 );

if ( ! function_exists( '${fn}_mega_menu_custom_fields' ) ) {
	/**
	 * Render native Mega Menu fields inside WordPress Appearance -> Menus items (WP 5.4+).
	 *
	 * @param string|int $item_id   Menu item ID.
	 * @param WP_Post    $menu_item Menu item object.
	 * @param int        $depth     Item nesting depth (0 = top level, 1 = column, 2 = link).
	 * @param stdClass   $args      Menu args.
	 */
	function ${fn}_mega_menu_custom_fields( $item_id, $menu_item, $depth, $args ) {
		static $nonce_printed = false;
		if ( ! $nonce_printed ) {
			wp_nonce_field( '${fn}_save_mega_menu_meta', '${fn}_mega_menu_nonce' );
			$nonce_printed = true;
		}

		$id            = absint( $item_id );
		$mega_enabled  = '1' === get_post_meta( $id, '_pf_mega_enabled', true );
		$mega_columns  = absint( get_post_meta( $id, '_pf_mega_columns', true ) );
		if ( ! in_array( $mega_columns, array( 2, 3, 4 ), true ) ) {
			$mega_columns = 3;
		}
		$mega_width    = (string) get_post_meta( $id, '_pf_mega_width', true );
		if ( ! in_array( $mega_width, array( 'container', 'full', 'auto' ), true ) ) {
			$mega_width = 'container';
		}
		$icon          = sanitize_key( (string) get_post_meta( $id, '_pf_mega_icon', true ) );
		$badge         = (string) get_post_meta( $id, '_pf_mega_badge', true );
		$hide_title    = '1' === get_post_meta( $id, '_pf_mega_hide_title', true );
		$hide_mobile   = '1' === get_post_meta( $id, '_pf_mega_hide_mobile', true );
		$featured_img  = (string) get_post_meta( $id, '_pf_mega_featured_img', true );
		$widget_area   = sanitize_key( (string) get_post_meta( $id, '_pf_mega_widget_area', true ) );

		$promo_enabled = '1' === get_post_meta( $id, '_pf_mega_promo_enabled', true );
		$promo_eyebrow = (string) get_post_meta( $id, '_pf_mega_promo_eyebrow', true );
		$promo_title   = (string) get_post_meta( $id, '_pf_mega_promo_title', true );
		$promo_desc    = (string) get_post_meta( $id, '_pf_mega_promo_desc', true );
		$promo_cta     = (string) get_post_meta( $id, '_pf_mega_promo_cta', true );
		$promo_url     = (string) get_post_meta( $id, '_pf_mega_promo_url', true );
		$promo_img     = (string) get_post_meta( $id, '_pf_mega_promo_img', true );

		$icon_choices = array(
			'none' => __( 'None', '${slug}' ),
${iconOptions}
		);

		$widget_choices = array(
			''          => __( 'None (Standard Menu Link)', '${slug}' ),
${widgetAreaOptions}
			'sidebar-1' => __( 'Primary Sidebar (sidebar-1)', '${slug}' ),
		);
		?>
		<fieldset class="pf-mega-admin-box" style="margin:10px 0;padding:10px 12px;border:1px solid #dcdcde;background:#f8fafc;border-radius:4px;clear:both;">
			<legend style="font-weight:600;font-size:12px;color:#1d2327;padding:0 4px;">
				<?php esc_html_e( 'Mega Menu Options', '${slug}' ); ?>
			</legend>

			<?php if ( 0 === (int) $depth ) : ?>
				<p class="description description-wide" style="margin:4px 0 8px;">
					<label>
						<input type="checkbox" name="pf_mega_enabled[<?php echo esc_attr( $id ); ?>]" value="1" <?php checked( $mega_enabled ); ?> />
						<strong><?php esc_html_e( 'Enable Multi-Column Mega Menu for this top-level item', '${slug}' ); ?></strong>
					</label>
				</p>

				<p class="description description-thin" style="margin:4px 0 8px;">
					<label for="pf-mega-cols-<?php echo esc_attr( $id ); ?>">
						<?php esc_html_e( 'Columns', '${slug}' ); ?><br />
						<select id="pf-mega-cols-<?php echo esc_attr( $id ); ?>" name="pf_mega_columns[<?php echo esc_attr( $id ); ?>]" class="widefat">
							<option value="2" <?php selected( $mega_columns, 2 ); ?>><?php esc_html_e( '2 Columns', '${slug}' ); ?></option>
							<option value="3" <?php selected( $mega_columns, 3 ); ?>><?php esc_html_e( '3 Columns', '${slug}' ); ?></option>
							<option value="4" <?php selected( $mega_columns, 4 ); ?>><?php esc_html_e( '4 Columns', '${slug}' ); ?></option>
						</select>
					</label>
				</p>

				<p class="description description-thin" style="margin:4px 0 8px;">
					<label for="pf-mega-width-<?php echo esc_attr( $id ); ?>">
						<?php esc_html_e( 'Panel Width', '${slug}' ); ?><br />
						<select id="pf-mega-width-<?php echo esc_attr( $id ); ?>" name="pf_mega_width[<?php echo esc_attr( $id ); ?>]" class="widefat">
							<option value="container" <?php selected( $mega_width, 'container' ); ?>><?php esc_html_e( 'Container Width', '${slug}' ); ?></option>
							<option value="full" <?php selected( $mega_width, 'full' ); ?>><?php esc_html_e( 'Full Viewport Width', '${slug}' ); ?></option>
							<option value="auto" <?php selected( $mega_width, 'auto' ); ?>><?php esc_html_e( 'Compact Auto Width', '${slug}' ); ?></option>
						</select>
					</label>
				</p>
			<?php endif; ?>

			<p class="description description-thin" style="margin:4px 0 8px;">
				<label for="pf-mega-icon-<?php echo esc_attr( $id ); ?>">
					<?php esc_html_e( 'Icon', '${slug}' ); ?><br />
					<select id="pf-mega-icon-<?php echo esc_attr( $id ); ?>" name="pf_mega_icon[<?php echo esc_attr( $id ); ?>]" class="widefat">
						<?php foreach ( $icon_choices as $icon_key => $icon_label ) : ?>
							<option value="<?php echo esc_attr( $icon_key ); ?>" <?php selected( $icon ? $icon : 'none', $icon_key ); ?>>
								<?php echo esc_html( $icon_label ); ?>
							</option>
						<?php endforeach; ?>
					</select>
				</label>
			</p>

			<p class="description description-thin" style="margin:4px 0 8px;">
				<label for="pf-mega-badge-<?php echo esc_attr( $id ); ?>">
					<?php esc_html_e( 'Badge Tag (e.g. New, Hot)', '${slug}' ); ?><br />
					<input type="text" id="pf-mega-badge-<?php echo esc_attr( $id ); ?>" name="pf_mega_badge[<?php echo esc_attr( $id ); ?>]" value="<?php echo esc_attr( $badge ); ?>" class="widefat" maxlength="20" />
				</label>
			</p>

			<?php if ( (int) $depth >= 1 ) : ?>
				<p class="description description-wide" style="margin:4px 0 8px;">
					<label for="pf-mega-widget-<?php echo esc_attr( $id ); ?>">
						<?php esc_html_e( 'Embed WordPress Widget Area (Appearance -> Widgets)', '${slug}' ); ?><br />
						<select id="pf-mega-widget-<?php echo esc_attr( $id ); ?>" name="pf_mega_widget_area[<?php echo esc_attr( $id ); ?>]" class="widefat">
							<?php foreach ( $widget_choices as $slot_key => $slot_label ) : ?>
								<option value="<?php echo esc_attr( $slot_key ); ?>" <?php selected( $widget_area, $slot_key ); ?>>
									<?php echo esc_html( $slot_label ); ?>
								</option>
							<?php endforeach; ?>
						</select>
					</label>
				</p>

				<p class="description description-wide" style="margin:4px 0 8px;">
					<label for="pf-mega-img-<?php echo esc_attr( $id ); ?>">
						<?php esc_html_e( 'Featured Card Image URL (optional)', '${slug}' ); ?><br />
						<input type="url" id="pf-mega-img-<?php echo esc_attr( $id ); ?>" name="pf_mega_featured_img[<?php echo esc_attr( $id ); ?>]" value="<?php echo esc_attr( $featured_img ); ?>" class="widefat" placeholder="https://example.com/image.jpg" />
					</label>
				</p>
			<?php endif; ?>

			<?php if ( 1 === (int) $depth ) : ?>
				<p class="description description-wide" style="margin:4px 0 8px;">
					<label>
						<input type="checkbox" name="pf_mega_hide_title[<?php echo esc_attr( $id ); ?>]" value="1" <?php checked( $hide_title ); ?> />
						<?php esc_html_e( 'Hide column heading label (useful for widget-only or image-card columns)', '${slug}' ); ?>
					</label>
				</p>
			<?php endif; ?>

			<?php if ( 0 === (int) $depth ) : ?>
				<details style="margin-top:6px;padding-top:6px;border-top:1px solid #e2e8f0;clear:both;"<?php echo $promo_enabled ? ' open' : ''; ?>>
					<summary style="cursor:pointer;font-weight:600;font-size:12px;color:#334155;">
						<?php esc_html_e( 'Optional Featured Promo Card inside Mega Menu', '${slug}' ); ?>
					</summary>
					<p class="description description-wide" style="margin:6px 0;">
						<label>
							<input type="checkbox" name="pf_mega_promo_enabled[<?php echo esc_attr( $id ); ?>]" value="1" <?php checked( $promo_enabled ); ?> />
							<?php esc_html_e( 'Show Featured Promo Card alongside columns', '${slug}' ); ?>
						</label>
					</p>
					<p class="description description-thin" style="margin:4px 0;">
						<label>
							<?php esc_html_e( 'Promo Eyebrow', '${slug}' ); ?><br />
							<input type="text" name="pf_mega_promo_eyebrow[<?php echo esc_attr( $id ); ?>]" value="<?php echo esc_attr( $promo_eyebrow ); ?>" class="widefat" maxlength="32" />
						</label>
					</p>
					<p class="description description-thin" style="margin:4px 0;">
						<label>
							<?php esc_html_e( 'Promo Title', '${slug}' ); ?><br />
							<input type="text" name="pf_mega_promo_title[<?php echo esc_attr( $id ); ?>]" value="<?php echo esc_attr( $promo_title ); ?>" class="widefat" maxlength="80" />
						</label>
					</p>
					<p class="description description-wide" style="margin:4px 0;">
						<label>
							<?php esc_html_e( 'Promo Description', '${slug}' ); ?><br />
							<input type="text" name="pf_mega_promo_desc[<?php echo esc_attr( $id ); ?>]" value="<?php echo esc_attr( $promo_desc ); ?>" class="widefat" maxlength="160" />
						</label>
					</p>
					<p class="description description-thin" style="margin:4px 0;">
						<label>
							<?php esc_html_e( 'Button Label', '${slug}' ); ?><br />
							<input type="text" name="pf_mega_promo_cta[<?php echo esc_attr( $id ); ?>]" value="<?php echo esc_attr( $promo_cta ); ?>" class="widefat" maxlength="40" />
						</label>
					</p>
					<p class="description description-thin" style="margin:4px 0;">
						<label>
							<?php esc_html_e( 'Button URL', '${slug}' ); ?><br />
							<input type="url" name="pf_mega_promo_url[<?php echo esc_attr( $id ); ?>]" value="<?php echo esc_attr( $promo_url ); ?>" class="widefat" />
						</label>
					</p>
					<p class="description description-wide" style="margin:4px 0;">
						<label>
							<?php esc_html_e( 'Promo Image URL (optional)', '${slug}' ); ?><br />
							<input type="url" name="pf_mega_promo_img[<?php echo esc_attr( $id ); ?>]" value="<?php echo esc_attr( $promo_img ); ?>" class="widefat" />
						</label>
					</p>
				</details>
			<?php endif; ?>

			<p class="description description-wide" style="margin:6px 0 4px;padding-top:6px;border-top:1px solid #e2e8f0;clear:both;">
				<label>
					<input type="checkbox" name="pf_mega_hide_mobile[<?php echo esc_attr( $id ); ?>]" value="1" <?php checked( $hide_mobile ); ?> />
					<?php esc_html_e( 'Hide this item inside the mobile full-screen menu overlay', '${slug}' ); ?>
				</label>
			</p>

			<p style="margin:6px 0 0;font-size:11px;color:#64748b;clear:both;">
				<?php esc_html_e( 'Tip: Enable "Description" in Screen Options (top right) to add item subtitles inside the Mega Menu.', '${slug}' ); ?>
			</p>
		</fieldset>
		<?php
	}
}
add_action( 'wp_nav_menu_item_custom_fields', '${fn}_mega_menu_custom_fields', 10, 4 );

if ( ! function_exists( '${fn}_save_mega_menu_custom_fields' ) ) {
	/**
	 * Securely persist Mega Menu post meta when saving Appearance -> Menus.
	 *
	 * @param int $menu_id         Menu term ID.
	 * @param int $menu_item_db_id Menu item post ID.
	 */
	function ${fn}_save_mega_menu_custom_fields( $menu_id, $menu_item_db_id ) {
		if ( ! isset( $_POST['${fn}_mega_menu_nonce'] ) ) {
			return;
		}
		$nonce = sanitize_text_field( wp_unslash( $_POST['${fn}_mega_menu_nonce'] ) );
		if ( ! wp_verify_nonce( $nonce, '${fn}_save_mega_menu_meta' ) ) {
			return;
		}
		if ( ! current_user_can( 'edit_theme_options' ) ) {
			return;
		}

		$id = absint( $menu_item_db_id );
		if ( $id <= 0 ) {
			return;
		}

		// Checkbox: Mega Menu enabled
		if ( isset( $_POST['pf_mega_enabled'][ $id ] ) && '1' === wp_unslash( $_POST['pf_mega_enabled'][ $id ] ) ) {
			update_post_meta( $id, '_pf_mega_enabled', '1' );
		} else {
			delete_post_meta( $id, '_pf_mega_enabled' );
		}

		// Columns (2 | 3 | 4)
		if ( isset( $_POST['pf_mega_columns'][ $id ] ) ) {
			$cols = absint( wp_unslash( $_POST['pf_mega_columns'][ $id ] ) );
			if ( in_array( $cols, array( 2, 3, 4 ), true ) ) {
				update_post_meta( $id, '_pf_mega_columns', $cols );
			}
		}

		// Panel width (container | full | auto)
		if ( isset( $_POST['pf_mega_width'][ $id ] ) ) {
			$width = sanitize_key( wp_unslash( $_POST['pf_mega_width'][ $id ] ) );
			if ( in_array( $width, array( 'container', 'full', 'auto' ), true ) ) {
				update_post_meta( $id, '_pf_mega_width', $width );
			}
		}

		// Icon key (allowlisted)
		if ( isset( $_POST['pf_mega_icon'][ $id ] ) ) {
			$icon = sanitize_key( wp_unslash( $_POST['pf_mega_icon'][ $id ] ) );
			$map  = ${fn}_get_mega_menu_icon_map();
			if ( isset( $map[ $icon ] ) ) {
				update_post_meta( $id, '_pf_mega_icon', $icon );
			} else {
				delete_post_meta( $id, '_pf_mega_icon' );
			}
		}

		// Badge tag
		if ( isset( $_POST['pf_mega_badge'][ $id ] ) ) {
			$badge = substr( sanitize_text_field( wp_unslash( $_POST['pf_mega_badge'][ $id ] ) ), 0, 20 );
			if ( '' !== $badge ) {
				update_post_meta( $id, '_pf_mega_badge', $badge );
			} else {
				delete_post_meta( $id, '_pf_mega_badge' );
			}
		}

		// Hide column title
		if ( isset( $_POST['pf_mega_hide_title'][ $id ] ) && '1' === wp_unslash( $_POST['pf_mega_hide_title'][ $id ] ) ) {
			update_post_meta( $id, '_pf_mega_hide_title', '1' );
		} else {
			delete_post_meta( $id, '_pf_mega_hide_title' );
		}

		// Hide on mobile overlay
		if ( isset( $_POST['pf_mega_hide_mobile'][ $id ] ) && '1' === wp_unslash( $_POST['pf_mega_hide_mobile'][ $id ] ) ) {
			update_post_meta( $id, '_pf_mega_hide_mobile', '1' );
		} else {
			delete_post_meta( $id, '_pf_mega_hide_mobile' );
		}

		// Featured image URL
		if ( isset( $_POST['pf_mega_featured_img'][ $id ] ) ) {
			$img = esc_url_raw( trim( (string) wp_unslash( $_POST['pf_mega_featured_img'][ $id ] ) ) );
			if ( '' !== $img ) {
				update_post_meta( $id, '_pf_mega_featured_img', $img );
			} else {
				delete_post_meta( $id, '_pf_mega_featured_img' );
			}
		}

		// Widget area slot (allowlisted)
		if ( isset( $_POST['pf_mega_widget_area'][ $id ] ) ) {
			$slot    = sanitize_key( wp_unslash( $_POST['pf_mega_widget_area'][ $id ] ) );
			$allowed = array( 'mega-menu-1', 'mega-menu-2', 'mega-menu-3', 'mega-menu-4', 'sidebar-1' );
			if ( in_array( $slot, $allowed, true ) ) {
				update_post_meta( $id, '_pf_mega_widget_area', $slot );
			} else {
				delete_post_meta( $id, '_pf_mega_widget_area' );
			}
		}

		// Promo Card fields
		if ( isset( $_POST['pf_mega_promo_enabled'][ $id ] ) && '1' === wp_unslash( $_POST['pf_mega_promo_enabled'][ $id ] ) ) {
			update_post_meta( $id, '_pf_mega_promo_enabled', '1' );
		} else {
			delete_post_meta( $id, '_pf_mega_promo_enabled' );
		}

		$promo_text_fields = array(
			'pf_mega_promo_eyebrow' => array( '_pf_mega_promo_eyebrow', 32 ),
			'pf_mega_promo_title'   => array( '_pf_mega_promo_title', 80 ),
			'pf_mega_promo_desc'    => array( '_pf_mega_promo_desc', 160 ),
			'pf_mega_promo_cta'     => array( '_pf_mega_promo_cta', 40 ),
		);
		foreach ( $promo_text_fields as $post_key => $meta_spec ) {
			if ( isset( $_POST[ $post_key ][ $id ] ) ) {
				$clean = substr( sanitize_text_field( wp_unslash( $_POST[ $post_key ][ $id ] ) ), 0, $meta_spec[1] );
				if ( '' !== $clean ) {
					update_post_meta( $id, $meta_spec[0], $clean );
				} else {
					delete_post_meta( $id, $meta_spec[0] );
				}
			}
		}

		$promo_url_fields = array(
			'pf_mega_promo_url' => '_pf_mega_promo_url',
			'pf_mega_promo_img' => '_pf_mega_promo_img',
		);
		foreach ( $promo_url_fields as $post_key => $meta_key ) {
			if ( isset( $_POST[ $post_key ][ $id ] ) ) {
				$clean_url = esc_url_raw( trim( (string) wp_unslash( $_POST[ $post_key ][ $id ] ) ) );
				if ( '' !== $clean_url ) {
					update_post_meta( $id, $meta_key, $clean_url );
				} else {
					delete_post_meta( $id, $meta_key );
				}
			}
		}
	}
}
add_action( 'wp_update_nav_menu_item', '${fn}_save_mega_menu_custom_fields', 10, 2 );

if ( ! class_exists( '${fn}_Mega_Menu_Walker' ) ) {
	/**
	 * Custom Walker_Nav_Menu supporting Multi-Column Mega Menus, Icons, Badges,
	 * Descriptions, Featured Image Cards, Promo Cards, and live WordPress Widget Areas.
	 */
	class ${fn}_Mega_Menu_Walker extends Walker_Nav_Menu {
		/** @var bool */
		private $in_mega_menu = false;

		/** @var int */
		private $mega_columns = 3;

		/** @var string */
		private $mega_width = 'container';

		/** @var array<string, string>|null */
		private $mega_promo = null;

		public function start_lvl( &$output, $depth = 0, $args = null ) {
			$indent = str_repeat( "\\t", $depth );
			if ( 0 === (int) $depth && $this->in_mega_menu ) {
				$cols  = max( 2, min( 4, (int) $this->mega_columns ) );
				$width = in_array( $this->mega_width, array( 'container', 'full', 'auto' ), true ) ? $this->mega_width : 'container';
				$has_promo_cls = ! empty( $this->mega_promo ) ? ' pf-mega-panel__inner--with-promo' : '';
				$output .= "\\n{$indent}<div class=\\"pf-mega-panel pf-mega-panel--" . esc_attr( $width ) . "\\" data-mega-cols=\\"" . esc_attr( $cols ) . "\\">\\n";
				$output .= "{$indent}\\t<div class=\\"pf-mega-panel__inner{$has_promo_cls}\\">\\n";
				$output .= "{$indent}\\t\\t<ul class=\\"sub-menu pf-mega-grid pf-mega-grid--cols-" . esc_attr( $cols ) . "\\">\\n";
				return;
			}

			if ( $this->in_mega_menu && 1 === (int) $depth ) {
				$output .= "\\n{$indent}<ul class=\\"sub-menu pf-mega-col__list\\">\\n";
				return;
			}

			$output .= "\\n{$indent}<ul class=\\"sub-menu pf-nav-dropdown\\">\\n";
		}

		public function end_lvl( &$output, $depth = 0, $args = null ) {
			$indent = str_repeat( "\\t", $depth );
			if ( 0 === (int) $depth && $this->in_mega_menu ) {
				$output .= "{$indent}\\t\\t</ul>\\n";
				if ( ! empty( $this->mega_promo ) ) {
					$promo   = $this->mega_promo;
					$output .= "{$indent}\\t\\t<aside class=\\"pf-mega-promo\\">\\n";
					if ( ! empty( $promo['img'] ) ) {
						$output .= "{$indent}\\t\\t\\t<img class=\\"pf-mega-promo__img\\" src=\\"" . esc_url( $promo['img'] ) . "\\" alt=\\"" . esc_attr( $promo['title'] ) . "\\" loading=\\"lazy\\" />\\n";
					}
					if ( ! empty( $promo['eyebrow'] ) ) {
						$output .= "{$indent}\\t\\t\\t<span class=\\"pf-mega-promo__eyebrow\\">" . esc_html( $promo['eyebrow'] ) . "</span>\\n";
					}
					if ( ! empty( $promo['title'] ) ) {
						$output .= "{$indent}\\t\\t\\t<strong class=\\"pf-mega-promo__title\\">" . esc_html( $promo['title'] ) . "</strong>\\n";
					}
					if ( ! empty( $promo['desc'] ) ) {
						$output .= "{$indent}\\t\\t\\t<p class=\\"pf-mega-promo__desc\\">" . esc_html( $promo['desc'] ) . "</p>\\n";
					}
					if ( ! empty( $promo['cta'] ) && ! empty( $promo['url'] ) ) {
						$output .= "{$indent}\\t\\t\\t<a class=\\"pf-mega-promo__cta\\" href=\\"" . esc_url( $promo['url'] ) . "\\">" . esc_html( $promo['cta'] ) . "</a>\\n";
					}
					$output .= "{$indent}\\t\\t</aside>\\n";
				}
				$output .= "{$indent}\\t</div>\\n";
				$output .= "{$indent}</div>\\n";
				return;
			}

			$output .= "{$indent}</ul>\\n";
		}

		public function start_el( &$output, $data_object, $depth = 0, $args = null, $current_object_id = 0 ) {
			$item   = $data_object;
			$id     = absint( $item->ID );
			$indent = ( $depth ) ? str_repeat( "\\t", $depth ) : '';

			$classes = empty( $item->classes ) ? array() : (array) $item->classes;
			$has_children = in_array( 'menu-item-has-children', $classes, true );

			$icon_key     = sanitize_key( (string) get_post_meta( $id, '_pf_mega_icon', true ) );
			$icon_svg     = ${fn}_get_mega_menu_icon_svg( $icon_key );
			$badge        = (string) get_post_meta( $id, '_pf_mega_badge', true );
			$hide_title   = '1' === get_post_meta( $id, '_pf_mega_hide_title', true );
			$hide_mobile  = '1' === get_post_meta( $id, '_pf_mega_hide_mobile', true );
			$featured_img = (string) get_post_meta( $id, '_pf_mega_featured_img', true );
			$widget_area  = sanitize_key( (string) get_post_meta( $id, '_pf_mega_widget_area', true ) );

			if ( $hide_mobile ) {
				$classes[] = 'pf-hide-mobile';
			}

			if ( 0 === (int) $depth ) {
				$this->in_mega_menu = ( '1' === get_post_meta( $id, '_pf_mega_enabled', true ) ) && $has_children;
				$cols = absint( get_post_meta( $id, '_pf_mega_columns', true ) );
				$this->mega_columns = in_array( $cols, array( 2, 3, 4 ), true ) ? $cols : 3;
				$width = sanitize_key( (string) get_post_meta( $id, '_pf_mega_width', true ) );
				$this->mega_width = in_array( $width, array( 'container', 'full', 'auto' ), true ) ? $width : 'container';

				$promo_on = '1' === get_post_meta( $id, '_pf_mega_promo_enabled', true );
				if ( $this->in_mega_menu && $promo_on ) {
					$this->mega_promo = array(
						'eyebrow' => (string) get_post_meta( $id, '_pf_mega_promo_eyebrow', true ),
						'title'   => (string) get_post_meta( $id, '_pf_mega_promo_title', true ),
						'desc'    => (string) get_post_meta( $id, '_pf_mega_promo_desc', true ),
						'cta'     => (string) get_post_meta( $id, '_pf_mega_promo_cta', true ),
						'url'     => (string) get_post_meta( $id, '_pf_mega_promo_url', true ),
						'img'     => (string) get_post_meta( $id, '_pf_mega_promo_img', true ),
					);
				} else {
					$this->mega_promo = null;
				}

				if ( $this->in_mega_menu ) {
					$classes[] = 'pf-nav-item--has-mega';
				} elseif ( $has_children ) {
					$classes[] = 'pf-nav-item--has-dropdown';
				}
			} elseif ( $this->in_mega_menu && 1 === (int) $depth ) {
				$classes[] = 'pf-mega-col';
				if ( '' !== $widget_area ) {
					$classes[] = 'pf-mega-col--widget';
				}
			} else {
				$classes[] = 'pf-mega-item';
			}

			$class_names = implode( ' ', array_map( 'sanitize_html_class', array_filter( array_unique( $classes ) ) ) );
			$output     .= $indent . '<li id="menu-item-' . esc_attr( $id ) . '" class="' . esc_attr( $class_names ) . '">';

			$title = apply_filters( 'the_title', $item->title, $item->ID );
			$url   = ! empty( $item->url ) ? $item->url : '#';
			$desc  = ! empty( $item->description ) ? trim( (string) $item->description ) : '';

			$badge_html = '' !== $badge
				? ' <span class="pf-mega-badge">' . esc_html( $badge ) . '</span>'
				: '';
			$icon_html = '' !== $icon_svg
				? '<span class="pf-mega-icon" aria-hidden="true">' . $icon_svg . '</span>'
				: '';

			// Top-level item rendering
			if ( 0 === (int) $depth ) {
				$output .= '<div class="pf-nav-item__bar">';
				$output .= '<a class="pf-nav-item__link" href="' . esc_url( $url ) . '">' . $icon_html . '<span>' . esc_html( $title ) . '</span>' . $badge_html . '</a>';
				if ( $has_children ) {
					$output .= '<button type="button" class="pf-mega-toggle" aria-expanded="false" aria-label="' . esc_attr( sprintf( __( 'Toggle %s submenu', '${slug}' ), wp_strip_all_tags( $title ) ) ) . '"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>';
				}
				$output .= '</div>';
				return;
			}

			// Depth 1 Mega Menu Column
			if ( $this->in_mega_menu && 1 === (int) $depth ) {
				if ( ! $hide_title ) {
					if ( '#' !== $url && '' !== $url ) {
						$output .= '<a class="pf-mega-col__heading" href="' . esc_url( $url ) . '">' . $icon_html . '<span>' . esc_html( $title ) . '</span>' . $badge_html . '</a>';
					} else {
						$output .= '<span class="pf-mega-col__heading">' . $icon_html . '<span>' . esc_html( $title ) . '</span>' . $badge_html . '</span>';
					}
					if ( '' !== $desc && '' === $featured_img ) {
						$output .= '<p class="pf-mega-col__desc">' . esc_html( $desc ) . '</p>';
					}
				}

				if ( '' !== $featured_img ) {
					$output .= '<a class="pf-mega-feature-card" href="' . esc_url( $url ) . '">';
					$output .= '<img class="pf-mega-feature-card__img" src="' . esc_url( $featured_img ) . '" alt="' . esc_attr( wp_strip_all_tags( $title ) ) . '" loading="lazy" />';
					$output .= '<span class="pf-mega-feature-card__body"><strong class="pf-mega-feature-card__title">' . esc_html( $title ) . $badge_html . '</strong>';
					if ( '' !== $desc ) {
						$output .= '<span class="pf-mega-feature-card__desc">' . esc_html( $desc ) . '</span>';
					}
					$output .= '</span></a>';
				}

				if ( '' !== $widget_area && is_active_sidebar( $widget_area ) ) {
					ob_start();
					dynamic_sidebar( $widget_area );
					$sidebar_html = ob_get_clean();
					$output      .= '<div class="pf-mega-widget-slot">' . $sidebar_html . '</div>';
				}
				return;
			}

			// Depth 2+ inside Mega Menu or Standard Dropdown Item
			if ( '' !== $widget_area && is_active_sidebar( $widget_area ) ) {
				ob_start();
				dynamic_sidebar( $widget_area );
				$sidebar_html = ob_get_clean();
				$output      .= '<div class="pf-mega-widget-slot">' . $sidebar_html . '</div>';
				return;
			}

			if ( '' !== $featured_img ) {
				$output .= '<a class="pf-mega-feature-card" href="' . esc_url( $url ) . '">';
				$output .= '<img class="pf-mega-feature-card__img" src="' . esc_url( $featured_img ) . '" alt="' . esc_attr( wp_strip_all_tags( $title ) ) . '" loading="lazy" />';
				$output .= '<span class="pf-mega-feature-card__body"><strong class="pf-mega-feature-card__title">' . esc_html( $title ) . $badge_html . '</strong>';
				if ( '' !== $desc ) {
					$output .= '<span class="pf-mega-feature-card__desc">' . esc_html( $desc ) . '</span>';
				}
				$output .= '</span></a>';
				return;
			}

			$output .= '<a class="pf-mega-link" href="' . esc_url( $url ) . '">';
			$output .= $icon_html;
			$output .= '<span class="pf-mega-link__text"><span class="pf-mega-link__title">' . esc_html( $title ) . $badge_html . '</span>';
			if ( '' !== $desc ) {
				$output .= '<span class="pf-mega-link__desc">' . esc_html( $desc ) . '</span>';
			}
			$output .= '</span></a>';
		}

		public function end_el( &$output, $data_object, $depth = 0, $args = null ) {
			if ( 0 === (int) $depth ) {
				$this->in_mega_menu = false;
				$this->mega_promo   = null;
			}
			$output .= "</li>\\n";
		}
	}
}

if ( ! function_exists( '${fn}_filter_primary_nav_menu_args' ) ) {
	/**
	 * Automatically attach the Mega Menu walker and depth=3 to the Primary Navigation location.
	 *
	 * @param array<string, mixed> $args wp_nav_menu() arguments.
	 * @return array<string, mixed>
	 */
	function ${fn}_filter_primary_nav_menu_args( $args ) {
		if ( ! ${fn}_is_mega_menu_enabled() ) {
			return $args;
		}
		if ( isset( $args['theme_location'] ) && 'primary' === $args['theme_location'] && empty( $args['walker'] ) ) {
			$args['walker'] = new ${fn}_Mega_Menu_Walker();
			$args['depth']  = 3;
		}
		return $args;
	}
}
add_filter( 'wp_nav_menu_args', '${fn}_filter_primary_nav_menu_args', 15 );

if ( ! function_exists( '${fn}_mega_menu_body_classes' ) ) {
	/**
	 * Add Mega Menu state, trigger mode, and mobile visibility classes to body_class().
	 *
	 * @param string[] $classes Existing body classes.
	 * @return string[]
	 */
	function ${fn}_mega_menu_body_classes( $classes ) {
		if ( ${fn}_is_mega_menu_enabled() ) {
			$classes[] = 'pf-mega-enabled';
			$classes[] = 'pf-mega-trigger-' . sanitize_html_class( ${fn}_get_mega_menu_trigger_mode() );
		}
		if ( ! ${fn}_show_mega_widgets_on_mobile() ) {
			$classes[] = 'pf-mobile-hide-widgets';
		}
		if ( ! ${fn}_show_mega_promos_on_mobile() ) {
			$classes[] = 'pf-mobile-hide-promos';
		}
		return $classes;
	}
}
add_filter( 'body_class', '${fn}_mega_menu_body_classes' );

if ( ! function_exists( '${fn}_enqueue_mega_menu_responsive_css' ) ) {
	/**
	 * Output Customizer-driven responsive full-screen mobile overlay & accordion CSS.
	 */
	function ${fn}_enqueue_mega_menu_responsive_css() {
		$bp_px  = ${fn}_get_mega_menu_mobile_breakpoint();
		$max_px = max( 599, $bp_px - 1 );

		$css = sprintf(
			'
@media (min-width: %1$dpx) and (hover: hover) and (pointer: fine) {
	body.pf-mega-trigger-hover-click .pf-nav-item--has-mega:hover > .pf-nav-item__bar::after,
	body.pf-mega-trigger-hover-click .pf-nav-item--has-mega.is-mega-hover > .pf-nav-item__bar::after,
	body.pf-mega-trigger-hover-click .pf-nav-item--has-mega.is-mega-open > .pf-nav-item__bar::after,
	body.pf-mega-trigger-hover-click .pf-nav-item--has-dropdown:hover > .pf-nav-item__bar::after,
	body.pf-mega-trigger-hover-click .pf-nav-item--has-dropdown.is-mega-hover > .pf-nav-item__bar::after,
	body.pf-mega-trigger-hover-click .pf-nav-item--has-dropdown.is-mega-open > .pf-nav-item__bar::after {
		pointer-events: auto;
	}
	body.pf-mega-trigger-hover-click .pf-nav-item--has-mega:hover > .pf-mega-panel,
	body.pf-mega-trigger-hover-click .pf-nav-item--has-mega:focus-within > .pf-mega-panel,
	body.pf-mega-trigger-hover-click .pf-nav-item--has-mega.is-mega-hover > .pf-mega-panel {
		opacity: 1;
		visibility: visible;
		pointer-events: auto;
		transform: translate(-50%%, 0);
	}
	body.pf-mega-trigger-hover-click .pf-nav-item--has-mega:hover > .pf-mega-panel--full,
	body.pf-mega-trigger-hover-click .pf-nav-item--has-mega:focus-within > .pf-mega-panel--full,
	body.pf-mega-trigger-hover-click .pf-nav-item--has-mega.is-mega-hover > .pf-mega-panel--full {
		transform: translate(0, 0);
	}
	body.pf-mega-trigger-hover-click .pf-nav-item--has-dropdown:hover > .pf-nav-dropdown,
	body.pf-mega-trigger-hover-click .pf-nav-item--has-dropdown:focus-within > .pf-nav-dropdown,
	body.pf-mega-trigger-hover-click .pf-nav-item--has-dropdown.is-mega-hover > .pf-nav-dropdown {
		opacity: 1;
		visibility: visible;
		pointer-events: auto;
		transform: translateY(0);
	}
}
@media (max-width: %2$dpx) {
	.site-header__inner,
	.site-header__inner--split,
	.site-header__inner--zones3 {
		display: flex;
		flex-wrap: nowrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		height: auto;
		min-height: var(--wp-header-height-mobile, 64px);
		padding-block: 0.3rem;
	}
	.site-header.is-scrolled[data-scroll-behavior="shrink"] .site-header__inner {
		height: auto;
		min-height: var(--wp-header-shrink-height-mobile, 56px);
	}
	.site-header__search-inline,
	.site-header__social,
	.site-header__contact {
		display: none;
	}
	.menu-toggle,
	.pf-mobile-menu-toggle {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		min-width: 44px;
		min-height: 44px;
		padding: 0.45rem 0.8rem;
		border: 1px solid var(--wp-border, #e2e8f0);
		border-radius: var(--wp-radius-sm, 8px);
		background: var(--wp-surface, #ffffff);
		color: var(--wp-ink, #0f172a);
		font-size: 0.875rem;
		font-weight: 600;
		cursor: pointer;
	}
	body.pf-mobile-menu-open .site-header {
		transform: none !important;
		will-change: auto !important;
		backdrop-filter: none !important;
		-webkit-backdrop-filter: none !important;
		z-index: 9999 !important;
	}
	.primary-navigation {
		position: fixed;
		inset: 0;
		z-index: 9999;
		width: 100%%;
		height: 100dvh;
		background: color-mix(in srgb, var(--wp-surface, #ffffff) 98%%, transparent);
		backdrop-filter: blur(14px);
		-webkit-backdrop-filter: blur(14px);
		color: var(--wp-ink, #0f172a);
		display: flex;
		flex-direction: column;
		overflow: hidden;
		opacity: 0;
		visibility: hidden;
		pointer-events: none;
		transform: translateY(-10px);
		transition: opacity 180ms cubic-bezier(0.16, 1, 0.3, 1), transform 180ms cubic-bezier(0.16, 1, 0.3, 1), visibility 180ms ease;
	}
	.primary-navigation.is-open {
		opacity: 1;
		visibility: visible;
		pointer-events: auto;
		transform: translateY(0);
	}
	.pf-mobile-overlay-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		min-height: 60px;
		padding: 0.85rem 1.75rem;
		border-bottom: 1px solid var(--wp-border, #e2e8f0);
		background: var(--wp-surface, #ffffff);
		flex-shrink: 0;
	}
	.pf-mobile-overlay-brand {
		font-family: var(--wp-font-display, inherit);
		font-size: 1.0625rem;
		font-weight: 700;
		color: var(--wp-ink, #0f172a);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.pf-mobile-menu-close {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 44px;
		min-height: 44px;
		border: 1px solid var(--wp-border, #e2e8f0);
		border-radius: var(--wp-radius-sm, 8px);
		background: var(--wp-bg, #f8fafc);
		color: var(--wp-ink, #0f172a);
		cursor: pointer;
		flex-shrink: 0;
	}
	.pf-mobile-overlay-body {
		flex: 1 1 auto;
		width: 100%%;
		overflow-y: auto;
		-webkit-overflow-scrolling: touch;
		padding: 0.5rem 1.75rem 2rem;
	}
	.primary-navigation > .pf-mobile-overlay-body > ul,
	.primary-navigation > ul {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 0;
		width: 100%%;
	}
	.primary-navigation li.menu-item,
	.primary-navigation > .pf-mobile-overlay-body > ul > li {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		width: 100%%;
		border-bottom: 1px solid var(--wp-border, #e2e8f0);
	}
	.primary-navigation > .pf-mobile-overlay-body > ul > li:last-child {
		border-bottom: 0;
	}
	.pf-nav-item__bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		width: 100%%;
		min-height: 52px;
		gap: 0.5rem;
	}
	.pf-nav-item__bar::after,
	.pf-mega-panel::before,
	.pf-nav-dropdown::before {
		display: none;
	}
	.primary-navigation > .pf-mobile-overlay-body > ul > li > a,
	.pf-nav-item__link {
		display: flex;
		align-items: center;
		flex: 1;
		min-height: 52px;
		padding: 0.55rem 0;
		font-size: 1.0625rem;
		font-weight: 600;
		color: var(--wp-ink, #0f172a);
	}
	.pf-nav-item--has-mega.is-mega-open > .pf-nav-item__bar > .pf-nav-item__link,
	.pf-nav-item--has-dropdown.is-mega-open > .pf-nav-item__bar > .pf-nav-item__link {
		color: var(--wp-primary, #1d4ed8);
	}
	.pf-mega-toggle {
		min-width: 44px;
		min-height: 44px;
		width: 44px;
		height: 44px;
		border-radius: var(--wp-radius-sm, 8px);
		background: color-mix(in srgb, var(--wp-ink, #0f172a) 5%%, transparent);
		opacity: 1;
	}
	.pf-nav-item--has-mega.is-mega-open > .pf-nav-item__bar > .pf-mega-toggle,
	.pf-nav-item--has-dropdown.is-mega-open > .pf-nav-item__bar > .pf-mega-toggle {
		background: color-mix(in srgb, var(--wp-primary, #1d4ed8) 12%%, transparent);
		color: var(--wp-primary, #1d4ed8);
	}
	.pf-mega-panel,
	.pf-nav-dropdown {
		position: static;
		left: auto;
		top: auto;
		transform: none !important;
		width: 100%%;
		max-width: 100%%;
		min-width: 0;
		margin: 0 0 1rem;
		padding: 0.85rem;
		border-radius: var(--wp-radius-sm, 8px);
		background: var(--wp-bg, #f8fafc);
		box-shadow: none;
		display: none;
		opacity: 1;
		visibility: inherit;
		pointer-events: auto;
	}
	.pf-nav-item--has-mega.is-mega-open > .pf-mega-panel,
	.pf-nav-item--has-dropdown.is-mega-open > .pf-nav-dropdown {
		display: block;
	}
	.pf-mega-panel__inner--with-promo {
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
	}
	.pf-mega-grid--cols-2,
	.pf-mega-grid--cols-3,
	.pf-mega-grid--cols-4 {
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1rem;
		align-items: start;
	}
	.pf-mega-grid > li {
		min-width: 0;
	}
	.pf-mega-grid > li:last-child:nth-child(odd) {
		grid-column: 1 / -1;
	}
	.pf-mega-col,
	.pf-mega-item {
		border-bottom: 0 !important;
	}
	.pf-mega-link {
		min-height: 44px;
		align-items: center;
	}
	.pf-mega-promo {
		padding: 0.85rem;
	}
	.pf-mega-promo__img,
	.pf-mega-feature-card__img {
		height: 112px;
	}
	.pf-mega-widget-slot {
		padding: 0.75rem;
	}
	.primary-navigation .sub-menu {
		list-style: none;
		margin: 0 0 0.75rem;
		padding: 0.25rem 0 0.25rem 1rem;
		border-left: 2px solid var(--wp-border, #e2e8f0);
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}
	.primary-navigation .sub-menu a {
		display: flex;
		align-items: center;
		min-height: 44px;
		padding: 0.35rem 0;
		font-size: 0.9375rem;
		font-weight: 500;
		color: var(--wp-ink, #0f172a);
	}
	.pf-mobile-overlay-footer {
		display: flex;
		flex-wrap: wrap;
		gap: 0.65rem;
		padding: 0.9rem 1.75rem;
		border-top: 1px solid var(--wp-border, #e2e8f0);
		background: var(--wp-surface, #ffffff);
		flex-shrink: 0;
	}
	.pf-mobile-overlay-action {
		flex: 1 1 130px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 44px;
		padding: 0.55rem 0.9rem;
		border: 1px solid var(--wp-border, #e2e8f0);
		border-radius: var(--wp-radius-sm, 8px);
		background: var(--wp-bg, #f8fafc);
		color: var(--wp-ink, #0f172a);
		font-family: var(--wp-font-body, inherit);
		font-size: 0.875rem;
		font-weight: 600;
		text-decoration: none;
		cursor: pointer;
	}
	.pf-mobile-overlay-action:hover,
	.pf-mobile-overlay-action:focus-visible {
		border-color: var(--wp-primary, #1d4ed8);
		color: var(--wp-primary, #1d4ed8);
	}
	.pf-hide-mobile {
		display: none !important;
	}
	body.pf-mobile-hide-widgets .pf-mega-widget-slot,
	body.pf-mobile-hide-widgets .pf-mega-col--widget {
		display: none !important;
	}
	body.pf-mobile-hide-promos .pf-mega-promo {
		display: none !important;
	}
}
@media (max-width: %3$dpx) {
	.pf-mobile-overlay-header {
		padding: 0.75rem 1.25rem;
	}
	.pf-mobile-overlay-body {
		padding: 0.5rem 1.25rem 1.75rem;
	}
	.pf-mobile-overlay-footer {
		padding: 0.85rem 1.25rem;
	}
	.pf-mega-grid--cols-2,
	.pf-mega-grid--cols-3,
	.pf-mega-grid--cols-4 {
		grid-template-columns: minmax(0, 1fr);
		gap: 0.85rem;
	}
}
@media (max-width: 520px) {
	.pf-mobile-menu-toggle__label {
		display: none;
	}
}
@media (hover: none), (pointer: coarse) {
	.pf-mega-toggle {
		min-width: 44px;
		min-height: 44px;
		width: 44px;
		height: 44px;
	}
}
@media (prefers-reduced-motion: reduce) {
	.primary-navigation,
	.pf-mega-panel,
	.pf-nav-dropdown,
	.pf-mega-toggle {
		transition: none !important;
	}
}
',
			$bp_px,
			$max_px,
			min( 639, max( 320, $max_px ) )
		);

		wp_add_inline_style( '${slug}-style', $css );
	}
}
add_action( 'wp_enqueue_scripts', '${fn}_enqueue_mega_menu_responsive_css', 20 );
`;
}

/**
 * Generates responsive, token-driven CSS for the native WordPress Mega Menu.
 */
export function generateWpMegaMenuCss(): string {
  return `
/* === Native WordPress Multi-Column Mega Menu === */
/* Note: .site-header preserves its configured position (sticky or relative) from core header CSS. */

.primary-navigation > ul {
  position: static;
}

.primary-navigation li.pf-nav-item--has-mega {
  position: static;
}

.primary-navigation li.pf-nav-item--has-dropdown {
  position: relative;
}

.pf-nav-item__bar {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
}

.pf-nav-item__bar::after {
  content: '';
  position: absolute;
  left: -14px;
  right: -14px;
  top: 100%;
  height: 44px;
  background: transparent;
  pointer-events: none;
}

.pf-nav-item__link {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.pf-mega-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  opacity: 0.72;
  transition: transform 0.18s ease, opacity 0.18s ease;
}

.pf-mega-toggle:hover,
.pf-mega-toggle:focus-visible {
  opacity: 1;
}

.pf-nav-item--has-mega.is-mega-open .pf-mega-toggle,
.pf-nav-item--has-mega.is-mega-hover .pf-mega-toggle,
.pf-nav-item--has-dropdown.is-mega-open .pf-mega-toggle,
.pf-nav-item--has-dropdown.is-mega-hover .pf-mega-toggle {
  transform: rotate(180deg);
  opacity: 1;
}

.pf-mega-panel {
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translate(-50%, 8px);
  width: min(var(--wp-container, 1200px), calc(100vw - 2rem));
  background: var(--wp-surface, #ffffff);
  color: var(--wp-ink, #0f172a);
  border: 1px solid var(--wp-border, #e2e8f0);
  border-radius: calc(var(--wp-radius, 12px) + 2px);
  box-shadow: 0 24px 56px -14px rgba(15, 23, 42, 0.2);
  padding: 1.5rem;
  z-index: 60;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity 0.18s ease, transform 0.18s ease, visibility 0.18s ease;
}

.pf-mega-panel::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: -28px;
  height: 32px;
  background: transparent;
}

.pf-mega-panel--full {
  width: 100%;
  left: 0;
  transform: translate(0, 8px);
  border-radius: 0;
  border-left: none;
  border-right: none;
}

.pf-mega-panel--auto {
  width: min(760px, calc(100vw - 2rem));
}

/* Desktop-only overlay chrome hidden above mobile breakpoint */
.pf-mobile-overlay-header,
.pf-mobile-overlay-footer {
  display: none;
}

.pf-mobile-overlay-body {
  display: contents;
}

.pf-nav-item--has-mega.is-mega-open > .pf-mega-panel,
.pf-nav-item--has-mega.is-mega-hover > .pf-mega-panel {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transform: translate(-50%, 0);
}

.pf-nav-item--has-mega.is-mega-open > .pf-mega-panel--full,
.pf-nav-item--has-mega.is-mega-hover > .pf-mega-panel--full {
  transform: translate(0, 0);
}

.pf-mega-panel__inner {
  max-width: var(--wp-container, 1200px);
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.5rem;
  align-items: start;
}

.pf-mega-panel__inner--with-promo {
  grid-template-columns: minmax(0, 1fr) 260px;
}

.pf-mega-grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 1.25rem;
  align-items: start;
}

.pf-mega-grid--cols-2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.pf-mega-grid--cols-3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.pf-mega-grid--cols-4 {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.pf-mega-col {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  min-width: 0;
}

.pf-mega-col__heading {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--wp-muted, #64748b);
  text-decoration: none;
  padding: 0 0.4rem 0.45rem;
  border-bottom: 1px solid var(--wp-border, #e2e8f0);
}

.pf-mega-col__desc {
  margin: 0;
  padding: 0 0.4rem;
  font-size: 0.8125rem;
  color: var(--wp-muted, #64748b);
}

.pf-mega-col__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.pf-mega-link {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  padding: 0.55rem 0.65rem;
  border-radius: calc(var(--wp-radius, 12px) * 0.7);
  color: var(--wp-ink, #0f172a);
  text-decoration: none;
  transition: background-color 0.16s ease, color 0.16s ease;
}

.pf-mega-link:hover,
.pf-mega-link:focus-visible {
  background: color-mix(in srgb, var(--wp-primary, #1d4ed8) 8%, transparent);
  color: var(--wp-primary, #1d4ed8);
}

.pf-mega-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  border-radius: 7px;
  background: color-mix(in srgb, var(--wp-primary, #1d4ed8) 10%, transparent);
  color: var(--wp-primary, #1d4ed8);
}

.pf-nav-item__link .pf-mega-icon,
.pf-mega-col__heading .pf-mega-icon {
  width: 20px;
  height: 20px;
  background: transparent;
}

.pf-mega-link__text {
  display: flex;
  flex-direction: column;
  gap: 0.12rem;
  min-width: 0;
}

.pf-mega-link__title {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.35rem;
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.3;
}

.pf-mega-link__desc {
  font-size: 0.78rem;
  line-height: 1.4;
  color: var(--wp-muted, #64748b);
}

.pf-mega-badge {
  display: inline-block;
  padding: 0.1rem 0.42rem;
  border-radius: 4px;
  background: color-mix(in srgb, var(--wp-accent, #0ea5e9) 16%, transparent);
  color: var(--wp-primary, #1d4ed8);
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  line-height: 1.35;
}

.pf-mega-feature-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--wp-border, #e2e8f0);
  border-radius: calc(var(--wp-radius, 12px) * 0.85);
  background: var(--wp-bg, #f8fafc);
  text-decoration: none;
  color: inherit;
  transition: border-color 0.16s ease, transform 0.16s ease;
}

.pf-mega-feature-card:hover {
  border-color: var(--wp-primary, #1d4ed8);
  transform: translateY(-2px);
}

.pf-mega-feature-card__img {
  width: 100%;
  height: 112px;
  object-fit: cover;
  display: block;
}

.pf-mega-feature-card__body {
  padding: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.pf-mega-feature-card__title {
  font-size: 0.875rem;
  font-weight: 700;
}

.pf-mega-feature-card__desc {
  font-size: 0.78rem;
  color: var(--wp-muted, #64748b);
  line-height: 1.4;
}

.pf-mega-promo {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 1rem;
  border-radius: calc(var(--wp-radius, 12px) * 0.9);
  background: linear-gradient(
    145deg,
    color-mix(in srgb, var(--wp-primary, #1d4ed8) 12%, var(--wp-surface, #ffffff)),
    var(--wp-bg, #f8fafc)
  );
  border: 1px solid var(--wp-border, #e2e8f0);
}

.pf-mega-promo__img {
  width: 100%;
  height: 112px;
  object-fit: cover;
  border-radius: calc(var(--wp-radius, 12px) * 0.6);
  display: block;
}

.pf-mega-promo__eyebrow {
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--wp-primary, #1d4ed8);
}

.pf-mega-promo__title {
  font-size: 0.95rem;
  line-height: 1.3;
  color: var(--wp-ink, #0f172a);
}

.pf-mega-promo__desc {
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.45;
  color: var(--wp-muted, #64748b);
}

.pf-mega-promo__cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-top: 0.25rem;
  padding: 0.5rem 0.9rem;
  border-radius: calc(var(--wp-radius, 12px) * 0.7);
  background: var(--wp-primary, #1d4ed8);
  color: #ffffff;
  font-size: 0.8125rem;
  font-weight: 600;
  text-decoration: none;
}

.pf-mega-widget-slot {
  padding: 0.85rem;
  border-radius: calc(var(--wp-radius, 12px) * 0.8);
  background: var(--wp-bg, #f8fafc);
  border: 1px solid var(--wp-border, #e2e8f0);
  font-size: 0.8125rem;
}

.pf-mega-widget__title {
  margin: 0 0 0.45rem;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--wp-ink, #0f172a);
}

/* Standard Compact Dropdown (Non-Mega Parent) */
.pf-nav-dropdown {
  position: absolute;
  top: 100%;
  left: 0;
  min-width: 240px;
  list-style: none;
  margin: 0;
  padding: 0.5rem;
  background: var(--wp-surface, #ffffff);
  border: 1px solid var(--wp-border, #e2e8f0);
  border-radius: calc(var(--wp-radius, 12px) * 0.85);
  box-shadow: 0 18px 40px -12px rgba(15, 23, 42, 0.18);
  z-index: 60;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translateY(6px);
  transition: opacity 0.16s ease, transform 0.16s ease, visibility 0.16s ease;
}

.pf-nav-dropdown::before {
  content: '';
  position: absolute;
  left: -12px;
  right: -12px;
  top: -24px;
  height: 28px;
  background: transparent;
}

.pf-nav-item--has-dropdown.is-mega-open > .pf-nav-dropdown,
.pf-nav-item--has-dropdown.is-mega-hover > .pf-nav-dropdown {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transform: translateY(0);
}
`;
}

/**
 * Lightweight zero-jQuery vanilla JS controller for Mega Menu click/keyboard/mobile interaction.
 */
export function generateWpMegaMenuJs(): string {
  return `
  // Accessible Multi-Column Mega Menu & Submenu Controller
  var megaParents = document.querySelectorAll('.pf-nav-item--has-mega, .pf-nav-item--has-dropdown');
  if (megaParents.length > 0) {
    var MEGA_HOVER_CLOSE_DELAY_MS = 260;
    var megaHoverTimers = new Map();
    var megaHoverPointerQuery = window.matchMedia
      ? window.matchMedia('(hover: hover) and (pointer: fine)')
      : null;

    var getMegaMobileBreakpoint = function () {
      var navEl = document.querySelector('.primary-navigation[data-mobile-breakpoint]');
      if (!navEl) {
        return 1024;
      }
      var parsed = parseInt(navEl.getAttribute('data-mobile-breakpoint') || '1024', 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 1024;
    };

    var clearMegaTimer = function (item) {
      var existing = megaHoverTimers.get(item);
      if (existing) {
        window.clearTimeout(existing);
        megaHoverTimers.delete(item);
      }
    };

    var clearAllMegaTimers = function () {
      megaHoverTimers.forEach(function (timerId) {
        window.clearTimeout(timerId);
      });
      megaHoverTimers.clear();
    };

    var canUseMegaHover = function () {
      if (!document.body.classList.contains('pf-mega-trigger-hover-click')) {
        return false;
      }
      if (document.body.classList.contains('pf-mobile-menu-open')) {
        return false;
      }
      if (window.innerWidth < getMegaMobileBreakpoint()) {
        return false;
      }
      if (megaHoverPointerQuery && !megaHoverPointerQuery.matches) {
        return false;
      }
      return true;
    };

    var closeAllMega = function (exceptEl) {
      clearAllMegaTimers();
      megaParents.forEach(function (item) {
        if (exceptEl && item === exceptEl) {
          return;
        }
        item.classList.remove('is-mega-open');
        item.classList.remove('is-mega-hover');
        var btn = item.querySelector(':scope > .pf-nav-item__bar > .pf-mega-toggle');
        if (btn) {
          btn.setAttribute('aria-expanded', 'false');
        }
      });
    };

    megaParents.forEach(function (item) {
      var toggleBtn = item.querySelector(':scope > .pf-nav-item__bar > .pf-mega-toggle');
      item.addEventListener('mouseenter', function () {
        if (!canUseMegaHover()) {
          return;
        }
        clearMegaTimer(item);
        closeAllMega(item);
        item.classList.add('is-mega-hover');
        if (toggleBtn) {
          toggleBtn.setAttribute('aria-expanded', 'true');
        }
      });
      item.addEventListener('mouseleave', function () {
        clearMegaTimer(item);
        if (!canUseMegaHover()) {
          return;
        }
        var timerId = window.setTimeout(function () {
          megaHoverTimers.delete(item);
          item.classList.remove('is-mega-hover');
          if (toggleBtn && !item.classList.contains('is-mega-open')) {
            toggleBtn.setAttribute('aria-expanded', 'false');
          }
        }, MEGA_HOVER_CLOSE_DELAY_MS);
        megaHoverTimers.set(item, timerId);
      });

      if (!toggleBtn) {
        return;
      }
      var toggleAccordion = function (event) {
        event.preventDefault();
        event.stopPropagation();
        clearMegaTimer(item);
        var isOpen = item.classList.contains('is-mega-open');
        closeAllMega(item);
        item.classList.toggle('is-mega-open', !isOpen);
        if (isOpen) {
          item.classList.remove('is-mega-hover');
        }
        toggleBtn.setAttribute('aria-expanded', String(!isOpen));
      };
      toggleBtn.addEventListener('click', toggleAccordion);

      var parentLink = item.querySelector(':scope > .pf-nav-item__bar > .pf-nav-item__link');
      if (parentLink) {
        var rawHref = (parentLink.getAttribute('href') || '').trim();
        if (rawHref === '' || rawHref === '#') {
          parentLink.addEventListener('click', toggleAccordion);
        }
      }
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth < getMegaMobileBreakpoint()) {
        clearAllMegaTimers();
        megaParents.forEach(function (item) {
          item.classList.remove('is-mega-hover');
        });
      }
    });

    document.addEventListener('click', function (event) {
      if (!event.target || !event.target.closest || !event.target.closest('.primary-navigation')) {
        closeAllMega(null);
      }
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        closeAllMega(null);
      }
    });
  }
`;
}

function serializeMegaItemMetaPhp(item: MegaMenuItem): string {
  const entries: string[] = [];
  if (item.isMegaMenu) {
    entries.push(`'_pf_mega_enabled' => '1'`);
    entries.push(`'_pf_mega_columns' => ${item.columns ?? 3}`);
    entries.push(`'_pf_mega_width' => '${escapePhpSingleQuoted(item.panelWidth ?? 'container')}'`);
  }
  if (item.icon && item.icon !== 'none') {
    entries.push(`'_pf_mega_icon' => '${escapePhpSingleQuoted(item.icon)}'`);
  }
  if (item.badge) {
    entries.push(`'_pf_mega_badge' => '${escapePhpSingleQuoted(item.badge)}'`);
  }
  if (item.hideColumnTitle) {
    entries.push(`'_pf_mega_hide_title' => '1'`);
  }
  if (item.hideOnMobile) {
    entries.push(`'_pf_mega_hide_mobile' => '1'`);
  }
  if (item.featuredImage?.enabled && item.featuredImage.imageUrl) {
    entries.push(`'_pf_mega_featured_img' => '${escapePhpSingleQuoted(item.featuredImage.imageUrl)}'`);
  }
  if (item.widgetType && item.widgetType !== 'none') {
    const slot =
      item.widgetAreaSlot ||
      (item.widgetType === 'search'
        ? 'mega-menu-1'
        : item.widgetType === 'recent-posts'
          ? 'mega-menu-3'
          : item.widgetType === 'newsletter' || item.widgetType === 'contact-info'
            ? 'mega-menu-4'
            : 'mega-menu-2');
    entries.push(`'_pf_mega_widget_area' => '${escapePhpSingleQuoted(slot)}'`);
  }
  if (item.promoCard?.enabled) {
    entries.push(`'_pf_mega_promo_enabled' => '1'`);
    if (item.promoCard.eyebrow) {
      entries.push(`'_pf_mega_promo_eyebrow' => '${escapePhpSingleQuoted(item.promoCard.eyebrow)}'`);
    }
    if (item.promoCard.title) {
      entries.push(`'_pf_mega_promo_title' => '${escapePhpSingleQuoted(item.promoCard.title)}'`);
    }
    if (item.promoCard.description) {
      entries.push(`'_pf_mega_promo_desc' => '${escapePhpSingleQuoted(item.promoCard.description)}'`);
    }
    if (item.promoCard.ctaLabel) {
      entries.push(`'_pf_mega_promo_cta' => '${escapePhpSingleQuoted(item.promoCard.ctaLabel)}'`);
    }
    if (item.promoCard.ctaUrl) {
      entries.push(`'_pf_mega_promo_url' => '${escapePhpSingleQuoted(item.promoCard.ctaUrl)}'`);
    }
    if (item.promoCard.imageUrl) {
      entries.push(`'_pf_mega_promo_img' => '${escapePhpSingleQuoted(item.promoCard.imageUrl)}'`);
    }
  }
  return entries.length > 0 ? `array( ${entries.join(', ')} )` : 'array()';
}

function resolvePhpItemUrlExpr(item: MegaMenuItem, fn: string): string {
  const key = (item.pageKey || '').toLowerCase();
  if (key === 'home' || key === 'blog' || key === 'contact' || key === 'contact-us' || key === 'shop' || key === 'courses') {
    return `${fn}_get_page_url( '${escapePhpSingleQuoted(key)}' )`;
  }
  const url = item.url || '#';
  if (url.startsWith('#')) {
    return `home_url( '/${escapePhpSingleQuoted(url)}' )`;
  }
  if (url.startsWith('/')) {
    return `home_url( '${escapePhpSingleQuoted(url)}' )`;
  }
  return `'${escapePhpSingleQuoted(url)}'`;
}

function serializeTreeForStarterPhp(mega: MegaMenuConfig, fn: string): string {
  const tree = buildMegaMenuTree(mega.items);

  const renderNode = (
    node: { item: MegaMenuItem; children: Array<{ item: MegaMenuItem; children: unknown[] }> },
    indent: string,
  ): string => {
    const { item, children } = node;
    const pageKey = item.pageKey ? `'${escapePhpSingleQuoted(item.pageKey)}'` : `''`;
    const childrenPhp =
      children.length > 0
        ? `array(\n${children
            .map((child) =>
              renderNode(
                child as { item: MegaMenuItem; children: Array<{ item: MegaMenuItem; children: unknown[] }> },
                `${indent}\t\t`,
              ),
            )
            .join(',\n')}\n${indent}\t)`
        : 'array()';

    return `${indent}array(
${indent}\t'title'       => '${escapePhpSingleQuoted(item.label)}',
${indent}\t'page_key'    => ${pageKey},
${indent}\t'url'         => ${resolvePhpItemUrlExpr(item, fn)},
${indent}\t'description' => '${escapePhpSingleQuoted(item.description || '')}',
${indent}\t'meta'        => ${serializeMegaItemMetaPhp(item)},
${indent}\t'children'    => ${childrenPhp},
${indent})`;
  };

  return tree
    .map((root) =>
      renderNode(
        root as { item: MegaMenuItem; children: Array<{ item: MegaMenuItem; children: unknown[] }> },
        '\t\t\t',
      ),
    )
    .join(',\n');
}

/**
 * Generates starter-setup PHP helpers that automatically populate the Primary Navigation
 * menu from current WordPress pages + nested Mega Menu structure + _pf_mega_* meta, AND
 * non-destructively seed mega-menu-1..4 starter widget areas.
 */
export function generateWpStarterMegaMenuSeedPhp(
  bp: WordPressThemeBlueprint,
  fn: string,
  slug: string,
): string {
  const mega = resolveEffectiveMegaMenu(bp);
  const safeThemeName = escapePhpSingleQuoted(bp.themeName);
  const safeHeroSummary = escapePhpSingleQuoted(bp.hero.subheadline);
  const safeContactSub = escapePhpSingleQuoted(
    bp.formaForgeSection.subheading || 'Have a project or question? Send us a quick message.',
  );
  const safeSlug = sanitizeSlug(slug);
  const treePhp = serializeTreeForStarterPhp(mega, fn);

  return `
if ( ! function_exists( '${fn}_insert_mega_menu_nodes' ) ) {
	/**
	 * Recursively create WordPress nav menu items and apply _pf_mega_* post meta.
	 *
	 * @param int                  $menu_id     Target menu term ID.
	 * @param array<int, mixed>    $nodes       Nested menu node blueprint.
	 * @param array<string, int>   $page_map    Map of page_key => WP Page ID.
	 * @param int                  $parent_id   Parent menu item ID (0 for top level).
	 * @param int                  $position    Running menu order counter (passed by reference).
	 */
	function ${fn}_insert_mega_menu_nodes( $menu_id, $nodes, $page_map, $parent_id, &$position ) {
		if ( ! is_array( $nodes ) || empty( $nodes ) ) {
			return;
		}
		foreach ( $nodes as $node ) {
			$page_key = isset( $node['page_key'] ) ? sanitize_key( (string) $node['page_key'] ) : '';
			$page_id  = ( '' !== $page_key && ! empty( $page_map[ $page_key ] ) ) ? absint( $page_map[ $page_key ] ) : 0;

			$args = array(
				'menu-item-title'       => wp_strip_all_tags( (string) ( $node['title'] ?? '' ) ),
				'menu-item-description' => wp_strip_all_tags( (string) ( $node['description'] ?? '' ) ),
				'menu-item-parent-id'   => absint( $parent_id ),
				'menu-item-status'      => 'publish',
				'menu-item-position'    => $position++,
			);

			if ( $page_id > 0 && 'publish' === get_post_status( $page_id ) ) {
				$args['menu-item-object-id'] = $page_id;
				$args['menu-item-object']    = 'page';
				$args['menu-item-type']      = 'post_type';
			} else {
				$args['menu-item-url']  = esc_url_raw( (string) ( $node['url'] ?? '#' ) );
				$args['menu-item-type'] = 'custom';
			}

			$item_id = wp_update_nav_menu_item( $menu_id, 0, $args );
			if ( is_wp_error( $item_id ) || ! $item_id ) {
				continue;
			}

			if ( ! empty( $node['meta'] ) && is_array( $node['meta'] ) ) {
				foreach ( $node['meta'] as $meta_key => $meta_val ) {
					update_post_meta( absint( $item_id ), sanitize_key( (string) $meta_key ), $meta_val );
				}
			}

			if ( ! empty( $node['children'] ) && is_array( $node['children'] ) ) {
				${fn}_insert_mega_menu_nodes( $menu_id, $node['children'], $page_map, absint( $item_id ), $position );
			}
		}
	}
}

if ( ! function_exists( '${fn}_seed_primary_mega_menu' ) ) {
	/**
	 * Automatically build the Primary Navigation Mega Menu from the site's current
	 * published pages plus rich nested columns, descriptions, icons, promo cards,
	 * and widget slots when the Primary Menu is empty.
	 *
	 * @param int                $menu_id  Target menu term ID.
	 * @param array<string, int> $page_map Map of starter page keys to WP Page IDs.
	 */
	function ${fn}_seed_primary_mega_menu( $menu_id, $page_map ) {
		$nodes = array(
${treePhp}
		);

		$position = 1;
		${fn}_insert_mega_menu_nodes( $menu_id, $nodes, $page_map, 0, $position );

		// Also include any additional published top-level pages already on the site (up to 6 top-level links total).
		$used_page_ids = array_values( array_filter( array_map( 'absint', $page_map ) ) );
		$top_count     = count( $nodes );
		if ( $top_count < 6 ) {
			$extra_pages = get_pages(
				array(
					'parent'      => 0,
					'post_status' => 'publish',
					'sort_column' => 'menu_order,post_title',
					'number'      => 10,
				)
			);
			foreach ( $extra_pages as $extra_page ) {
				if ( $top_count >= 6 ) {
					break;
				}
				if ( in_array( absint( $extra_page->ID ), $used_page_ids, true ) ) {
					continue;
				}
				if ( 'privacy-policy' === $extra_page->post_name || 'sample-page' === $extra_page->post_name ) {
					continue;
				}
				wp_update_nav_menu_item(
					$menu_id,
					0,
					array(
						'menu-item-title'     => wp_strip_all_tags( $extra_page->post_title ),
						'menu-item-object-id' => absint( $extra_page->ID ),
						'menu-item-object'    => 'page',
						'menu-item-type'      => 'post_type',
						'menu-item-status'    => 'publish',
						'menu-item-position'  => $position++,
					)
				);
				$top_count++;
			}
		}
	}
}

if ( ! function_exists( '${fn}_seed_mega_menu_widget_areas' ) ) {
	/**
	 * Non-destructively populate empty Mega Menu Widget Areas (mega-menu-1..4) so
	 * embedded widgets render cleanly inside the Mega Menu out of the box.
	 */
	function ${fn}_seed_mega_menu_widget_areas() {
		$mega_blocks = array(
			'mega-menu-1' => '<!-- wp:search {"label":"' . esc_attr__( 'Search', '${safeSlug}' ) . '","showLabel":false,"placeholder":"' . esc_attr__( 'Search articles & pages...', '${safeSlug}' ) . '","buttonText":"' . esc_attr__( 'Go', '${safeSlug}' ) . '"} /-->',
			'mega-menu-2' => '<!-- wp:heading {"level":4} --><h4>${safeThemeName}</h4><!-- /wp:heading --><!-- wp:paragraph --><p>${safeHeroSummary}</p><!-- /wp:paragraph --><!-- wp:buttons --><div class="wp-block-buttons"><div class="wp-block-button"><a class="wp-block-button__link wp-element-button" href="' . esc_url( ${fn}_get_page_url( 'contact-us' ) ) . '">' . esc_html__( 'Get Started', '${safeSlug}' ) . '</a></div></div><!-- /wp:buttons -->',
			'mega-menu-3' => '<!-- wp:heading {"level":4} --><h4>' . esc_html__( 'Latest Articles', '${safeSlug}' ) . '</h4><!-- /wp:heading --><!-- wp:latest-posts {"postsToShow":3} /-->',
			'mega-menu-4' => '<!-- wp:heading {"level":4} --><h4>' . esc_html__( 'Stay Connected', '${safeSlug}' ) . '</h4><!-- /wp:heading --><!-- wp:paragraph --><p>${safeContactSub}</p><!-- /wp:paragraph -->',
		);

		foreach ( $mega_blocks as $slot_id => $markup ) {
			${fn}_insert_block_widget_if_empty( $slot_id, $markup );
		}
	}
}
`;
}
