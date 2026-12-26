export const APP_VERSION = '1.10.5';

export type BuilderMode = 'wizard' | 'upgrade' | 'advanced-ai';

export type WizardSiteType = 'business' | 'store' | 'academy' | 'blog' | 'portfolio';

export interface StreamProgressState {
  active: boolean;
  kind: 'generate' | 'refine';
  stageLabel: string;
  completedFields: string[];
}

export type LayoutStyle =
  | 'editorial-grid'
  | 'asymmetric-split'
  | 'minimal-studio'
  | 'magazine-hub';

export type PreviewViewport = 'desktop' | 'tablet' | 'mobile';

export type PreviewPage = 'home' | 'blog' | 'contact' | 'shop' | 'course';

export type PreviewColorMode = 'light' | 'dark';

export type HeaderLayout = 'left' | 'center' | 'split';

export type HeaderBehavior = 'standard' | 'sticky' | 'transparent';

export type HeaderScrollBehavior = 'none' | 'shrink' | 'hide-on-scroll';

export type LogoDisplayMode = 'logo-or-placeholder' | 'text-only';

export interface HeaderHideOnScrollConfig {
  announcementBar: boolean;
  secondaryRows: boolean;
  utilities: boolean;
  logo: boolean;
}

export type DarkModeStrategy = 'off' | 'auto' | 'default-dark';

export type HeaderWidgetZone = 'left' | 'center' | 'right';

export type HeaderWidgetType =
  | 'brand'
  | 'nav-menu'
  | 'cta-button'
  | 'search'
  | 'cart'
  | 'dark-toggle'
  | 'social-links'
  | 'contact-info'
  | 'custom-slot';

export interface HeaderWidgetItem {
  id: string;
  type: HeaderWidgetType;
  zone: HeaderWidgetZone;
  enabled: boolean;
  label?: string;
  url?: string;
  placeholder?: string;
  styleVariant?: 'primary' | 'outline' | 'inline' | 'underline';
  items?: string[];
  shortcode?: string;
}

export type FooterWidgetColumn = 1 | 2 | 3 | 4;

export type FooterWidgetType =
  | 'brand-bio'
  | 'link-list'
  | 'newsletter'
  | 'contact-card'
  | 'social-links'
  | 'cta-card'
  | 'recent-posts'
  | 'custom-widget';

export interface FooterWidgetLink {
  label: string;
  url: string;
}

export interface FooterWidgetItem {
  id: string;
  type: FooterWidgetType;
  column: FooterWidgetColumn;
  enabled: boolean;
  title: string;
  text?: string;
  links?: FooterWidgetLink[];
  buttonLabel?: string;
  buttonUrl?: string;
  placeholder?: string;
  email?: string;
  phone?: string;
  address?: string;
  socialChannels?: string[];
  postCount?: number;
  shortcode?: string;
}

export type MegaMenuTriggerMode = 'hover-click' | 'click';

export type MegaMenuPanelWidth = 'container' | 'full' | 'auto';

export type MegaMenuItemSourceType = 'page' | 'custom' | 'widget';

export type MegaMenuIconKey =
  | 'none'
  | 'home'
  | 'compass'
  | 'layers'
  | 'shopping-bag'
  | 'tag'
  | 'graduation-cap'
  | 'book-open'
  | 'file-text'
  | 'mail'
  | 'sparkles'
  | 'star'
  | 'grid'
  | 'users'
  | 'briefcase'
  | 'award'
  | 'zap'
  | 'shield'
  | 'globe'
  | 'phone';

export type MegaMenuWidgetType =
  | 'none'
  | 'search'
  | 'newsletter'
  | 'recent-posts'
  | 'promo-card'
  | 'contact-info'
  | 'cta-card'
  | 'wp-widget-area';

export type MegaMenuWidgetAreaSlot =
  | 'mega-menu-1'
  | 'mega-menu-2'
  | 'mega-menu-3'
  | 'mega-menu-4';

export interface MegaMenuPromoCardConfig {
  enabled: boolean;
  eyebrow: string;
  title: string;
  description: string;
  ctaLabel: string;
  ctaUrl: string;
  imageIndex: number;
  imageUrl?: string;
}

