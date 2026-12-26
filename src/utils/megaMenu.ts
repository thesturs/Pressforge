import type {
  MegaMenuConfig,
  MegaMenuFeaturedImageConfig,
  MegaMenuIconKey,
  MegaMenuItem,
  MegaMenuItemSourceType,
  MegaMenuPanelWidth,
  MegaMenuPromoCardConfig,
  MegaMenuTriggerMode,
  MegaMenuWidgetAreaSlot,
  MegaMenuWidgetType,
  PreviewPage,
  WordPressThemeBlueprint,
} from '../types/theme';

export const MEGA_MENU_MAX_ITEMS = 40;
export const MEGA_MENU_MAX_TOP_LEVEL = 5;
export const MEGA_MENU_MAX_DEPTH = 2;
export const MEGA_MENU_DEFAULT_MOBILE_BREAKPOINT_PX = 1024;
export const MEGA_MENU_MIN_MOBILE_BREAKPOINT_PX = 600;
export const MEGA_MENU_MAX_MOBILE_BREAKPOINT_PX = 1280;

export function clampMegaMenuMobileBreakpoint(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return MEGA_MENU_DEFAULT_MOBILE_BREAKPOINT_PX;
  return Math.max(
    MEGA_MENU_MIN_MOBILE_BREAKPOINT_PX,
    Math.min(MEGA_MENU_MAX_MOBILE_BREAKPOINT_PX, Math.round(num)),
  );
}

export interface ResolvedMegaMenuMobileSettings {
  mobileBreakpointPx: number;
  showWidgetsOnMobile: boolean;
  showPromoCardsOnMobile: boolean;
}

export function resolveMegaMenuMobileSettings(
  config?: Partial<MegaMenuConfig> | null,
): ResolvedMegaMenuMobileSettings {
  return {
    mobileBreakpointPx: clampMegaMenuMobileBreakpoint(config?.mobileBreakpointPx),
    showWidgetsOnMobile:
      typeof config?.showWidgetsOnMobile === 'boolean' ? config.showWidgetsOnMobile : true,
    showPromoCardsOnMobile:
      typeof config?.showPromoCardsOnMobile === 'boolean' ? config.showPromoCardsOnMobile : true,
  };
}

export interface MegaMenuIconMeta {
  key: MegaMenuIconKey;
  label: string;
  svgPath: string;
}

/**
 * Curated inline SVG icon library shared across Studio UI, live preview,
 * and exported WordPress themes (zero external icon-font bloat).
 */
