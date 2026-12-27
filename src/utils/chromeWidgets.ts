import type {
  CopyrightDateFormat,
  FooterWidgetColumn,
  FooterWidgetItem,
  FooterWidgetLink,
  FooterWidgetType,
  HeaderWidgetItem,
  HeaderWidgetType,
  HeaderWidgetZone,
  ThemeChromeConfig,
} from '../types/theme';

export interface HeaderWidgetMeta {
  type: HeaderWidgetType;
  name: string;
  shortDesc: string;
  defaultZone: HeaderWidgetZone;
  wpWidgetRole: string;
}

export interface FooterWidgetMeta {
  type: FooterWidgetType;
  name: string;
  shortDesc: string;
  wpWidgetRole: string;
}

export interface HeaderWidgetPreset {
  id: string;
  label: string;
  description: string;
  headerLayout: ThemeChromeConfig['headerLayout'];
  build: (navItems: string[]) => HeaderWidgetItem[];
}

export interface FooterWidgetPreset {
  id: string;
  label: string;
  description: string;
  footerColumns: 2 | 3 | 4;
  build: (navItems: string[]) => FooterWidgetItem[];
}

export const HEADER_WIDGET_ZONES: Array<{ id: HeaderWidgetZone; label: string }> = [
  { id: 'left', label: 'Left Zone' },
  { id: 'center', label: 'Center Zone' },
  { id: 'right', label: 'Right Zone' },
];

export const HEADER_WIDGET_CATALOG: HeaderWidgetMeta[] = [
  {
    type: 'brand',
    name: 'Site Logo & Brand',
    shortDesc: 'Uploaded logo or WordPress site title link',
    defaultZone: 'left',
    wpWidgetRole: 'Site Identity',
  },
  {
    type: 'nav-menu',
    name: 'Header Navigation',
    shortDesc: 'Renders your native WordPress navigation menu (wp_nav_menu) in the header zone',
    defaultZone: 'right',
    wpWidgetRole: 'Native wp_nav_menu',
  },
  {
    type: 'cta-button',
    name: 'Action CTA Button',
    shortDesc: 'Highlighted primary or outline call-to-action button',
    defaultZone: 'right',
    wpWidgetRole: 'Header CTA Widget',
  },
  {
    type: 'search',
    name: 'Site Search',
    shortDesc: 'Expandable search drawer toggle or inline search field',
    defaultZone: 'right',
    wpWidgetRole: 'WP Search Widget',
  },
  {
    type: 'cart',
    name: 'WooCommerce Cart',
    shortDesc: 'Live cart counter linked to WooCommerce checkout',
    defaultZone: 'right',
    wpWidgetRole: 'Woo Mini-Cart',
  },
  {
    type: 'dark-toggle',
    name: 'Light / Dark Toggle',
    shortDesc: 'Accessible visitor color mode switcher',
    defaultZone: 'right',
    wpWidgetRole: 'Theme Switcher',
  },
  {
    type: 'social-links',
    name: 'Social Links',
    shortDesc: 'Compact social profile links in the top navigation',
    defaultZone: 'right',
    wpWidgetRole: 'Social Icons',
  },
  {
    type: 'contact-info',
    name: 'Contact / Hours Note',
    shortDesc: 'Short email, phone, or studio availability label',
    defaultZone: 'left',
    wpWidgetRole: 'Text Widget',
  },
  {
    type: 'announcement',
    name: 'Announcement Notice',
    shortDesc: 'Compact promo or studio status notice widget inside a header zone',
    defaultZone: 'center',
    wpWidgetRole: 'Announcement Block Widget',
  },
  {
    type: 'custom-slot',
    name: 'WP Widget / Shortcode',
    shortDesc: 'Custom text or shortcode slot backed by a WP sidebar',
    defaultZone: 'right',
    wpWidgetRole: 'Shortcode / Sidebar',
  },
];

export const FOOTER_WIDGET_CATALOG: FooterWidgetMeta[] = [
  {
    type: 'brand-bio',
    name: 'Brand & About Bio',
    shortDesc: 'Site title, tagline, and studio overview copy',
    wpWidgetRole: 'Brand Summary',
  },
  {
    type: 'link-list',
    name: 'Navigation Link List',
    shortDesc: 'Structured column of editable site or legal links',
    wpWidgetRole: 'Navigation Menu Widget',
  },
  {
    type: 'newsletter',
    name: 'Newsletter Signup',
    shortDesc: 'Inline email capture form with button and helper copy',
    wpWidgetRole: 'Newsletter Widget',
  },
  {
    type: 'contact-card',
    name: 'Contact & Office Info',
    shortDesc: 'Email, phone number, and studio address block',
    wpWidgetRole: 'Contact Widget',
  },
  {
    type: 'social-links',
    name: 'Social Channels',
    shortDesc: 'Editable list of social network links',
    wpWidgetRole: 'Social Links Widget',
  },
  {
    type: 'cta-card',
    name: 'Call-to-Action Card',
    shortDesc: 'Framed conversion prompt with action button',
    wpWidgetRole: 'Promo CTA Widget',
  },
  {
    type: 'recent-posts',
    name: 'Recent Posts Feed',
    shortDesc: 'Dynamic WordPress recent posts query in the footer',
    wpWidgetRole: 'WP Recent Posts',
  },
  {
    type: 'copyright',
    name: 'Dynamic Copyright & Date',
    shortDesc: 'Shortcode-powered live year, date, and site copyright notice inside a footer column',
    wpWidgetRole: 'Block / Text Shortcode Widget',
  },
  {
    type: 'custom-widget',
    name: 'Custom Text / Shortcode',
    shortDesc: 'Custom note or WordPress shortcode output',
    wpWidgetRole: 'Shortcode / Custom HTML',
  },
];