export interface MegaMenuFeaturedImageConfig {
  enabled: boolean;
  imageIndex: number;
  imageUrl?: string;
}

export interface MegaMenuItem {
  id: string;
  parentId: string | null;
  label: string;
  url: string;
  sourceType: MegaMenuItemSourceType;
  pageKey?: PreviewPage;
  isMegaMenu?: boolean;
  columns?: 2 | 3 | 4;
  panelWidth?: MegaMenuPanelWidth;
  hideColumnTitle?: boolean;
  description?: string;
  badge?: string;
  icon?: MegaMenuIconKey;
  featuredImage?: MegaMenuFeaturedImageConfig;
  promoCard?: MegaMenuPromoCardConfig;
  widgetType?: MegaMenuWidgetType;
  widgetAreaSlot?: MegaMenuWidgetAreaSlot;
  widgetHeading?: string;
  widgetText?: string;
  widgetButtonLabel?: string;
  widgetButtonUrl?: string;
  widgetShortcode?: string;
  hideOnMobile?: boolean;
}

export interface MegaMenuConfig {
  enabled: boolean;
  triggerMode: MegaMenuTriggerMode;
  mobileBreakpointPx?: number;
  showWidgetsOnMobile?: boolean;
  showPromoCardsOnMobile?: boolean;
  items: MegaMenuItem[];
}

export type WorkspaceTab = 'preview' | 'css' | 'files' | 'themes' | 'plugins' | 'guide';

export type MobileNavView = 'generator' | 'themes' | 'preview' | 'files' | 'plugins' | 'guide';

export type ImageInfluenceMode = 'full-direction' | 'palette-mood' | 'layout-match';

export type GenerationMode = 'fast' | 'quality';

export type AllowedReferenceImageMime = 'image/png' | 'image/jpeg' | 'image/webp';

export interface ReferenceImageState {
  dataUrl: string;
  base64Data: string;
  mimeType: AllowedReferenceImageMime;
  aiBase64Data: string;
  aiMimeType: AllowedReferenceImageMime;
  aiSizeBytes: number;
  fileName: string;
  sizeBytes: number;
  width: number;
  height: number;
  influenceMode: ImageInfluenceMode;
  bundleAsHero: boolean;
}

export interface BundledHeroImageAsset {
  relativePath: string;
  mimeType: AllowedReferenceImageMime;
  base64Data: string;
  dataUrl: string;
  sizeBytes: number;
}

export interface BrandLogoState {
  dataUrl: string;
  base64Data: string;
  mimeType: AllowedReferenceImageMime;
  fileName: string;
  sizeBytes: number;
  width: number;
  height: number;
  maxHeightPx: number;
}

export interface BundledLogoAsset {
  relativePath: string;
  mimeType: AllowedReferenceImageMime;
  base64Data: string;
  dataUrl: string;
  sizeBytes: number;
  maxHeightPx: number;
}

export interface ThemeColors {
  background: string;
  surface: string;
  ink: string;
  muted: string;
  primary: string;
  accent: string;
  border: string;
}

export interface ThemeChromeConfig {
  headerLayout: HeaderLayout;
  headerBehavior: HeaderBehavior;
  logoDisplayMode?: LogoDisplayMode;
  showSiteTagline?: boolean;
  headerHeightDesktopPx?: number;
  headerHeightMobilePx?: number;
  headerScrollBehavior?: HeaderScrollBehavior;
  headerShrinkHeightPx?: number;
  headerHideOnScroll?: HeaderHideOnScrollConfig;
  showAnnouncementBar: boolean;
  announcementText: string;
  showHeaderSearch: boolean;
  showHeaderCart: boolean;
  footerColumns: 2 | 3 | 4;
  showFooterNewsletter: boolean;
  headerWidgets?: HeaderWidgetItem[];
  footerWidgets?: FooterWidgetItem[];
}

export interface ThemeDarkModeConfig {
  strategy: DarkModeStrategy;
  colors: ThemeColors;
}

export interface ThemeTypography {
  displayFont: string;
  bodyFont: string;
  baseSizePx: number;
  headingWeight: number;
  radiusPx: number;
  containerMaxPx: number;
}

export interface SlideStudioConfig {
  enabled: boolean;
  shortcodeTag: string;
  cssPrefix: string;
  aspectRatio: '16/9' | '21/9' | '4/3';
  heroHeightMode: 'framed' | 'full-bleed';
}