export const MEGA_MENU_ICONS: MegaMenuIconMeta[] = [
  { key: 'none', label: 'No Icon', svgPath: '' },
  {
    key: 'home',
    label: 'Home',
    svgPath:
      '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M9.5 20v-6h5v6"/>',
  },
  {
    key: 'compass',
    label: 'Explore',
    svgPath:
      '<circle cx="12" cy="12" r="9"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
  },
  {
    key: 'layers',
    label: 'Collections',
    svgPath:
      '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/>',
  },
  {
    key: 'shopping-bag',
    label: 'Shop',
    svgPath:
      '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  },
  {
    key: 'tag',
    label: 'Offer / Tag',
    svgPath:
      '<path d="M12 2H2v10l9.29 9.29a1 1 0 0 0 1.41 0l7.3-7.3a1 1 0 0 0 0-1.41L12 2Z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  },
  {
    key: 'graduation-cap',
    label: 'Academy',
    svgPath:
      '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
  },
  {
    key: 'book-open',
    label: 'Journal',
    svgPath:
      '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  },
  {
    key: 'file-text',
    label: 'Article',
    svgPath:
      '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>',
  },
  {
    key: 'mail',
    label: 'Contact',
    svgPath:
      '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  },
  {
    key: 'sparkles',
    label: 'Featured',
    svgPath:
      '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/>',
  },
  {
    key: 'star',
    label: 'Popular',
    svgPath:
      '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  },
  {
    key: 'grid',
    label: 'Catalog',
    svgPath:
      '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
  },
  {
    key: 'users',
    label: 'Community',
    svgPath:
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  },
  {
    key: 'briefcase',
    label: 'Services',
    svgPath:
      '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>',
  },
  {
    key: 'award',
    label: 'Certificate',
    svgPath:
      '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
  },
  {
    key: 'zap',
    label: 'Quick Start',
    svgPath: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  },
  {
    key: 'shield',
    label: 'Trust',
    svgPath: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  },
  {
    key: 'globe',
    label: 'Global',
    svgPath:
      '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  },
  {
    key: 'phone',
    label: 'Call / Desk',
    svgPath:
      '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>',
  },
];

const VALID_ICON_KEYS = new Set<MegaMenuIconKey>(MEGA_MENU_ICONS.map((i) => i.key));

export function getMegaMenuIconSvg(iconKey?: MegaMenuIconKey, size = 16): string {
  if (!iconKey || iconKey === 'none') return '';
  const match = MEGA_MENU_ICONS.find((entry) => entry.key === iconKey);
  if (!match || !match.svgPath) return '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${match.svgPath}</svg>`;
}

export interface MegaMenuWidgetCatalogItem {
  type: Exclude<MegaMenuWidgetType, 'none'>;
  name: string;
  description: string;
  defaultLabel: string;
  defaultHeading: string;
  defaultText: string;
  defaultButtonLabel?: string;
  defaultButtonUrl?: string;
  defaultSlot?: MegaMenuWidgetAreaSlot;
}

export const MEGA_MENU_WIDGET_CATALOG: MegaMenuWidgetCatalogItem[] = [
  {
    type: 'promo-card',
    name: 'Featured Promo Card',
    description: 'Visual highlight card with image, copy, and call-to-action.',
    defaultLabel: 'Featured Spotlight',
    defaultHeading: 'Seasonal Release',
    defaultText: 'Explore our latest curated collection and studio highlights.',
    defaultButtonLabel: 'Explore Now',
    defaultButtonUrl: '#shop',
  },
  {
    type: 'search',
    name: 'Site Search Box',
    description: 'Compact WordPress search form embedded directly in the Mega Menu.',
    defaultLabel: 'Quick Search',
    defaultHeading: 'Search Catalog',
    defaultText: 'Find articles, products, and courses...',
  },
  {
    type: 'newsletter',
    name: 'Newsletter Signup',
    description: 'Email opt-in box styled with active theme tokens.',
    defaultLabel: 'Newsletter Widget',
    defaultHeading: 'Monthly Dispatch',
    defaultText: 'Receive studio notes and new releases once a month.',
    defaultButtonLabel: 'Subscribe',
  },
  {
    type: 'recent-posts',
    name: 'Recent Posts Feed',
    description: 'Live WordPress recent posts list inside a Mega Menu column.',
    defaultLabel: 'Latest Posts',
    defaultHeading: 'From the Journal',
    defaultText: 'Newest editorial dispatches and guides.',
  },
  {
    type: 'cta-card',
    name: 'Action CTA Card',
    description: 'Direct consultation, booking, or onboarding callout.',
    defaultLabel: 'Consultation CTA',
    defaultHeading: 'Start a Project',
    defaultText: 'Book a quick discovery call with our team.',
    defaultButtonLabel: 'Book Now',
    defaultButtonUrl: '#contact-us',
  },
  {
    type: 'contact-info',
    name: 'Contact & Hours',
    description: 'Direct email, phone, and office hours block.',
    defaultLabel: 'Contact Details',
    defaultHeading: 'Studio Desk',
    defaultText: 'Mon–Fri · 9:00 AM – 6:00 PM · Direct response within 1 day.',
  },
  {
    type: 'wp-widget-area',
    name: 'WordPress Widget Area',
    description: 'Renders any Gutenberg Block or Sidebar assigned to mega-menu-1..4 in WP Admin.',
    defaultLabel: 'WP Widget Area',
    defaultHeading: 'Mega Menu Widget Area 1',
    defaultText: 'Managed in Appearance → Widgets → Mega Menu Widget Area 1.',
    defaultSlot: 'mega-menu-1',
  },
];

export const MEGA_MENU_WIDGET_AREA_SLOTS: {
  slot: MegaMenuWidgetAreaSlot;
  label: string;
}[] = [
  { slot: 'mega-menu-1', label: 'Mega Menu Widget Area 1' },
  { slot: 'mega-menu-2', label: 'Mega Menu Widget Area 2' },
  { slot: 'mega-menu-3', label: 'Mega Menu Widget Area 3' },
  { slot: 'mega-menu-4', label: 'Mega Menu Widget Area 4' },
];

export interface AvailableSitePage {
  pageKey: PreviewPage;
  label: string;
  url: string;
  description: string;
  icon: MegaMenuIconKey;
}

export function getAvailableSitePages(bp: WordPressThemeBlueprint): AvailableSitePage[] {
  const pages: AvailableSitePage[] = [
    {
      pageKey: 'home',
      label: 'Home',
      url: '#home',
      description: 'Static front page with hero showcase and recent posts.',
      icon: 'home',
    },
    {
      pageKey: 'blog',
      label: 'Blog',
      url: '#blog',
      description: bp.recentPostsHeading || 'Editorial articles and latest field notes.',
      icon: 'book-open',
    },
  ];

  if (bp.ecosystem.woocommerce.enabled) {
    pages.push({
      pageKey: 'shop',
      label: 'Shop',
      url: '#shop',
      description: bp.shopHeading || 'WooCommerce storefront catalog and featured items.',
      icon: 'shopping-bag',
    });
  }

  if (bp.ecosystem.learnDash.enabled) {
    pages.push({
      pageKey: 'course',
      label: 'Courses',
      url: '#courses',
      description: bp.courseHeading || 'LearnDash 3.0 courses, lessons, and certifications.',
      icon: 'graduation-cap',
    });
  }

  pages.push({
    pageKey: 'contact',
    label: 'Contact Us',
    url: '#contact-us',
    description: bp.formaForgeSection.heading || 'Inquiries, project briefs, and studio desk.',
    icon: 'mail',
  });

  return pages;
}

export function inferPageKeyFromLabelOrUrl(label: string, url?: string): PreviewPage | undefined {
  const lower = `${label} ${url || ''}`.toLowerCase();
  if (lower.includes('shop') || lower.includes('store') || lower.includes('product')) return 'shop';
  if (lower.includes('course') || lower.includes('academy') || lower.includes('learn')) return 'course';
  if (lower.includes('blog') || lower.includes('journal') || lower.includes('news') || lower.includes('article')) {
    return 'blog';
  }
  if (lower.includes('contact') || lower.includes('inquir') || lower.includes('consult')) return 'contact';
  if (lower.includes('home') || url === '/' || url === '#home' || url === '#preview-top') return 'home';
  return undefined;
}

export function sanitizeMegaMenuUrl(raw: unknown, fallback = '#'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().slice(0, 260);
  if (!trimmed) return fallback;
  if (
    trimmed.startsWith('#') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:')
  ) {
    return trimmed.replace(/[<>"'`\r\n]/g, '');
  }
  return fallback;
}

function sanitizeText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizePromoCard(raw: unknown): MegaMenuPromoCardConfig | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<MegaMenuPromoCardConfig>;
  return {
    enabled: Boolean(obj.enabled),
    eyebrow: sanitizeText(obj.eyebrow, 32, 'Featured'),
    title: sanitizeText(obj.title, 64, 'Explore Highlights'),
    description: sanitizeText(obj.description, 150, 'Curated collections and latest releases.'),
    ctaLabel: sanitizeText(obj.ctaLabel, 28, 'Explore'),
    ctaUrl: sanitizeMegaMenuUrl(obj.ctaUrl, '#'),
    imageIndex: typeof obj.imageIndex === 'number' && Number.isFinite(obj.imageIndex)
      ? Math.abs(Math.round(obj.imageIndex)) % 3
      : 0,
    ...(typeof obj.imageUrl === 'string' && obj.imageUrl.trim()
      ? { imageUrl: sanitizeMegaMenuUrl(obj.imageUrl, '') }
      : {}),
  };
}

function sanitizeFeaturedImage(raw: unknown): MegaMenuFeaturedImageConfig | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<MegaMenuFeaturedImageConfig>;
  if (!obj.enabled && !obj.imageUrl) return undefined;
  return {
    enabled: Boolean(obj.enabled),
    imageIndex: typeof obj.imageIndex === 'number' && Number.isFinite(obj.imageIndex)
      ? Math.abs(Math.round(obj.imageIndex)) % 3
      : 0,
    ...(typeof obj.imageUrl === 'string' && obj.imageUrl.trim()
      ? { imageUrl: sanitizeMegaMenuUrl(obj.imageUrl, '') }
      : {}),
  };
}

const VALID_WIDGET_TYPES = new Set<MegaMenuWidgetType>([
  'none',
  'search',
  'newsletter',
  'recent-posts',
  'promo-card',
  'contact-info',
  'cta-card',
  'wp-widget-area',
]);

const VALID_WIDGET_SLOTS = new Set<MegaMenuWidgetAreaSlot>([
  'mega-menu-1',
  'mega-menu-2',
  'mega-menu-3',
  'mega-menu-4',
]);

/**
 * Automatically constructs an enabled, rich WordPress-style Mega Menu tree
 * directly from the theme blueprint's current pages (Home, Blog, Shop, Courses, Contact Us).
 */
export function buildDefaultMegaMenuFromBlueprint(
  bp: Pick<
    WordPressThemeBlueprint,
    | 'themeName'
    | 'navItems'
    | 'recentPostsHeading'
    | 'recentPostsItems'
    | 'shopHeading'
    | 'shopProducts'
    | 'courseHeading'
    | 'courseItems'
    | 'formaForgeSection'
    | 'ecosystem'
  >,
): MegaMenuConfig {
  const items: MegaMenuItem[] = [];
  const navLabels =
    Array.isArray(bp.navItems) && bp.navItems.length > 0
      ? bp.navItems.slice(0, MEGA_MENU_MAX_TOP_LEVEL)
      : ['Home', 'Blog', 'Contact Us'];

  const usedIds = new Set<string>();
  const makeId = (base: string): string => {
    const clean = base.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'item';
    let candidate = `mm-${clean}`;
    let counter = 2;
    while (usedIds.has(candidate)) {
      candidate = `mm-${clean}-${counter++}`;
    }
    usedIds.add(candidate);
    return candidate;
  };

  const uniquePostCategories = Array.from(
    new Set(
      (bp.recentPostsItems || [])
        .map((p) => p.category?.trim())
        .filter((c): c is string => Boolean(c)),
    ),
  ).slice(0, 3);

  const uniqueShopCategories = Array.from(
    new Set(
      (bp.shopProducts || [])
        .map((p) => p.category?.trim())
        .filter((c): c is string => Boolean(c)),
    ),
  ).slice(0, 3);

  navLabels.forEach((rawLabel, idx) => {
    const label = sanitizeText(rawLabel, 28, `Page ${idx + 1}`);
    const pageKey = inferPageKeyFromLabelOrUrl(label);
    const defaultUrl =
      pageKey === 'home'
        ? '#home'
        : pageKey === 'blog'
          ? '#blog'
          : pageKey === 'shop'
            ? '#shop'
            : pageKey === 'course'
              ? '#courses'
              : pageKey === 'contact'
                ? '#contact-us'
                : `#${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

    const topId = makeId(label);

    // 1. Shop -> Auto-enabled 3-column WooCommerce Mega Menu with Categories, Featured Items, Search Widget & Promo Card
    if (pageKey === 'shop' && bp.ecosystem.woocommerce.enabled) {
      const topProduct = bp.shopProducts?.[0];
      items.push({
        id: topId,
        parentId: null,
        label,
        url: defaultUrl,
        sourceType: 'page',
        pageKey: 'shop',
        isMegaMenu: true,
        columns: 3,
        panelWidth: 'container',
        icon: 'shopping-bag',
        promoCard: {
          enabled: true,
          eyebrow: 'Featured Release',
          title: topProduct?.name || 'Signature Collection',
          description:
            topProduct?.summary || 'Handpicked studio pieces styled seamlessly with WooCommerce.',
          ctaLabel: 'Browse Shop',
          ctaUrl: '#shop',
          imageIndex: topProduct?.imageIndex ?? 0,
        },
      });

      const col1Id = makeId('shop-collections');
      items.push({
        id: col1Id,
        parentId: topId,
        label: 'Shop Collections',
        url: '#shop',
        sourceType: 'custom',
        pageKey: 'shop',
        icon: 'layers',
      });

      (uniqueShopCategories.length > 0 ? uniqueShopCategories : ['New Arrivals', 'Bestsellers', 'Studio Editions']).forEach(
        (cat, cIdx) => {
          items.push({
            id: makeId(`shop-cat-${cat}`),
            parentId: col1Id,
            label: cat,
            url: '#shop',
            sourceType: 'custom',
            pageKey: 'shop',
            description: `Curated ${cat.toLowerCase()} ready to ship.`,
            icon: cIdx === 0 ? 'sparkles' : cIdx === 1 ? 'star' : 'tag',
            badge: cIdx === 0 ? 'New' : undefined,
          });
        },
      );

      const col2Id = makeId('shop-featured');
      items.push({
        id: col2Id,
        parentId: topId,
        label: 'Featured Products',
        url: '#shop',
        sourceType: 'custom',
        pageKey: 'shop',
        icon: 'grid',
      });

      (bp.shopProducts || []).slice(0, 2).forEach((prod, pIdx) => {
        items.push({
          id: makeId(`shop-prod-${pIdx + 1}`),
          parentId: col2Id,
          label: prod.name.slice(0, 36),
          url: '#shop',
          sourceType: 'custom',
          pageKey: 'shop',
          description: `${prod.price} · ${prod.category}`,
          badge: prod.salePrice ? 'Sale' : pIdx === 0 ? 'Popular' : undefined,
          icon: 'shopping-bag',
          featuredImage: {
            enabled: pIdx === 0,
            imageIndex: prod.imageIndex ?? pIdx,
          },
        });
      });

      const col3Id = makeId('shop-widget-col');
      items.push({
        id: col3Id,
        parentId: topId,
        label: 'Quick Tools',
        url: '#shop',
        sourceType: 'widget',
        widgetType: 'search',
        widgetAreaSlot: 'mega-menu-1',
        widgetHeading: 'Search Catalog',
        widgetText: 'Search products, collections, or SKUs...',
      });
      return;
    }

    // 2. Courses -> Auto-enabled 3-column LearnDash Academy Mega Menu with Tracks, Top Courses & WP Widget Area
    if (pageKey === 'course' && bp.ecosystem.learnDash.enabled) {
      const leadCourse = bp.courseItems?.[0];
      items.push({
        id: topId,
        parentId: null,
        label,
        url: defaultUrl,
        sourceType: 'page',
        pageKey: 'course',
        isMegaMenu: true,
        columns: 3,
        panelWidth: 'container',
        icon: 'graduation-cap',
        promoCard: {
          enabled: true,
          eyebrow: leadCourse?.level || 'Academy Track',
          title: leadCourse?.title || 'Structured Certification',
          description:
            leadCourse?.summary || 'Self-paced LearnDash 3.0 lessons with progress tracking.',
          ctaLabel: 'View Curriculum',
          ctaUrl: '#courses',
          imageIndex: leadCourse?.imageIndex ?? 1,
        },
      });

      const col1Id = makeId('courses-tracks');
      items.push({
        id: col1Id,
        parentId: topId,
        label: 'Featured Courses',
        url: '#courses',
        sourceType: 'custom',
        pageKey: 'course',
        icon: 'graduation-cap',
      });

      (bp.courseItems || []).slice(0, 3).forEach((course, cIdx) => {
        items.push({
          id: makeId(`course-item-${cIdx + 1}`),
          parentId: col1Id,
          label: course.title.slice(0, 36),
          url: '#courses',
          sourceType: 'custom',
          pageKey: 'course',
          description: `${course.lessons} lessons · ${course.duration}`,
          badge: cIdx === 0 ? 'Featured' : undefined,
          icon: cIdx === 0 ? 'award' : 'book-open',
          featuredImage: {
            enabled: cIdx === 0,
            imageIndex: course.imageIndex ?? cIdx,
          },
        });
      });

      const col2Id = makeId('courses-resources');
      items.push({
        id: col2Id,
        parentId: topId,
        label: 'Student Hub',
        url: '#courses',
        sourceType: 'custom',
        pageKey: 'course',
        icon: 'users',
      });

      items.push(
        {
          id: makeId('courses-all'),
          parentId: col2Id,
          label: 'All Courses',
          url: '#courses',
          sourceType: 'page',
          pageKey: 'course',
          description: 'Browse every active curriculum and workshop.',
          icon: 'grid',
        },
        {
          id: makeId('courses-certs'),
          parentId: col2Id,
          label: 'Certificates & Progress',
          url: '#courses',
          sourceType: 'custom',
          pageKey: 'course',
          description: 'Track milestones and download completion credentials.',
          icon: 'award',
          badge: 'Pro',
        },
        {
          id: makeId('courses-advising'),
          parentId: col2Id,
          label: 'Enroll & Advising',
          url: '#contact-us',
          sourceType: 'page',
          pageKey: 'contact',
          description: 'Ask about team seats or cohort schedules.',
          icon: 'mail',
        },
      );

      const col3Id = makeId('courses-widget');
      items.push({
        id: col3Id,
        parentId: topId,
        label: 'Academy Widget',
        url: '#courses',
        sourceType: 'widget',
        widgetType: 'cta-card',
        widgetAreaSlot: 'mega-menu-2',
        widgetHeading: 'Team Licensing',
        widgetText: 'Enroll your entire studio or organization with dedicated onboarding.',
        widgetButtonLabel: 'Request Cohort Access',
        widgetButtonUrl: '#contact-us',
      });
      return;
    }

    // 3. Blog -> Auto-enabled 2-column Editorial Mega Menu (works even on 3-page sites!)
    if (pageKey === 'blog') {
      items.push({
        id: topId,
        parentId: null,
        label,
        url: defaultUrl,
        sourceType: 'page',
        pageKey: 'blog',
        isMegaMenu: true,
        columns: 3,
        panelWidth: 'container',
        icon: 'book-open',
      });

      const col1Id = makeId('blog-topics');
      items.push({
        id: col1Id,
        parentId: topId,
        label: 'Editorial Topics',
        url: '#blog',
        sourceType: 'custom',
        pageKey: 'blog',
        icon: 'compass',
      });

      (uniquePostCategories.length > 0 ? uniquePostCategories : ['Field Notes', 'Guides', 'Releases']).forEach(
        (cat, cIdx) => {
          items.push({
            id: makeId(`blog-cat-${cat}`),
            parentId: col1Id,
            label: cat,
            url: '#blog',
            sourceType: 'custom',
            pageKey: 'blog',
            description: `Explore published ${cat.toLowerCase()} essays and dispatches.`,
            icon: cIdx === 0 ? 'file-text' : cIdx === 1 ? 'layers' : 'sparkles',
            badge: cIdx === 0 ? 'Latest' : undefined,
          });
        },
      );

      const col2Id = makeId('blog-recent-widget');
      items.push({
        id: col2Id,
        parentId: topId,
        label: 'Latest Articles',
        url: '#blog',
        sourceType: 'widget',
        widgetType: 'recent-posts',
        widgetAreaSlot: 'mega-menu-3',
        widgetHeading: 'Latest Dispatches',
        widgetText: 'Freshly published WordPress posts.',
      });

      const col3Id = makeId('blog-newsletter-widget');
      items.push({
        id: col3Id,
        parentId: topId,
        label: 'Newsletter Signup',
        url: '#blog',
        sourceType: 'widget',
        widgetType: 'newsletter',
        widgetAreaSlot: 'mega-menu-4',
        widgetHeading: 'Monthly Dispatch',
        widgetText: 'Quiet editorial notes delivered once a month.',
        widgetButtonLabel: 'Subscribe',
      });
      return;
    }

    // Standard top-level page (Home, Contact Us, or custom page)
    items.push({
      id: topId,
      parentId: null,
      label,
      url: defaultUrl,
      sourceType: pageKey ? 'page' : 'custom',
      ...(pageKey ? { pageKey } : {}),
      isMegaMenu: false,
      columns: 3,
      panelWidth: 'container',
      icon: pageKey === 'home' ? 'home' : pageKey === 'contact' ? 'mail' : 'none',
    });
  });

  return {
    enabled: true,
    triggerMode: 'hover-click',
    mobileBreakpointPx: MEGA_MENU_DEFAULT_MOBILE_BREAKPOINT_PX,
    showWidgetsOnMobile: true,
    showPromoCardsOnMobile: true,
    items: items.slice(0, MEGA_MENU_MAX_ITEMS),
  };
}

/**
 * Computes the nesting depth (0 = top-level, 1 = column/sub-item, 2 = column link/widget)
 * with cycle protection.
 */
export function getMegaMenuItemDepth(items: MegaMenuItem[], itemId: string): 0 | 1 | 2 {
  const byId = new Map(items.map((item) => [item.id, item]));
  let depth = 0;
  let current = byId.get(itemId);
  const seen = new Set<string>([itemId]);
  while (current?.parentId && depth < MEGA_MENU_MAX_DEPTH) {
    if (seen.has(current.parentId)) break;
    seen.add(current.parentId);
    const parent = byId.get(current.parentId);
    if (!parent) break;
    depth += 1;
    current = parent;
  }
  return Math.min(MEGA_MENU_MAX_DEPTH, depth) as 0 | 1 | 2;
}

/**
 * Returns the inclusive [startIdx, endIdx] slice in `items` for a node and all
 * its contiguous descendants (matching WordPress menu order semantics).
 */
export function getSubtreeRange(items: MegaMenuItem[], startIndex: number): [number, number] {
  if (startIndex < 0 || startIndex >= items.length) return [startIndex, startIndex];
  const rootDepth = getMegaMenuItemDepth(items, items[startIndex].id);
  let endIndex = startIndex;
  for (let i = startIndex + 1; i < items.length; i += 1) {
    const d = getMegaMenuItemDepth(items, items[i].id);
    if (d <= rootDepth) break;
    endIndex = i;
  }
  return [startIndex, endIndex];
}

export function getMaxDescendantRelativeDepth(items: MegaMenuItem[], startIndex: number): number {
  const rootDepth = getMegaMenuItemDepth(items, items[startIndex].id);
  const [, endIndex] = getSubtreeRange(items, startIndex);
  let maxRel = 0;
  for (let i = startIndex + 1; i <= endIndex; i += 1) {
    const rel = getMegaMenuItemDepth(items, items[i].id) - rootDepth;
    if (rel > maxRel) maxRel = rel;
  }
  return maxRel;
}

/**
 * Re-orders items into strict pre-order tree traversal so parents always precede
 * their children and orphan parentIds safely promote to top-level.
 */
export function normalizeMegaMenuTreeOrder(rawItems: MegaMenuItem[]): MegaMenuItem[] {
  const validIds = new Set(rawItems.map((item) => item.id));
  const cleaned = rawItems.map((item) => ({
    ...item,
    parentId:
      item.parentId && item.parentId !== item.id && validIds.has(item.parentId)
        ? item.parentId
        : null,
  }));

  const childrenMap = new Map<string | null, MegaMenuItem[]>();
  for (const item of cleaned) {
    const list = childrenMap.get(item.parentId) ?? [];
    list.push(item);
    childrenMap.set(item.parentId, list);
  }

  const ordered: MegaMenuItem[] = [];
  const visited = new Set<string>();

  const visit = (parentId: string | null, depth: number) => {
    const children = childrenMap.get(parentId) ?? [];
    for (const child of children) {
      if (visited.has(child.id)) continue;
      visited.add(child.id);
      const effectiveParentId = depth > MEGA_MENU_MAX_DEPTH ? null : parentId;
      ordered.push({ ...child, parentId: effectiveParentId });
      if (depth < MEGA_MENU_MAX_DEPTH) {
        visit(child.id, depth + 1);
      } else {
        // Any deeper children flatten to depth 2 under the same parent
        const grandchildren = childrenMap.get(child.id) ?? [];
        for (const gc of grandchildren) {
          if (visited.has(gc.id)) continue;
          visited.add(gc.id);
          ordered.push({ ...gc, parentId: effectiveParentId });
        }
      }
    }
  };

  visit(null, 0);

  // Append any cyclic orphans safely at root
  for (const item of cleaned) {
    if (!visited.has(item.id)) {
      visited.add(item.id);
      ordered.push({ ...item, parentId: null });
    }
  }

  return ordered.slice(0, MEGA_MENU_MAX_ITEMS);
}

export function sanitizeMegaMenuConfig(
  raw: Partial<MegaMenuConfig> | undefined,
  bp: Pick<
    WordPressThemeBlueprint,
    | 'themeName'
    | 'navItems'
    | 'recentPostsHeading'
    | 'recentPostsItems'
    | 'shopHeading'
    | 'shopProducts'
    | 'courseHeading'
    | 'courseItems'
    | 'formaForgeSection'
    | 'ecosystem'
  >,
): MegaMenuConfig {
  if (!raw || !Array.isArray(raw.items) || raw.items.length === 0) {
    return buildDefaultMegaMenuFromBlueprint(bp);
  }

  const triggerMode: MegaMenuTriggerMode = raw.triggerMode === 'click' ? 'click' : 'hover-click';
  const enabled = typeof raw.enabled === 'boolean' ? raw.enabled : true;
  const mobile = resolveMegaMenuMobileSettings(raw);

  const seenIds = new Set<string>();
  const sanitizedItems: MegaMenuItem[] = [];

  for (let i = 0; i < Math.min(raw.items.length, MEGA_MENU_MAX_ITEMS); i += 1) {
    const entry = raw.items[i];
    if (!entry || typeof entry !== 'object') continue;
    const rawId =
      typeof entry.id === 'string' && entry.id.trim()
        ? entry.id.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48)
        : `mm-item-${i + 1}`;
    const id = seenIds.has(rawId) ? `${rawId}-${i + 1}` : rawId;
    seenIds.add(id);

    const label = sanitizeText(entry.label, 48, `Menu Item ${i + 1}`);
    const url = sanitizeMegaMenuUrl(entry.url, '#');
    const sourceType: MegaMenuItemSourceType =
      entry.sourceType === 'page' || entry.sourceType === 'widget' || entry.sourceType === 'custom'
        ? entry.sourceType
        : 'custom';
    const pageKey: PreviewPage | undefined =
      entry.pageKey === 'home' ||
      entry.pageKey === 'blog' ||
      entry.pageKey === 'shop' ||
      entry.pageKey === 'course' ||
      entry.pageKey === 'contact'
        ? entry.pageKey
        : inferPageKeyFromLabelOrUrl(label, url);

    const columns: 2 | 3 | 4 =
      entry.columns === 2 || entry.columns === 3 || entry.columns === 4 ? entry.columns : 3;
    const panelWidth: MegaMenuPanelWidth =
      entry.panelWidth === 'full' || entry.panelWidth === 'auto' || entry.panelWidth === 'container'
        ? entry.panelWidth
        : 'container';
    const icon: MegaMenuIconKey =
      entry.icon && VALID_ICON_KEYS.has(entry.icon) ? entry.icon : 'none';
    const widgetType: MegaMenuWidgetType =
      entry.widgetType && VALID_WIDGET_TYPES.has(entry.widgetType) ? entry.widgetType : 'none';
    const widgetAreaSlot: MegaMenuWidgetAreaSlot | undefined =
      entry.widgetAreaSlot && VALID_WIDGET_SLOTS.has(entry.widgetAreaSlot)
        ? entry.widgetAreaSlot
        : undefined;

    const description = sanitizeText(entry.description, 140, '');
    const badge = sanitizeText(entry.badge, 18, '');
    const promoCard = sanitizePromoCard(entry.promoCard);
    const featuredImage = sanitizeFeaturedImage(entry.featuredImage);

    sanitizedItems.push({
      id,
      parentId:
        typeof entry.parentId === 'string' && entry.parentId.trim()
          ? entry.parentId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48)
          : null,
      label,
      url,
      sourceType,
      ...(pageKey ? { pageKey } : {}),
      ...(typeof entry.isMegaMenu === 'boolean' ? { isMegaMenu: entry.isMegaMenu } : {}),
      columns,
      panelWidth,
      ...(entry.hideColumnTitle ? { hideColumnTitle: true } : {}),
      ...(description ? { description } : {}),
      ...(badge ? { badge } : {}),
      ...(icon !== 'none' ? { icon } : {}),
      ...(featuredImage ? { featuredImage } : {}),
      ...(promoCard ? { promoCard } : {}),
      ...(widgetType !== 'none' ? { widgetType } : {}),
      ...(widgetAreaSlot ? { widgetAreaSlot } : {}),
      ...(entry.widgetHeading ? { widgetHeading: sanitizeText(entry.widgetHeading, 56) } : {}),
      ...(entry.widgetText ? { widgetText: sanitizeText(entry.widgetText, 180) } : {}),
      ...(entry.widgetButtonLabel
        ? { widgetButtonLabel: sanitizeText(entry.widgetButtonLabel, 32) }
        : {}),
      ...(entry.widgetButtonUrl
        ? { widgetButtonUrl: sanitizeMegaMenuUrl(entry.widgetButtonUrl, '#') }
        : {}),
      ...(entry.widgetShortcode
        ? { widgetShortcode: sanitizeText(entry.widgetShortcode, 96) }
        : {}),
      ...(entry.hideOnMobile ? { hideOnMobile: true } : {}),
    });
  }

  const ordered = normalizeMegaMenuTreeOrder(sanitizedItems);
  if (ordered.length === 0) {
    return buildDefaultMegaMenuFromBlueprint(bp);
  }

  return {
    enabled,
    triggerMode,
    mobileBreakpointPx: mobile.mobileBreakpointPx,
    showWidgetsOnMobile: mobile.showWidgetsOnMobile,
    showPromoCardsOnMobile: mobile.showPromoCardsOnMobile,
    items: ordered,
  };
}

export function resolveEffectiveMegaMenu(bp: WordPressThemeBlueprint): MegaMenuConfig {
  return sanitizeMegaMenuConfig(bp.megaMenu, bp);
}

export function extractTopLevelNavLabels(
  items: MegaMenuItem[],
  fallback: string[] = ['Home', 'Blog', 'Contact Us'],
): string[] {
  const roots = items
    .filter((item) => item.parentId === null)
    .map((item) => item.label.trim().slice(0, 24))
    .filter(Boolean)
    .slice(0, MEGA_MENU_MAX_TOP_LEVEL);
  return roots.length >= 1 ? roots : fallback.slice(0, MEGA_MENU_MAX_TOP_LEVEL);
}

/**
 * Reconciles current active site pages into the Mega Menu tree non-destructively:
 * adds any missing current pages as top-level items (auto-populating Mega Menu
 * sub-columns for Shop/Courses/Blog if newly added) without deleting user edits.
 */
export function syncMegaMenuWithCurrentPages(
  current: MegaMenuConfig,
  bp: WordPressThemeBlueprint,
): MegaMenuConfig {
  const pages = getAvailableSitePages(bp);
  const defaults = buildDefaultMegaMenuFromBlueprint({
    ...bp,
    navItems: pages.map((p) => p.label),
  });

  const existingRoots = current.items.filter((item) => item.parentId === null);
  const existingKeys = new Set(
    existingRoots.map((item) => item.pageKey || inferPageKeyFromLabelOrUrl(item.label, item.url)),
  );
  const existingIds = new Set(current.items.map((item) => item.id));
  const nextItems = [...current.items];

  for (const page of pages) {
    if (existingKeys.has(page.pageKey)) continue;
    // Copy the default subtree for this page from defaults so it's rich immediately
    const defaultRootIdx = defaults.items.findIndex(
      (it) => it.parentId === null && it.pageKey === page.pageKey,
    );
    if (defaultRootIdx >= 0) {
      const [start, end] = getSubtreeRange(defaults.items, defaultRootIdx);
      const idRemap = new Map<string, string>();
      const slice = defaults.items.slice(start, end + 1);
      for (const node of slice) {
        let nextId = node.id;
        let n = 2;
        while (existingIds.has(nextId)) {
          nextId = `${node.id}-${n++}`;
        }
        existingIds.add(nextId);
        idRemap.set(node.id, nextId);
      }
      for (const node of slice) {
        if (nextItems.length >= MEGA_MENU_MAX_ITEMS) break;
        nextItems.push({
          ...node,
          id: idRemap.get(node.id)!,
          parentId: node.parentId ? idRemap.get(node.parentId) ?? null : null,
        });
      }
    } else if (nextItems.length < MEGA_MENU_MAX_ITEMS) {
      nextItems.push({
        id: `mm-page-${page.pageKey}-${Date.now()}`,
        parentId: null,
        label: page.label,
        url: page.url,
        sourceType: 'page',
        pageKey: page.pageKey,
        icon: page.icon,
      });
    }
  }

  return {
    ...current,
    enabled: true,
    items: normalizeMegaMenuTreeOrder(nextItems),
  };
}

export function canIndentMegaMenuItem(items: MegaMenuItem[], itemId: string): boolean {
  const idx = items.findIndex((item) => item.id === itemId);
  if (idx <= 0) return false;
  const item = items[idx];
  const currentDepth = getMegaMenuItemDepth(items, itemId);
  const maxRel = getMaxDescendantRelativeDepth(items, idx);
  if (currentDepth + 1 + maxRel > MEGA_MENU_MAX_DEPTH) return false;

  // Find the closest preceding sibling sharing the exact same parentId
  for (let i = idx - 1; i >= 0; i -= 1) {
    const candidate = items[i];
    const candidateDepth = getMegaMenuItemDepth(items, candidate.id);
    if (candidateDepth < currentDepth) return false;
    if (candidate.parentId === item.parentId) return true;
  }
  return false;
}

export function indentMegaMenuItem(items: MegaMenuItem[], itemId: string): MegaMenuItem[] {
  if (!canIndentMegaMenuItem(items, itemId)) return items;
  const idx = items.findIndex((item) => item.id === itemId);
  const item = items[idx];
  let prevSibling: MegaMenuItem | null = null;
  for (let i = idx - 1; i >= 0; i -= 1) {
    if (items[i].parentId === item.parentId) {
      prevSibling = items[i];
      break;
    }
  }
  if (!prevSibling) return items;

  const updated = items.map((entry) =>
    entry.id === itemId
      ? { ...entry, parentId: prevSibling!.id, isMegaMenu: false }
      : entry,
  );
  return normalizeMegaMenuTreeOrder(updated);
}

export function canOutdentMegaMenuItem(items: MegaMenuItem[], itemId: string): boolean {
  const item = items.find((entry) => entry.id === itemId);
  return Boolean(item && item.parentId !== null);
}

export function outdentMegaMenuItem(items: MegaMenuItem[], itemId: string): MegaMenuItem[] {
  const idx = items.findIndex((entry) => entry.id === itemId);
  if (idx < 0) return items;
  const item = items[idx];
  if (!item.parentId) return items;
  const parent = items.find((entry) => entry.id === item.parentId);
  const newParentId = parent ? parent.parentId : null;

  // Move this item's subtree right after its former parent's subtree so tree order stays natural
  const [subStart, subEnd] = getSubtreeRange(items, idx);
  const subtree = items.slice(subStart, subEnd + 1).map((entry, offset) =>
    offset === 0 ? { ...entry, parentId: newParentId } : entry,
  );
  const remaining = [...items.slice(0, subStart), ...items.slice(subEnd + 1)];
  const parentIdx = parent ? remaining.findIndex((e) => e.id === parent.id) : -1;
  if (parentIdx < 0) {
    return normalizeMegaMenuTreeOrder([...remaining, ...subtree]);
  }
  const [, parentEnd] = getSubtreeRange(remaining, parentIdx);
  const merged = [
    ...remaining.slice(0, parentEnd + 1),
    ...subtree,
    ...remaining.slice(parentEnd + 1),
  ];
  return normalizeMegaMenuTreeOrder(merged);
}

export function moveMegaMenuItem(
  items: MegaMenuItem[],
  itemId: string,
  direction: 'up' | 'down',
): MegaMenuItem[] {
  const idx = items.findIndex((entry) => entry.id === itemId);
  if (idx < 0) return items;
  const item = items[idx];
  const [subStart, subEnd] = getSubtreeRange(items, idx);

  // Collect siblings sharing the same parentId
  const siblingIndices: number[] = [];
  for (let i = 0; i < items.length; i += 1) {
    if (items[i].parentId === item.parentId) {
      siblingIndices.push(i);
    }
  }
  const sibPos = siblingIndices.indexOf(idx);
  if (sibPos < 0) return items;

  const targetSibPos = direction === 'up' ? sibPos - 1 : sibPos + 1;
  if (targetSibPos < 0 || targetSibPos >= siblingIndices.length) return items;

  const subtree = items.slice(subStart, subEnd + 1);
  const withoutSubtree = [...items.slice(0, subStart), ...items.slice(subEnd + 1)];

  const targetSiblingId = items[siblingIndices[targetSibPos]].id;
  const targetIdxInRemaining = withoutSubtree.findIndex((e) => e.id === targetSiblingId);
  if (targetIdxInRemaining < 0) return items;

  if (direction === 'up') {
    return normalizeMegaMenuTreeOrder([
      ...withoutSubtree.slice(0, targetIdxInRemaining),
      ...subtree,
      ...withoutSubtree.slice(targetIdxInRemaining),
    ]);
  }
  const [, targetEnd] = getSubtreeRange(withoutSubtree, targetIdxInRemaining);
  return normalizeMegaMenuTreeOrder([
    ...withoutSubtree.slice(0, targetEnd + 1),
    ...subtree,
    ...withoutSubtree.slice(targetEnd + 1),
  ]);
}

export function reorderMegaMenuItemDrag(
  items: MegaMenuItem[],
  draggedId: string,
  targetId: string,
  position: 'before' | 'after' | 'child',
): MegaMenuItem[] {
  if (!draggedId || !targetId || draggedId === targetId) return items;
  const dragIdx = items.findIndex((e) => e.id === draggedId);
  if (dragIdx < 0) return items;
  const [subStart, subEnd] = getSubtreeRange(items, dragIdx);

  // Prevent dropping a parent into its own descendant
  const targetOrigIdx = items.findIndex((e) => e.id === targetId);
  if (targetOrigIdx >= subStart && targetOrigIdx <= subEnd) return items;

  const maxRel = getMaxDescendantRelativeDepth(items, dragIdx);
  const subtree = items.slice(subStart, subEnd + 1);
  const remaining = [...items.slice(0, subStart), ...items.slice(subEnd + 1)];
  const targetIdx = remaining.findIndex((e) => e.id === targetId);
  if (targetIdx < 0) return items;

  const target = remaining[targetIdx];
  const targetDepth = getMegaMenuItemDepth(remaining, target.id);

  let nextParentId: string | null = target.parentId;
  let insertAt = targetIdx;

  if (position === 'child') {
    if (targetDepth + 1 + maxRel > MEGA_MENU_MAX_DEPTH) {
      // Fallback to placing after target at target's level if nesting would exceed depth 2
      nextParentId = target.parentId;
      const [, tEnd] = getSubtreeRange(remaining, targetIdx);
      insertAt = tEnd + 1;
    } else {
      nextParentId = target.id;
      insertAt = targetIdx + 1;
    }
  } else if (position === 'after') {
    nextParentId = target.parentId;
    const [, tEnd] = getSubtreeRange(remaining, targetIdx);
    insertAt = tEnd + 1;
  } else {
    nextParentId = target.parentId;
    insertAt = targetIdx;
  }

  const updatedSubtree = subtree.map((entry, offset) =>
    offset === 0
      ? {
          ...entry,
          parentId: nextParentId,
          ...(nextParentId !== null ? { isMegaMenu: false } : {}),
        }
      : entry,
  );

  return normalizeMegaMenuTreeOrder([
    ...remaining.slice(0, insertAt),
    ...updatedSubtree,
    ...remaining.slice(insertAt),
  ]);
}

/**
 * Removes a menu item and promotes its direct children to the removed item's parentId
 * (matching WordPress Appearance -> Menus safe delete behavior).
 */
export function removeMegaMenuItem(items: MegaMenuItem[], itemId: string): MegaMenuItem[] {
  const target = items.find((e) => e.id === itemId);
  if (!target) return items;
  // Never leave zero top-level items
  const rootCount = items.filter((e) => e.parentId === null).length;
  const directChildren = items.filter((e) => e.parentId === itemId);
  if (target.parentId === null && rootCount <= 1 && directChildren.length === 0) {
    return items;
  }
  const next = items
    .filter((e) => e.id !== itemId)
    .map((e) => (e.parentId === itemId ? { ...e, parentId: target.parentId } : e));
  return normalizeMegaMenuTreeOrder(next);
}

export function createMegaMenuItemId(prefix: string, existing: MegaMenuItem[]): string {
  const existingSet = new Set(existing.map((e) => e.id));
  const clean = prefix.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'item';
  let candidate = `mm-${clean}`;
  let idx = 2;
  while (existingSet.has(candidate)) {
    candidate = `mm-${clean}-${idx++}`;
  }
  return candidate;
}

export function addMegaMenuPageItems(
  items: MegaMenuItem[],
  pages: AvailableSitePage[],
  parentId: string | null = null,
): MegaMenuItem[] {
  const next = [...items];
  for (const page of pages) {
    if (next.length >= MEGA_MENU_MAX_ITEMS) break;
    next.push({
      id: createMegaMenuItemId(page.label, next),
      parentId,
      label: page.label,
      url: page.url,
      sourceType: 'page',
      pageKey: page.pageKey,
      description: parentId ? page.description.slice(0, 90) : undefined,
      icon: page.icon,
      ...(parentId === null ? { isMegaMenu: false, columns: 3, panelWidth: 'container' } : {}),
    });
  }
  return normalizeMegaMenuTreeOrder(next);
}

export function addMegaMenuCustomLink(
  items: MegaMenuItem[],
  label: string,
  url: string,
  parentId: string | null = null,
): MegaMenuItem[] {
  if (items.length >= MEGA_MENU_MAX_ITEMS) return items;
  const cleanLabel = sanitizeText(label, 48, 'Custom Link');
  const cleanUrl = sanitizeMegaMenuUrl(url, '#');
  const pageKey = inferPageKeyFromLabelOrUrl(cleanLabel, cleanUrl);
  const created: MegaMenuItem = {
    id: createMegaMenuItemId(cleanLabel, items),
    parentId,
    label: cleanLabel,
    url: cleanUrl,
    sourceType: 'custom',
    ...(pageKey ? { pageKey } : {}),
    ...(parentId === null ? { isMegaMenu: false, columns: 3, panelWidth: 'container' } : {}),
  };
  return normalizeMegaMenuTreeOrder([...items, created]);
}

export function addMegaMenuWidgetItem(
  items: MegaMenuItem[],
  widgetType: Exclude<MegaMenuWidgetType, 'none'>,
  parentId: string | null,
): MegaMenuItem[] {
  if (items.length >= MEGA_MENU_MAX_ITEMS) return items;
  const meta = MEGA_MENU_WIDGET_CATALOG.find((w) => w.type === widgetType);
  if (!meta) return items;

  // Prefer attaching widgets under an existing Mega Menu top-level item if parentId is null
  let effectiveParentId = parentId;
  if (effectiveParentId === null) {
    const firstMega = items.find((i) => i.parentId === null && i.isMegaMenu);
    const firstRoot = items.find((i) => i.parentId === null);
    effectiveParentId = firstMega?.id ?? firstRoot?.id ?? null;
  }

  // If the parent is top-level and not yet Mega Menu, auto-enable Mega Menu so the widget is visible immediately
  const baseItems = items.map((entry) =>
    entry.id === effectiveParentId && entry.parentId === null && !entry.isMegaMenu
      ? { ...entry, isMegaMenu: true, columns: entry.columns ?? (3 as const) }
      : entry,
  );

  const created: MegaMenuItem = {
    id: createMegaMenuItemId(`widget-${widgetType}`, baseItems),
    parentId: effectiveParentId,
    label: meta.defaultLabel,
    url: meta.defaultButtonUrl ?? '#',
    sourceType: 'widget',
    widgetType,
    widgetAreaSlot: meta.defaultSlot ?? 'mega-menu-1',
    widgetHeading: meta.defaultHeading,
    widgetText: meta.defaultText,
    ...(meta.defaultButtonLabel ? { widgetButtonLabel: meta.defaultButtonLabel } : {}),
    ...(meta.defaultButtonUrl ? { widgetButtonUrl: meta.defaultButtonUrl } : {}),
    ...(widgetType === 'promo-card'
      ? {
          featuredImage: { enabled: true, imageIndex: 0 },
        }
      : {}),
  };

  return normalizeMegaMenuTreeOrder([...baseItems, created]);
}

export type MegaMenuPresetId = 'auto-pages' | 'clean-flat' | 'editorial-hub';

export function applyMegaMenuPreset(
  presetId: MegaMenuPresetId,
  bp: WordPressThemeBlueprint,
): MegaMenuConfig {
  if (presetId === 'clean-flat') {
    const pages = getAvailableSitePages(bp);
    return {
      enabled: true,
      triggerMode: 'hover-click',
      mobileBreakpointPx: MEGA_MENU_DEFAULT_MOBILE_BREAKPOINT_PX,
      showWidgetsOnMobile: true,
      showPromoCardsOnMobile: true,
      items: pages.slice(0, MEGA_MENU_MAX_TOP_LEVEL).map((page, idx) => ({
        id: `mm-flat-${idx + 1}`,
        parentId: null,
        label: page.label,
        url: page.url,
        sourceType: 'page',
        pageKey: page.pageKey,
        isMegaMenu: false,
        columns: 3,
        panelWidth: 'container',
        icon: page.icon,
      })),
    };
  }

  if (presetId === 'editorial-hub') {
    const auto = buildDefaultMegaMenuFromBlueprint(bp);
    return {
      ...auto,
      items: auto.items.map((item) =>
        item.parentId === null && item.pageKey === 'blog'
          ? { ...item, isMegaMenu: true, columns: 3, panelWidth: 'container' }
          : item,
      ),
    };
  }

  return buildDefaultMegaMenuFromBlueprint(bp);
}

export interface MegaMenuTreeNode {
  item: MegaMenuItem;
  children: MegaMenuTreeNode[];
}

export function buildMegaMenuTree(items: MegaMenuItem[]): MegaMenuTreeNode[] {
  const ordered = normalizeMegaMenuTreeOrder(items);
  const nodeMap = new Map<string, MegaMenuTreeNode>();
  const roots: MegaMenuTreeNode[] = [];

  for (const item of ordered) {
    nodeMap.set(item.id, { item, children: [] });
  }
  for (const item of ordered) {
    const node = nodeMap.get(item.id)!;
    if (item.parentId && nodeMap.has(item.parentId)) {
      nodeMap.get(item.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}