export const COPYRIGHT_DATE_FORMATS: Array<{ value: CopyrightDateFormat; label: string; example: string }> = [
  { value: 'none', label: 'Year Only (Hide Full Date)', example: '2026' },
  { value: 'F j, Y', label: 'Long Date (F j, Y)', example: 'December 27, 2026' },
  { value: 'M j, Y', label: 'Short Month (M j, Y)', example: 'Dec 27, 2026' },
  { value: 'j F Y', label: 'Day First (j F Y)', example: '27 December 2026' },
  { value: 'Y-m-d', label: 'ISO Date (Y-m-d)', example: '2026-12-27' },
];

export const COPYRIGHT_SHORTCODE_TOKENS: Array<{ token: string; description: string }> = [
  { token: '[pf_year]', description: 'Current 4-digit year' },
  { token: '[pf_date]', description: 'Live formatted date' },
  { token: '[pf_site_name]', description: 'WordPress site title' },
  { token: '[pf_copyright]', description: 'Full © year + site name' },
];

const ALLOWED_COPYRIGHT_DATE_FORMATS = new Set<CopyrightDateFormat>([
  'none',
  'F j, Y',
  'Y-m-d',
  'M j, Y',
  'j F Y',
]);

const ALLOWED_HEADER_TYPES = new Set<HeaderWidgetType>(
  HEADER_WIDGET_CATALOG.map((item) => item.type),
);
const ALLOWED_FOOTER_TYPES = new Set<FooterWidgetType>(
  FOOTER_WIDGET_CATALOG.map((item) => item.type),
);
const ALLOWED_ZONES = new Set<HeaderWidgetZone>(['left', 'center', 'right']);

const MONTH_NAMES_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const MONTH_NAMES_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function formatDynamicDate(format: string, now: Date = new Date()): string {
  const year = String(now.getFullYear());
  const monthIdx = now.getMonth();
  const monthNum = String(monthIdx + 1).padStart(2, '0');
  const day = now.getDate();
  const dayPadded = String(day).padStart(2, '0');

  switch (format.trim()) {
    case 'Y-m-d':
      return `${year}-${monthNum}-${dayPadded}`;
    case 'M j, Y':
      return `${MONTH_NAMES_SHORT[monthIdx]} ${day}, ${year}`;
    case 'j F Y':
      return `${day} ${MONTH_NAMES_FULL[monthIdx]} ${year}`;
    case 'Y':
      return year;
    case 'F j, Y':
    default:
      return `${MONTH_NAMES_FULL[monthIdx]} ${day}, ${year}`;
  }
}

export function sanitizeStartYear(raw: string | undefined): string | undefined {
  const digits = (raw || '').replace(/[^0-9]/g, '').slice(0, 4);
  if (digits.length !== 4) return undefined;
  const parsed = Number(digits);
  if (!Number.isFinite(parsed) || parsed < 1900 || parsed > 2100) return undefined;
  return digits;
}

export function sanitizeCopyrightDateFormat(raw: string | undefined): CopyrightDateFormat {
  if (raw && ALLOWED_COPYRIGHT_DATE_FORMATS.has(raw as CopyrightDateFormat)) {
    return raw as CopyrightDateFormat;
  }
  return 'F j, Y';
}

export function formatCopyrightYearRange(startYear: string | undefined, currentYear: number): string {
  const clean = sanitizeStartYear(startYear);
  if (!clean) return String(currentYear);
  const start = Number(clean);
  if (start >= currentYear) return String(currentYear);
  return `${start}\u2013${currentYear}`;
}

/**
 * Evaluates PressForge dynamic copyright & date shortcodes ([pf_year], [pf_date],
 * [pf_site_name], [pf_copyright], and standard aliases [current_year], [current_date],
 * [site_name], [copyright]) for live Studio preview parity with WordPress PHP output.
 */
export function evaluateDynamicWidgetShortcodes(
  template: string,
  opts: {
    siteName: string;
    startYear?: string;
    dateFormat?: CopyrightDateFormat;
    now?: Date;
  },
): string {
  const now = opts.now ?? new Date();
  const currentYear = now.getFullYear();
  const activeDateFormat =
    opts.dateFormat && opts.dateFormat !== 'none' ? opts.dateFormat : 'F j, Y';
  const siteName = (opts.siteName || 'Site Name').trim();

  const source = (template || '© [pf_year] [pf_site_name]. All rights reserved.').trim();

  return source
    .replace(/\[(?:pf_year|current_year)\b[^\]]*\]/gi, (match) => {
      const startAttr = match.match(/start_year=["'](\d{4})["']/i)?.[1];
      return formatCopyrightYearRange(startAttr ?? opts.startYear, currentYear);
    })
    .replace(/\[(?:pf_date|current_date)\b([^\]]*)\]/gi, (_match, attrs: string) => {
      const fmtAttr = attrs?.match(/format=["']([^"']+)["']/i)?.[1];
      return formatDynamicDate(fmtAttr || activeDateFormat, now);
    })
    .replace(/\[(?:pf_site_name|site_name)\b[^\]]*\]/gi, () => siteName)
    .replace(/\[(?:pf_copyright|copyright)\b([^\]]*)\]/gi, (_match, attrs: string) => {
      const startAttr = attrs?.match(/start_year=["'](\d{4})["']/i)?.[1];
      const textAttr = attrs?.match(/text=["']([^"']*)["']/i)?.[1];
      const showDateAttr = attrs?.match(/show_date=["']([^"']+)["']/i)?.[1];
      const fmtAttr = attrs?.match(/date_format=["']([^"']+)["']/i)?.[1];
      const yr = formatCopyrightYearRange(startAttr ?? opts.startYear, currentYear);
      const suffix = textAttr !== undefined ? ` ${textAttr.trim()}` : ' All rights reserved.';
      const dateSegment =
        showDateAttr === 'true'
          ? ` · ${formatDynamicDate(fmtAttr || activeDateFormat, now)}`
          : '';
      return `© ${yr} ${siteName}.${suffix}${dateSegment}`.replace(/\.\s*\./g, '.').trim();
    });
}