export interface RecentPostsGridConfig {
  enabled: boolean;
  columns: 2 | 3 | 4;
  cardDensity: 'airy' | 'balanced' | 'compact';
  postCount: number;
  showCategory: boolean;
  showExcerpt: boolean;
}

export interface FormaForgeConfig {
  enabled: boolean;
  shortcodeTag: string;
  cssPrefix: string;
  formStyle: 'outlined' | 'filled' | 'underline';
  enableMultiStepStyles: boolean;
}

export type PluginInstallerSourceType = 'url' | 'bundled' | 'manual';

export interface ManagedPluginEntry {
  id: string;
  name: string;
  slug: string;
  pluginFile: string;
  description: string;
  sourceType: PluginInstallerSourceType;
  sourceUrl: string;
  bundledFileName?: string;
  required: boolean;
  enabled: boolean;
  isCoreSuite?: boolean;
}

export type ThemeUpdaterSourceMode =
  | 'github'
  | 'google-drive'
  | 'github-and-drive'
  | 'json-manifest';

export type ThemeUpdaterPrimarySource = 'github' | 'google-drive';

export type ThemeReleaseTarget = 'google-drive' | 'github' | 'github-and-drive' | 'zip';

export interface ThemeReleaseRecord {
  version: string;
  target: ThemeReleaseTarget;
  zipFilename: string;
  publishedAt: string;
  folderName?: string;
  folderUrl?: string;
  githubRepoUrl?: string;
  note?: string;
}

export interface ThemeUpdaterConfig {
  enabled: boolean;
  sourceMode: ThemeUpdaterSourceMode;
  githubRepoUrl: string;
  githubBranch: string;
  googleDriveFolderUrl: string;
  googleDriveFolderName?: string;
  manifestUrl: string;
  primarySource: ThemeUpdaterPrimarySource;
  lastPublishedAt?: string;
  lastPublishedVersion?: string;
  lastPublishedTarget?: ThemeReleaseTarget;
  lastReleaseZipName?: string;
  releaseNotes?: string;
  releaseHistory?: ThemeReleaseRecord[];
}

export interface PluginInstallerConfig {
  enabled: boolean;
  plugins: ManagedPluginEntry[];
  themeUpdater?: ThemeUpdaterConfig;
}

export interface BundledPluginZipAsset {
  pluginId: string;
  slug: string;
  relativePath: string;
  fileName: string;
  sizeBytes: number;
  detectedPluginFile?: string;
  bytes: Uint8Array;
}

export interface PluginCompatConfig {
  slideStudioPro: SlideStudioConfig;
  formaForge: FormaForgeConfig;
  installer?: PluginInstallerConfig;
}

export interface StudioDefaultStack {
  id: string;
  label: string;
  updatedAt: string;
  pluginsInstaller: PluginInstallerConfig;
  slideStudioPro: SlideStudioConfig;
  formaForge: FormaForgeConfig;
  recentPostsConfig: RecentPostsGridConfig;
  chromeDefaults: {
    headerLayout: HeaderLayout;
    headerBehavior: HeaderBehavior;
    logoDisplayMode: LogoDisplayMode;
    showSiteTagline: boolean;
    headerHeightDesktopPx: number;
    headerHeightMobilePx: number;
    headerScrollBehavior: HeaderScrollBehavior;
    headerShrinkHeightPx: number;
    headerHideOnScroll: HeaderHideOnScrollConfig;
    footerColumns: 2 | 3 | 4;
    showAnnouncementBar: boolean;
    showHeaderSearch: boolean;
    showHeaderCart: boolean;
    showFooterNewsletter: boolean;
    megaMenuEnabled?: boolean;
    megaMenuTriggerMode?: MegaMenuTriggerMode;
  };
  kadence: KadenceArchitectureConfig;
  woocommerce: WooCommerceCompatConfig;
  learnDash: LearnDashCompatConfig;
  themeSystems: ThemeSystemsCompatConfig;
}

export interface WooCommerceCompatConfig {
  enabled: boolean;
  shopColumns: 2 | 3 | 4;
  enableGalleryZoom: boolean;
  enableGalleryLightbox: boolean;
  enableGallerySlider: boolean;
}