/**
 * Builds the canonical WordPress shortcode template stored in a seeded Block widget
 * for a Dynamic Copyright & Date footer widget.
 */
export function buildCopyrightShortcodeTemplate(widget: FooterWidgetItem): {
  primaryLine: string;
  dateLine: string;
} {
  const start = sanitizeStartYear(widget.startYear);
  const yearToken = start ? `[pf_year start_year="${start}"]` : '[pf_year]';
  let primaryLine = (widget.text || '© [pf_year] [pf_site_name]. All rights reserved.').trim();
  if (start && primaryLine.includes('[pf_year]') && !primaryLine.includes('start_year=')) {
    primaryLine = primaryLine.replace(/\[pf_year\]/g, yearToken);
  }
  const fmt = sanitizeCopyrightDateFormat(widget.dateFormat);
  const hasInlineDate = /\[(?:pf_date|current_date)\b/i.test(primaryLine);
  const dateLine =
    fmt !== 'none' && !hasInlineDate ? `[pf_date format="${fmt}"]` : '';

  return { primaryLine, dateLine };
}

export function sanitizeWidgetUrl(raw: string | undefined, fallback = '#contact'): string {
  const trimmed = (raw || '').trim().slice(0, 180);
  if (!trimmed) return fallback;
  if (
    trimmed.startsWith('#') ||
    trimmed.startsWith('/') ||
    /^https?:\/\//i.test(trimmed) ||
    /^mailto:/i.test(trimmed) ||
    /^tel:/i.test(trimmed)
  ) {
    return trimmed;
  }
  return fallback;
}

function sanitizeShortText(raw: string | undefined, fallback: string, maxLen: number): string {
  const cleaned = (raw || '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
  return cleaned || fallback;
}

function sanitizeWidgetId(raw: string | undefined, fallback: string): string {
  const cleaned = (raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 36);
  return cleaned || fallback;
}

function createUniqueWidgetId(prefix: string, existingIds: Set<string>): string {
  let idx = existingIds.size + 1;
  let candidate = `${prefix}-${idx}`;
  while (existingIds.has(candidate)) {
    idx += 1;
    candidate = `${prefix}-${idx}`;
  }
  return candidate;
}

export function buildDefaultHeaderWidgets(
  chrome: Pick<
    ThemeChromeConfig,
    'headerLayout' | 'showHeaderSearch' | 'showHeaderCart' | 'showHeaderDarkToggle'
  >,
  navItems: string[] = ['Home', 'Blog', 'Contact Us'],
  includeDarkToggle = Boolean(chrome.showHeaderDarkToggle),
): HeaderWidgetItem[] {
  const brandZone: HeaderWidgetZone =
    chrome.headerLayout === 'center' || chrome.headerLayout === 'split' ? 'center' : 'left';
  const navZone: HeaderWidgetZone =
    chrome.headerLayout === 'split'
      ? 'left'
      : chrome.headerLayout === 'center'
        ? 'center'
        : 'right';

  const widgets: HeaderWidgetItem[] = [
    {
      id: 'hdr-brand',
      type: 'brand',
      zone: brandZone,
      enabled: true,
    },
    {
      id: 'hdr-nav-menu',
      type: 'nav-menu',
      zone: navZone,
      enabled: true,
      styleVariant: 'inline',
      items: navItems.slice(0, 5),
    },
  ];

  if (chrome.showHeaderSearch) {
    widgets.push({
      id: 'hdr-search',
      type: 'search',
      zone: 'right',
      enabled: true,
      label: 'Search',
      placeholder: 'Search site...',
      styleVariant: 'outline',
    });
  }

  if (chrome.showHeaderCart) {
    widgets.push({
      id: 'hdr-cart',
      type: 'cart',
      zone: 'right',
      enabled: true,
      label: 'Cart',
    });
  }

  if (includeDarkToggle) {
    widgets.push({
      id: 'hdr-dark-toggle',
      type: 'dark-toggle',
      zone: 'right',
      enabled: true,
    });
  }

  return widgets;
}

export function buildDefaultFooterWidgets(
  chrome: Pick<ThemeChromeConfig, 'footerColumns' | 'showFooterNewsletter'>,
  navItems: string[] = ['Home', 'Blog', 'Contact Us'],
): FooterWidgetItem[] {
  const navLinks: FooterWidgetLink[] = navItems.slice(0, 4).map((label) => ({
    label,
    url: `#${label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'section'}`,
  }));

  const widgets: FooterWidgetItem[] = [
    {
      id: 'ftr-brand-bio',
      type: 'brand-bio',
      column: 1,
      enabled: true,
      title: 'About',
    },
    {
      id: 'ftr-copyright',
      type: 'copyright',
      column: 1,
      enabled: true,
      title: 'Copyright & Date',
      text: '© [pf_year] [pf_site_name]. All rights reserved.',
      dateFormat: 'F j, Y',
    },
    {
      id: 'ftr-explore',
      type: 'link-list',
      column: 2,
      enabled: true,
      title: 'Explore',
      links: navLinks,
    },
  ];

  if (chrome.footerColumns >= 3) {
    widgets.push({
      id: 'ftr-resources',
      type: 'link-list',
      column: 3,
      enabled: true,
      title: 'Resources',
      links: [
        { label: 'Documentation', url: '#showcase' },
        { label: 'Case Studies', url: '#showcase' },
        { label: 'Support', url: '#contact' },
        { label: 'Privacy Policy', url: '#privacy' },
      ],
    });
  }

  if (chrome.footerColumns >= 4) {
    widgets.push({
      id: 'ftr-contact',
      type: 'contact-card',
      column: 4,
      enabled: true,
      title: 'Studio Contact',
      email: 'hello@studio.example',
      phone: '+1 (555) 234-8900',
      address: 'Copenhagen & Remote Worldwide',
    });
  }

  if (chrome.showFooterNewsletter) {
    const targetCol: FooterWidgetColumn =
      chrome.footerColumns === 2 ? 2 : chrome.footerColumns === 3 ? 3 : 4;
    widgets.push({
      id: 'ftr-newsletter',
      type: 'newsletter',
      column: targetCol,
      enabled: true,
      title: 'Stay in the Loop',
      text: 'Seasonal notes and releases delivered once a month.',
      placeholder: 'Subscribe for updates...',
      buttonLabel: 'Subscribe',
    });
  }

  return widgets;
}

export function sanitizeHeaderWidgets(
  raw: HeaderWidgetItem[] | undefined,
  fallbackChrome: Pick<
    ThemeChromeConfig,
    'headerLayout' | 'showHeaderSearch' | 'showHeaderCart' | 'showHeaderDarkToggle'
  >,
  navItems: string[] = ['Home', 'Blog', 'Contact Us'],
): HeaderWidgetItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return buildDefaultHeaderWidgets(
      fallbackChrome,
      navItems,
      Boolean(fallbackChrome.showHeaderDarkToggle),
    );
  }

  const seen = new Set<string>();
  const cleaned: HeaderWidgetItem[] = [];

  for (let i = 0; i < raw.length && cleaned.length < 10; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    if (!ALLOWED_HEADER_TYPES.has(item.type)) continue;

    const baseId = sanitizeWidgetId(item.id, `hdr-${item.type}-${i + 1}`);
    const id = seen.has(baseId) ? createUniqueWidgetId(`hdr-${item.type}`, seen) : baseId;
    seen.add(id);

    const meta = HEADER_WIDGET_CATALOG.find((m) => m.type === item.type)!;
    const zone: HeaderWidgetZone = ALLOWED_ZONES.has(item.zone) ? item.zone : meta.defaultZone;
    const styleVariant =
      item.styleVariant === 'primary' ||
      item.styleVariant === 'outline' ||
      item.styleVariant === 'inline' ||
      item.styleVariant === 'underline'
        ? item.styleVariant
        : item.type === 'cta-button'
          ? 'primary'
          : item.type === 'nav-menu'
            ? 'inline'
            : 'outline';

    const cleanItems = Array.isArray(item.items)
      ? item.items
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          .map((x) => sanitizeShortText(x, 'Link', 28))
          .slice(0, 6)
      : undefined;

    cleaned.push({
      id,
      type: item.type,
      zone,
      enabled: typeof item.enabled === 'boolean' ? item.enabled : true,
      label: item.label ? sanitizeShortText(item.label, meta.name, 48) : undefined,
      url: item.url ? sanitizeWidgetUrl(item.url, '#contact') : undefined,
      placeholder: item.placeholder
        ? sanitizeShortText(item.placeholder, 'Search site...', 48)
        : undefined,
      styleVariant,
      items: cleanItems,
      shortcode: item.shortcode
        ? sanitizeShortText(item.shortcode, '', 80)
        : undefined,
    });
  }

  return cleaned.length > 0
    ? cleaned
    : buildDefaultHeaderWidgets(fallbackChrome, navItems, Boolean(fallbackChrome.showHeaderDarkToggle));
}

export function sanitizeFooterWidgets(
  raw: FooterWidgetItem[] | undefined,
  footerColumns: 2 | 3 | 4,
  showFooterNewsletter: boolean,
  navItems: string[] = ['Home', 'Blog', 'Contact Us'],
): FooterWidgetItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return buildDefaultFooterWidgets({ footerColumns, showFooterNewsletter }, navItems);
  }

  const seen = new Set<string>();
  const cleaned: FooterWidgetItem[] = [];

  for (let i = 0; i < raw.length && cleaned.length < 12; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    if (!ALLOWED_FOOTER_TYPES.has(item.type)) continue;

    const baseId = sanitizeWidgetId(item.id, `ftr-${item.type}-${i + 1}`);
    const id = seen.has(baseId) ? createUniqueWidgetId(`ftr-${item.type}`, seen) : baseId;
    seen.add(id);

    const rawCol = Number(item.column);
    const clampedCol = Math.min(footerColumns, Math.max(1, Number.isFinite(rawCol) ? Math.round(rawCol) : 1)) as FooterWidgetColumn;
    const meta = FOOTER_WIDGET_CATALOG.find((m) => m.type === item.type)!;

    const links = Array.isArray(item.links)
      ? item.links
          .filter((l) => l && typeof l.label === 'string' && l.label.trim().length > 0)
          .slice(0, 8)
          .map((l) => ({
            label: sanitizeShortText(l.label, 'Link', 36),
            url: sanitizeWidgetUrl(l.url, '#preview-top'),
          }))
      : undefined;

    const socialChannels = Array.isArray(item.socialChannels)
      ? item.socialChannels
          .filter((ch): ch is string => typeof ch === 'string' && ch.trim().length > 0)
          .map((ch) => sanitizeShortText(ch, 'Social', 24))
          .slice(0, 6)
      : undefined;

    const postCount =
      typeof item.postCount === 'number' && Number.isFinite(item.postCount)
        ? Math.min(5, Math.max(1, Math.round(item.postCount)))
        : undefined;

    cleaned.push({
      id,
      type: item.type,
      column: clampedCol,
      enabled: typeof item.enabled === 'boolean' ? item.enabled : true,
      title: sanitizeShortText(item.title, meta.name, 48),
      text: item.text ? sanitizeShortText(item.text, '', 180) : undefined,
      links,
      buttonLabel: item.buttonLabel ? sanitizeShortText(item.buttonLabel, 'Learn More', 32) : undefined,
      buttonUrl: item.buttonUrl ? sanitizeWidgetUrl(item.buttonUrl, '#contact') : undefined,
      placeholder: item.placeholder ? sanitizeShortText(item.placeholder, 'Email address...', 48) : undefined,
      email: item.email ? sanitizeShortText(item.email, '', 80) : undefined,
      phone: item.phone ? sanitizeShortText(item.phone, '', 40) : undefined,
      address: item.address ? sanitizeShortText(item.address, '', 120) : undefined,
      socialChannels,
      postCount,
      startYear: sanitizeStartYear(item.startYear),
      dateFormat: item.type === 'copyright' ? sanitizeCopyrightDateFormat(item.dateFormat) : undefined,
      shortcode: item.shortcode ? sanitizeShortText(item.shortcode, '', 80) : undefined,
    });
  }

  return cleaned.length > 0
    ? cleaned
    : buildDefaultFooterWidgets({ footerColumns, showFooterNewsletter }, navItems);
}