export interface LearnDashCompatConfig {
  enabled: boolean;
  courseColumns: 2 | 3;
  showProgressBars: boolean;
}

export type FontDeliveryStrategy = 'local-library' | 'google-fonts' | 'system-stack';

export type SidebarLayoutMode = 'no-sidebar' | 'right-sidebar' | 'left-sidebar';

export type ContentContainerMode = 'normal' | 'narrow' | 'full-width';

export interface KadenceHeaderBuilderRows {
  topRowEnabled: boolean;
  mainRowEnabled: boolean;
  bottomRowEnabled: boolean;
  mobileDrawerEnabled: boolean;
}

export interface KadenceFooterBuilderRows {
  topRowEnabled: boolean;
  middleRowEnabled: boolean;
  bottomRowEnabled: boolean;
}

export interface KadenceArchitectureConfig {
  dynamicStyles: boolean;
  modularComponents: boolean;
  postSettingsMetabox: boolean;
  hookedElements: boolean;
  fontDelivery: FontDeliveryStrategy;
  defaultSidebarLayout: SidebarLayoutMode;
  contentContainerMode: ContentContainerMode;
  zeroJqueryAssets: boolean;
  headerRows: KadenceHeaderBuilderRows;
  footerRows: KadenceFooterBuilderRows;
}

export interface SeoCompatConfig {
  enabled: boolean;
  renderBreadcrumbs: boolean;
  deduplicateSchema: boolean;
}

export interface CustomFieldsCompatConfig {
  enabled: boolean;
  registerCptHooks: boolean;
  fieldHelpers: boolean;
}

export interface ThemeSystemsCompatConfig {
  gutenbergFse: boolean;
  elementorThemeBuilder: boolean;
  pageBuilderCanvas: boolean;
  themeHookBridge: boolean;
}

export interface EcosystemCompatConfig {
  woocommerce: WooCommerceCompatConfig;
  learnDash: LearnDashCompatConfig;
  themeSystems: ThemeSystemsCompatConfig;
  kadence?: KadenceArchitectureConfig;
  seo?: SeoCompatConfig;
  customFields?: CustomFieldsCompatConfig;
}

export interface HeroSlideItem {
  eyebrow: string;
  headline: string;
  subheadline: string;
  primaryCta: string;
  secondaryCta: string;
}

export interface FeatureHighlight {
  title: string;
  description: string;
  metric: string;
}

export interface RecentPostSampleItem {
  category: string;
  title: string;
  excerpt: string;
  meta: string;
  imageIndex: number;
}

export interface FormaForgeField {
  label: string;
  name: string;
  type: 'text' | 'email' | 'select' | 'textarea';
  placeholder: string;
  required: boolean;
  options?: string[];
}

export interface FormaForgeSectionContent {
  heading: string;
  subheading: string;
  submitLabel: string;
  consentNote: string;
  fields: FormaForgeField[];
}

export interface ShopProductSample {
  name: string;
  category: string;
  price: string;
  salePrice?: string;
  summary: string;
  imageIndex: number;
}

export interface LearnDashCourseSample {
  title: string;
  level: string;
  lessons: number;
  duration: string;
  progressPercent: number;
  summary: string;
  imageIndex: number;
}

export interface WordPressThemeBlueprint {
  id: string;
  themeName: string;
  slug: string;
  version: string;
  author: string;
  description: string;
  tags: string[];
  layoutStyle: LayoutStyle;
  navItems: string[];
  megaMenu?: MegaMenuConfig;
  colors: ThemeColors;
  typography: ThemeTypography;
  chrome: ThemeChromeConfig;
  darkMode: ThemeDarkModeConfig;
  hero: HeroSlideItem;
  features: FeatureHighlight[];
  recentPostsConfig?: RecentPostsGridConfig;
  recentPostsHeading: string;
  recentPostsSubheading: string;
  recentPostsItems: RecentPostSampleItem[];
  formaForgeSection: FormaForgeSectionContent;
  shopHeading: string;
  shopSubheading: string;
  shopProducts: ShopProductSample[];
  courseHeading: string;
  courseSubheading: string;
  courseItems: LearnDashCourseSample[];
  footerTagline: string;
  customCss: string;
  plugins: PluginCompatConfig;
  themeUpdater?: ThemeUpdaterConfig;
  ecosystem: EcosystemCompatConfig;
  updatedAt: string;
}