export function createHeaderWidget(
  type: HeaderWidgetType,
  zone: HeaderWidgetZone,
  existingWidgets: HeaderWidgetItem[],
  navItems: string[] = ['Home', 'Blog', 'Contact Us'],
): HeaderWidgetItem {
  const existingIds = new Set(existingWidgets.map((w) => w.id));
  const id = createUniqueWidgetId(`hdr-${type}`, existingIds);

  switch (type) {
    case 'brand':
      return { id, type, zone, enabled: true };
    case 'nav-menu':
      return {
        id,
        type,
        zone,
        enabled: true,
        styleVariant: 'inline',
        items: navItems.slice(0, 5),
      };
    case 'cta-button':
      return {
        id,
        type,
        zone,
        enabled: true,
        label: 'Get Started',
        url: '#contact',
        styleVariant: 'primary',
      };
    case 'search':
      return {
        id,
        type,
        zone,
        enabled: true,
        label: 'Search',
        placeholder: 'Search site...',
        styleVariant: 'outline',
      };
    case 'cart':
      return { id, type, zone, enabled: true, label: 'Cart' };
    case 'dark-toggle':
      return { id, type, zone, enabled: true };
    case 'social-links':
      return {
        id,
        type,
        zone,
        enabled: true,
        items: ['Instagram', 'LinkedIn', 'X'],
      };
    case 'contact-info':
      return {
        id,
        type,
        zone,
        enabled: true,
        label: 'hello@studio.example',
        url: 'mailto:hello@studio.example',
      };
    case 'announcement':
      return {
        id,
        type,
        zone,
        enabled: true,
        label: 'Now booking new projects · [pf_date format="M j, Y"]',
        url: '#contact',
      };
    case 'custom-slot':
      return {
        id,
        type,
        zone,
        enabled: true,
        label: 'Open 9am–6pm CET',
        shortcode: '',
      };
  }
}

export function createFooterWidget(
  type: FooterWidgetType,
  column: FooterWidgetColumn,
  existingWidgets: FooterWidgetItem[],
  navItems: string[] = ['Home', 'Blog', 'Contact Us'],
): FooterWidgetItem {
  const existingIds = new Set(existingWidgets.map((w) => w.id));
  const id = createUniqueWidgetId(`ftr-${type}`, existingIds);

  switch (type) {
    case 'brand-bio':
      return {
        id,
        type,
        column,
        enabled: true,
        title: 'About',
      };
    case 'link-list':
      return {
        id,
        type,
        column,
        enabled: true,
        title: 'Quick Links',
        links: navItems.slice(0, 4).map((label) => ({
          label,
          url: `#${label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'section'}`,
        })),
      };
    case 'newsletter':
      return {
        id,
        type,
        column,
        enabled: true,
        title: 'Newsletter',
        text: 'Monthly dispatches, new releases, and studio notes.',
        placeholder: 'Enter your email...',
        buttonLabel: 'Subscribe',
      };
    case 'contact-card':
      return {
        id,
        type,
        column,
        enabled: true,
        title: 'Contact',
        email: 'hello@studio.example',
        phone: '+1 (555) 234-8900',
        address: '142 Harbor Way, Suite 4B',
      };
    case 'social-links':
      return {
        id,
        type,
        column,
        enabled: true,
        title: 'Follow Us',
        socialChannels: ['Instagram', 'LinkedIn', 'YouTube', 'X'],
      };
    case 'cta-card':
      return {
        id,
        type,
        column,
        enabled: true,
        title: 'Start a Project',
        text: 'Ready to collaborate? Share your brief for a tailored quote.',
        buttonLabel: 'Book Consultation',
        buttonUrl: '#contact',
      };
    case 'recent-posts':
      return {
        id,
        type,
        column,
        enabled: true,
        title: 'Latest Posts',
        postCount: 3,
      };
    case 'copyright':
      return {
        id,
        type,
        column,
        enabled: true,
        title: 'Copyright & Date',
        text: '© [pf_year] [pf_site_name]. All rights reserved.',
        dateFormat: 'F j, Y',
      };
    case 'custom-widget':
      return {
        id,
        type,
        column,
        enabled: true,
        title: 'Studio Hours',
        text: 'Monday – Friday, 9:00 AM to 6:00 PM · Closed Weekends.',
        shortcode: '',
      };
  }
}

export function reorderHeaderWidgetInZone(
  widgets: HeaderWidgetItem[],
  widgetId: string,
  direction: 'up' | 'down',
): HeaderWidgetItem[] {
  const target = widgets.find((w) => w.id === widgetId);
  if (!target) return widgets;

  const zoneIndices: number[] = [];
  widgets.forEach((w, idx) => {
    if (w.zone === target.zone) zoneIndices.push(idx);
  });

  const posInZone = zoneIndices.findIndex((idx) => widgets[idx].id === widgetId);
  const swapPos = direction === 'up' ? posInZone - 1 : posInZone + 1;
  if (posInZone === -1 || swapPos < 0 || swapPos >= zoneIndices.length) return widgets;

  const next = [...widgets];
  const a = zoneIndices[posInZone];
  const b = zoneIndices[swapPos];
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}

export function moveHeaderWidgetToZone(
  widgets: HeaderWidgetItem[],
  widgetId: string,
  targetZone: HeaderWidgetZone,
): HeaderWidgetItem[] {
  return widgets.map((w) => (w.id === widgetId ? { ...w, zone: targetZone } : w));
}

export function reorderFooterWidgetInColumn(
  widgets: FooterWidgetItem[],
  widgetId: string,
  direction: 'up' | 'down',
): FooterWidgetItem[] {
  const target = widgets.find((w) => w.id === widgetId);
  if (!target) return widgets;

  const colIndices: number[] = [];
  widgets.forEach((w, idx) => {
    if (w.column === target.column) colIndices.push(idx);
  });

  const posInCol = colIndices.findIndex((idx) => widgets[idx].id === widgetId);
  const swapPos = direction === 'up' ? posInCol - 1 : posInCol + 1;
  if (posInCol === -1 || swapPos < 0 || swapPos >= colIndices.length) return widgets;

  const next = [...widgets];
  const a = colIndices[posInCol];
  const b = colIndices[swapPos];
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}

export function moveFooterWidgetToColumn(
  widgets: FooterWidgetItem[],
  widgetId: string,
  targetColumn: FooterWidgetColumn,
): FooterWidgetItem[] {
  return widgets.map((w) => (w.id === widgetId ? { ...w, column: targetColumn } : w));
}

export function clampFooterWidgetsToColumns(
  widgets: FooterWidgetItem[],
  footerColumns: 2 | 3 | 4,
): FooterWidgetItem[] {
  return widgets.map((w) =>
    w.column > footerColumns ? { ...w, column: footerColumns as FooterWidgetColumn } : w,
  );
}

/**
 * Resolves effective header widgets from ThemeChromeConfig, automatically honoring
 * legacy boolean toggles if custom headerWidgets haven't been saved yet.
 */
export function resolveEffectiveHeaderWidgets(
  chrome: ThemeChromeConfig,
  navItems: string[],
  darkModeEnabled: boolean,
): HeaderWidgetItem[] {
  if (chrome.headerWidgets && chrome.headerWidgets.length > 0) {
    return chrome.headerWidgets.filter((w) => w.enabled);
  }
  const showDarkBtn = darkModeEnabled && Boolean(chrome.showHeaderDarkToggle);
  return buildDefaultHeaderWidgets(chrome, navItems, showDarkBtn).filter((w) => w.enabled);
}

/**
 * Resolves effective footer widgets from ThemeChromeConfig, automatically honoring
 * legacy footerColumns & showFooterNewsletter if custom footerWidgets haven't been saved yet.
 */
export function resolveEffectiveFooterWidgets(
  chrome: ThemeChromeConfig,
  navItems: string[],
): FooterWidgetItem[] {
  if (chrome.footerWidgets && chrome.footerWidgets.length > 0) {
    return clampFooterWidgetsToColumns(chrome.footerWidgets, chrome.footerColumns).filter(
      (w) => w.enabled,
    );
  }
  return buildDefaultFooterWidgets(chrome, navItems).filter((w) => w.enabled);
}

/**
 * Keeps legacy chrome boolean flags synchronized when widgets are edited
 * so existing toggles and checks stay consistent.
 */
export function syncChromeFlagsWithWidgets(chrome: ThemeChromeConfig): ThemeChromeConfig {
  const next = { ...chrome };
  if (chrome.headerWidgets && chrome.headerWidgets.length > 0) {
    next.showHeaderSearch = chrome.headerWidgets.some((w) => w.enabled && w.type === 'search');
    next.showHeaderCart = chrome.headerWidgets.some((w) => w.enabled && w.type === 'cart');
    next.showHeaderDarkToggle = chrome.headerWidgets.some(
      (w) => w.enabled && w.type === 'dark-toggle',
    );
  }
  if (chrome.footerWidgets && chrome.footerWidgets.length > 0) {
    next.showFooterNewsletter = chrome.footerWidgets.some(
      (w) => w.enabled && w.type === 'newsletter',
    );
  }
  return next;
}