export interface GeneratedThemeFile {
  path: string;
  language: 'php' | 'css' | 'json' | 'js' | 'txt' | 'html';
  content: string;
  sizeBytes: number;
  category:
    | 'core'
    | 'architecture'
    | 'template'
    | 'block-theme'
    | 'plugin-compat'
    | 'ecosystem'
    | 'assets'
    | 'docs';
}

export interface StarterBriefPreset {
  id: string;
  label: string;
  industry: string;
  brief: string;
  layoutStyle: LayoutStyle;
}

export type ThemeUpgradeStrategy = 'in-place' | 'child-theme' | 'merge-child-parent';

export type UpgradeAuditCategory =
  | 'modernization'
  | 'compatibility'
  | 'deprecated'
  | 'cleanup';

export type UpgradeAuditSeverity = 'added' | 'preserved' | 'review' | 'cleaned';

export interface ThemeAuditFinding {
  id: string;
  category: UpgradeAuditCategory;
  severity: UpgradeAuditSeverity;
  title: string;
  detail: string;
  filePath?: string;
  line?: number;
}

export interface UploadedThemeHeaders {
  themeName: string;
  themeUri: string;
  author: string;
  description: string;
  version: string;
  requiresAtLeast: string;
  testedUpTo: string;
  requiresPhp: string;
  license: string;
  textDomain: string;
  template: string;
}

export interface ThemeCompatibilityChecks {
  hasThemeJson: boolean;
  themeJsonVersion: number | null;
  hasFunctionsPhp: boolean;
  hasWooCommerceSupport: boolean;
  hasLearnDashSupport: boolean;
  hasElementorSupport: boolean;
  hasPageBuilderSupport: boolean;
  hasWpBodyOpen: boolean;
  hasTitleTagSupport: boolean;
  hasHtml5Support: boolean;
  hasBlockStylesSupport: boolean;
  isChildTheme: boolean;
}

export interface UploadedThemeAnalysis {
  archiveFileName: string;
  archiveSizeBytes: number;
  rootPrefix: string;
  slug: string;
  totalFiles: number;
  templateFiles: string[];
  relativeFilePaths: string[];
  textFileMap: Record<string, string>;
  headers: UploadedThemeHeaders;
  checks: ThemeCompatibilityChecks;
  staticFindings: ThemeAuditFinding[];
  junkFilePaths: string[];
  demoClutterPaths: string[];
  originalStyleCss: string;
  originalThemeJson: string | null;
  originalFunctionsPhp: string | null;
  sourceBuffer: ArrayBuffer;
}

export interface ThemeUpgradeOptions {
  strategy: ThemeUpgradeStrategy;
  wpModernStandards: boolean;
  woocommerceCompat: boolean;
  learnDashCompat: boolean;
  pageBuilderHooks: boolean;
  cleanJunkFiles: boolean;
  cleanDemoClutter: boolean;
  childThemeName: string;
  mergedThemeName: string;
}

export interface ThemeUpgradeFileEntry {
  path: string;
  language: 'php' | 'css' | 'json' | 'md' | 'js' | 'html';
  status: 'added' | 'modified';
  summary: string;
  before?: string;
  after: string;
}

export interface ThemeMergeSummary {
  parentThemeName: string;
  childThemeName: string;
  templateMismatch: boolean;
  overriddenTemplatePaths: string[];
  safePluggableOverrides: string[];
  collisionCount: number;
  pathWarningCount: number;
}

export interface ThemeUpgradeResult {
  strategy: ThemeUpgradeStrategy;
  outputSlug: string;
  outputZipName: string;
  addedFiles: ThemeUpgradeFileEntry[];
  modifiedFiles: ThemeUpgradeFileEntry[];
  removedPaths: string[];
  findings: ThemeAuditFinding[];
  upgradeReportMarkdown: string;
  mergeSummary?: ThemeMergeSummary;
}

export interface AiAuditTip {
  priority: 'high' | 'medium' | 'low';
  area: string;
  title: string;
  recommendation: string;
}