/**
 * Updates legacy chrome flags (Header Search, Woo Cart, Dark Mode Button, Footer Newsletter, Footer Columns)
 * while keeping any customized headerWidgets or footerWidgets synchronized.
 */
export function updateChromeWithWidgetSync(
  chrome: ThemeChromeConfig,
  patch: Partial<
    Pick<
      ThemeChromeConfig,
      | 'showHeaderSearch'
      | 'showHeaderCart'
      | 'showHeaderDarkToggle'
      | 'showFooterNewsletter'
      | 'footerColumns'
    >
  >,
  navItems: string[] = ['Home', 'Blog', 'Contact Us'],
): ThemeChromeConfig {
  let next: ThemeChromeConfig = { ...chrome, ...patch };

  if (next.headerWidgets && next.headerWidgets.length > 0) {
    let hdr = [...next.headerWidgets];
    if (typeof patch.showHeaderSearch === 'boolean') {
      const hasSearch = hdr.some((w) => w.type === 'search');
      if (patch.showHeaderSearch) {
        hdr = hasSearch
          ? hdr.map((w) => (w.type === 'search' ? { ...w, enabled: true } : w))
          : [...hdr, createHeaderWidget('search', 'right', hdr, navItems)];
      } else {
        hdr = hdr.map((w) => (w.type === 'search' ? { ...w, enabled: false } : w));
      }
    }
    if (typeof patch.showHeaderCart === 'boolean') {
      const hasCart = hdr.some((w) => w.type === 'cart');
      if (patch.showHeaderCart) {
        hdr = hasCart
          ? hdr.map((w) => (w.type === 'cart' ? { ...w, enabled: true } : w))
          : [...hdr, createHeaderWidget('cart', 'right', hdr, navItems)];
      } else {
        hdr = hdr.map((w) => (w.type === 'cart' ? { ...w, enabled: false } : w));
      }
    }
    if (typeof patch.showHeaderDarkToggle === 'boolean') {
      const hasDark = hdr.some((w) => w.type === 'dark-toggle');
      if (patch.showHeaderDarkToggle) {
        hdr = hasDark
          ? hdr.map((w) => (w.type === 'dark-toggle' ? { ...w, enabled: true } : w))
          : [...hdr, createHeaderWidget('dark-toggle', 'right', hdr, navItems)];
      } else {
        hdr = hdr.map((w) => (w.type === 'dark-toggle' ? { ...w, enabled: false } : w));
      }
    }
    next = { ...next, headerWidgets: hdr };
  }

  if (next.footerWidgets && next.footerWidgets.length > 0) {
    let ftr = clampFooterWidgetsToColumns(next.footerWidgets, next.footerColumns);
    if (typeof patch.showFooterNewsletter === 'boolean') {
      const hasNewsletter = ftr.some((w) => w.type === 'newsletter');
      if (patch.showFooterNewsletter) {
        ftr = hasNewsletter
          ? ftr.map((w) => (w.type === 'newsletter' ? { ...w, enabled: true } : w))
          : [
              ...ftr,
              createFooterWidget('newsletter', next.footerColumns as FooterWidgetColumn, ftr, navItems),
            ];
      } else {
        ftr = ftr.map((w) => (w.type === 'newsletter' ? { ...w, enabled: false } : w));
      }
    }
    next = { ...next, footerWidgets: ftr };
  }

  return next;
}

export const HEADER_WIDGET_PRESETS: HeaderWidgetPreset[] = [
  {
    id: 'classic-studio',
    label: 'Classic Studio',
    description: 'Brand left, right-aligned native WordPress navigation menu (clean default)',
    headerLayout: 'left',
    build: (navItems) => [
      { id: 'hdr-brand', type: 'brand', zone: 'left', enabled: true },
      { id: 'hdr-nav-menu', type: 'nav-menu', zone: 'right', enabled: true, styleVariant: 'inline', items: navItems.slice(0, 5) },
    ],
  },
  {
    id: 'saas-conversion',
    label: 'SaaS Conversion',
    description: 'Brand left, navigation menu + CTA button aligned right',
    headerLayout: 'left',
    build: (navItems) => [
      { id: 'hdr-brand', type: 'brand', zone: 'left', enabled: true },
      { id: 'hdr-nav-menu', type: 'nav-menu', zone: 'right', enabled: true, styleVariant: 'underline', items: navItems.slice(0, 5) },
      { id: 'hdr-cta', type: 'cta-button', zone: 'right', enabled: true, label: 'Book Demo', url: '#contact', styleVariant: 'primary' },
    ],
  },
  {
    id: 'editorial-masthead',
    label: 'Editorial Masthead',
    description: 'Navigation left, centered brand, search & subscribe CTA right',
    headerLayout: 'split',
    build: (navItems) => [
      { id: 'hdr-nav-menu', type: 'nav-menu', zone: 'left', enabled: true, styleVariant: 'inline', items: navItems.slice(0, 4) },
      { id: 'hdr-brand', type: 'brand', zone: 'center', enabled: true },
      { id: 'hdr-search', type: 'search', zone: 'right', enabled: true, label: 'Search', placeholder: 'Search stories...', styleVariant: 'outline' },
      { id: 'hdr-cta', type: 'cta-button', zone: 'right', enabled: true, label: 'Subscribe', url: '#contact', styleVariant: 'outline' },
    ],
  },
  {
    id: 'commerce-bar',
    label: 'Storefront Bar',
    description: 'Brand left, menu center, inline search + cart + dark mode right',
    headerLayout: 'left',
    build: (navItems) => [
      { id: 'hdr-brand', type: 'brand', zone: 'left', enabled: true },
      { id: 'hdr-nav-menu', type: 'nav-menu', zone: 'center', enabled: true, styleVariant: 'inline', items: navItems.slice(0, 5) },
      { id: 'hdr-search', type: 'search', zone: 'right', enabled: true, label: 'Search', placeholder: 'Search products...', styleVariant: 'inline' },
      { id: 'hdr-cart', type: 'cart', zone: 'right', enabled: true, label: 'Cart' },
      { id: 'hdr-dark-toggle', type: 'dark-toggle', zone: 'right', enabled: true },
    ],
  },
];

export const FOOTER_WIDGET_PRESETS: FooterWidgetPreset[] = [
  {
    id: 'studio-3col',
    label: 'Studio 3-Col',
    description: 'Brand, dynamic copyright & date, links, and newsletter widget',
    footerColumns: 3,
    build: (navItems) => [
      { id: 'ftr-brand-bio', type: 'brand-bio', column: 1, enabled: true, title: 'About' },
      { id: 'ftr-social', type: 'social-links', column: 1, enabled: true, title: 'Connect', socialChannels: ['Instagram', 'LinkedIn', 'X'] },
      {
        id: 'ftr-copyright',
        type: 'copyright',
        column: 1,
        enabled: true,
        title: 'Copyright & Date',
        text: '© [pf_year] [pf_site_name]. All rights reserved.',
        dateFormat: 'F j, Y',
      },
      {
        id: 'ftr-explore',
        type: 'link-list',
        column: 2,
        enabled: true,
        title: 'Explore',
        links: navItems.slice(0, 4).map((label) => ({
          label,
          url: `#${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        })),
      },
      {
        id: 'ftr-newsletter',
        type: 'newsletter',
        column: 3,
        enabled: true,
        title: 'Studio Dispatch',
        text: 'Monthly essays and project updates—zero spam.',
        placeholder: 'you@studio.example',
        buttonLabel: 'Subscribe',
      },
    ],
  },
  {
    id: 'agency-4col',
    label: 'Agency 4-Col',
    description: 'Brand bio, dynamic copyright, links, contact card, and CTA box',
    footerColumns: 4,
    build: (navItems) => [
      { id: 'ftr-brand-bio', type: 'brand-bio', column: 1, enabled: true, title: 'About' },
      {
        id: 'ftr-copyright',
        type: 'copyright',
        column: 1,
        enabled: true,
        title: 'Copyright & Date',
        text: '© [pf_year] [pf_site_name]. All rights reserved.',
        dateFormat: 'F j, Y',
      },
      {
        id: 'ftr-explore',
        type: 'link-list',
        column: 2,
        enabled: true,
        title: 'Navigation',
        links: navItems.slice(0, 4).map((label) => ({
          label,
          url: `#${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        })),
      },
      {
        id: 'ftr-contact',
        type: 'contact-card',
        column: 3,
        enabled: true,
        title: 'Contact Office',
        email: 'hello@studio.example',
        phone: '+1 (555) 234-8900',
        address: '142 Harbor Way, Copenhagen',
      },
      {
        id: 'ftr-cta',
        type: 'cta-card',
        column: 4,
        enabled: true,
        title: 'Start a Project',
        text: 'Tell us about your scope and launch window.',
        buttonLabel: 'Book Consultation',
        buttonUrl: '#contact',
      },
    ],
  },
  {
    id: 'editorial-4col',
    label: 'Magazine 4-Col',
    description: 'Brand bio, dynamic copyright & date, recent posts, links, newsletter',
    footerColumns: 4,
    build: (navItems) => [
      { id: 'ftr-brand-bio', type: 'brand-bio', column: 1, enabled: true, title: 'Masthead' },
      {
        id: 'ftr-copyright',
        type: 'copyright',
        column: 1,
        enabled: true,
        title: 'Edition & Copyright',
        text: '© [pf_year] [pf_site_name].',
        dateFormat: 'F j, Y',
      },
      { id: 'ftr-recent', type: 'recent-posts', column: 2, enabled: true, title: 'Recent Stories', postCount: 3 },
      {
        id: 'ftr-explore',
        type: 'link-list',
        column: 3,
        enabled: true,
        title: 'Sections',
        links: navItems.slice(0, 4).map((label) => ({
          label,
          url: `#${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        })),
      },
      {
        id: 'ftr-newsletter',
        type: 'newsletter',
        column: 4,
        enabled: true,
        title: 'Weekly Edition',
        text: 'Every Sunday morning in your inbox.',
        placeholder: 'reader@press.example',
        buttonLabel: 'Join Free',
      },
    ],
  },
  {
    id: 'minimal-2col',
    label: 'Minimal 2-Col',
    description: 'Compact brand bio, dynamic copyright, links, and social channels',
    footerColumns: 2,
    build: (navItems) => [
      { id: 'ftr-brand-bio', type: 'brand-bio', column: 1, enabled: true, title: 'Studio' },
      {
        id: 'ftr-copyright',
        type: 'copyright',
        column: 1,
        enabled: true,
        title: 'Copyright & Date',
        text: '© [pf_year] [pf_site_name]. All rights reserved.',
        dateFormat: 'M j, Y',
      },
      {
        id: 'ftr-explore',
        type: 'link-list',
        column: 2,
        enabled: true,
        title: 'Index',
        links: navItems.slice(0, 4).map((label) => ({
          label,
          url: `#${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        })),
      },
      { id: 'ftr-social', type: 'social-links', column: 2, enabled: true, title: 'Social', socialChannels: ['Instagram', 'LinkedIn'] },
    ],
  },
];
