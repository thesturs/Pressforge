import type { StarterBriefPreset, WordPressThemeBlueprint } from '../types/theme';
import { buildDefaultMegaMenuFromBlueprint } from './megaMenu';
import { TYPOGRAPHY_PAIRINGS } from './typographyPairings';

export const FONT_PAIRINGS = TYPOGRAPHY_PAIRINGS;

export const STARTER_BRIEF_PRESETS: StarterBriefPreset[] = [
  {
    id: 'architecture',
    label: 'Nordic Architecture',
    industry: 'Architecture & Spatial Design',
    layoutStyle: 'asymmetric-split',
    brief:
      'Build an architectural studio WordPress theme with pale travertine canvas, deep charcoal typography, warm bronze accents, a full-bleed SlideStudio Pro portfolio showcase hero, a 3-column recent posts & field notes grid, and a FormaForge private consultation inquiry form.',
  },
  {
    id: 'saas',
    label: 'B2B Climate SaaS',
    industry: 'Enterprise Software',
    layoutStyle: 'editorial-grid',
    brief:
      'Create a crisp B2B SaaS WordPress theme for an industrial energy analytics platform. Cool slate-white canvas, deep cobalt primary accent, structured 3-column recent articles & case-study grid, SlideStudio Pro product walkthrough carousel, and a multi-step FormaForge enterprise demo request form.',
  },
  {
    id: 'agency',
    label: 'Brand & Editorial Studio',
    industry: 'Creative Agency',
    layoutStyle: 'minimal-studio',
    brief:
      'Design a monochrome editorial agency WordPress theme with high-contrast serif headlines, generous negative space, crisp 1px rules, a 2-column recent posts & editorial index, SlideStudio Pro campaign slider, and a FormaForge project brief intake form.',
  },
  {
    id: 'roastery',
    label: 'Specialty Coffee Journal',
    industry: 'Craft Food & Publishing',
    layoutStyle: 'magazine-hub',
    brief:
      'Craft a warm editorial WordPress magazine theme for an independent specialty coffee roastery and tasting journal. Espresso ink text, soft parchment canvas, forest green accent, SlideStudio Pro harvest slider, recent tasting journal posts grid, and a FormaForge wholesale inquiry form.',
  },
];

export const DEFAULT_THEME_BLUEPRINT: WordPressThemeBlueprint = {
  id: 'atelier-nord-starter',
  themeName: 'Atelier Nord',
  slug: 'atelier-nord',
  version: '1.0.0',
  author: 'PressForge Studio',
  description:
    'A responsive WordPress 6.7+ standalone Kadence-structured hybrid theme engineered for WooCommerce, LearnDash 3.0, Elementor Pro, Bricks/Beaver/Divi, Yoast/Rank Math SEO, ACF/Meta Box, SlideStudio Pro, and FormaForge.',
  tags: [
    'custom-layout',
    'full-site-editing',
    'e-commerce',
    'education',
    'accessible-ready',
    'responsive',
  ],
  layoutStyle: 'asymmetric-split',
  navItems: ['Home', 'Blog', 'Shop', 'Courses', 'Contact Us'],
  colors: {
    background: '#FAF9F7',
    surface: '#FFFFFF',
    ink: '#18181B',
    muted: '#52525B',
    primary: '#1E3A5F',
    accent: '#B45309',
    border: '#E4E4E7',
  },
  typography: {
    displayFont: 'Fraunces',
    bodyFont: 'Plus Jakarta Sans',
    baseSizePx: 16,
    headingWeight: 600,
    radiusPx: 8,
    containerMaxPx: 1200,
  },
  chrome: {
    headerLayout: 'left',
    headerBehavior: 'sticky',
    headerHeightDesktopPx: 80,
    headerHeightMobilePx: 64,
    headerScrollBehavior: 'none',
    headerShrinkHeightPx: 56,
    headerHideOnScroll: {
      announcementBar: true,
      secondaryRows: true,
      utilities: false,
      logo: false,
    },
    showAnnouncementBar: false,
    announcementText: 'Now booking Q2 commissions · Complimentary studio consultations available.',
    showHeaderSearch: false,
    showHeaderCart: true,
    footerColumns: 3,
    showFooterNewsletter: true,
  },
  darkMode: {
    strategy: 'auto',
    colors: {
      background: '#0E1217',
      surface: '#161C24',
      ink: '#F1F4F8',
      muted: '#A1ACB9',
      primary: '#2F65A7',
      accent: '#E59A4B',
      border: '#27313F',
    },
  },
  hero: {
    eyebrow: 'Copenhagen & Zurich',
    headline: 'Spatial architecture shaped by daylight and quiet craft',
    subheadline:
      'We design enduring timber workspaces, residential pavilions, and cultural interiors grounded in local materials and passive energy performance.',
    primaryCta: 'Explore Projects',
    secondaryCta: 'Book Consultation',
  },
  features: [
    {
      title: 'Passive Timber Systems',
      description:
        'Cross-laminated Nordic spruce structures engineered for low embodied carbon and multi-decade acoustic comfort.',
      metric: '42% lower carbon',
    },
    {
      title: 'Daylight Calibration',
      description:
        'Orientation studies and deep-reveal glazing maximize natural northern light without summer glare.',
      metric: '100% daylight modeled',
    },
    {
      title: 'Integrated Site Delivery',
      description:
        'From feasibility studies through bespoke millwork fabrication, one studio team shepherds every detail.',
      metric: '14 built works',
    },
  ],
  recentPostsConfig: {
    enabled: true,
    columns: 3,
    cardDensity: 'balanced',
    postCount: 3,
    showCategory: true,
    showExcerpt: true,
  },
  recentPostsHeading: 'Latest Journal & Field Notes',
  recentPostsSubheading:
    'Published natively from WordPress Posts with responsive aspect ratios, category metadata, and clean theme typography.',
  recentPostsItems: [
    {
      category: 'Workspace',
      title: 'Harbor Loft Studio & Acoustic Library',
      excerpt:
        'Adaptive reuse of a 1924 brick warehouse featuring raw concrete columns, oak reading tables, and calibrated clerestory light.',
      meta: 'Copenhagen · 2026',
      imageIndex: 0,
    },
    {
      category: 'Interior',
      title: 'Limestone Courtyard Pavilion',
      excerpt:
        'Monolithic honed limestone consoles paired with hand-thrown stoneware and breathable lime plaster finishes.',
      meta: 'Aarhus · 2025',
      imageIndex: 1,
    },
    {
      category: 'Monograph',
      title: 'Drafting Timber Joinery at 1:5 Scale',
      excerpt:
        'Behind our iterative studio workshop process where physical joinery mockups inform every structural elevation.',
      meta: 'Field Note · 6 min read',
      imageIndex: 2,
    },
  ],
  formaForgeSection: {
    heading: 'Commission a Studio Consultation',
    subheading:
      'Share your site location, target timeline, and architectural brief. Powered natively by FormaForge with theme-matched validation and multi-step styling.',
    submitLabel: 'Send Project Inquiry',
    consentNote: 'We respond within two business days. Your brief remains strictly confidential.',
    fields: [
      {
        label: 'Full Name',
        name: 'full_name',
        type: 'text',
        placeholder: 'Clara Lindholm',
        required: true,
      },
      {
        label: 'Work Email',
        name: 'email',
        type: 'email',
        placeholder: 'clara@studio.example',
        required: true,
      },
      {
        label: 'Project Typology',
        name: 'project_typology',
        type: 'select',
        placeholder: 'Select typology',
        required: true,
        options: ['Commercial Workspace', 'Private Residence', 'Cultural / Exhibition', 'Interior Renovation'],
      },
      {
        label: 'Project Overview',
        name: 'project_overview',
        type: 'textarea',
        placeholder: 'Share location, approximate floor area, and target schedule...',
        required: true,
      },
    ],
  },
  shopHeading: 'Studio Editions & Material Objects',
  shopSubheading:
    'WooCommerce storefront catalog automatically inheriting theme typography, surface contrast, and responsive product grids.',
  shopProducts: [
    {
      name: 'Timber Joinery Monograph Vol. IV',
      category: 'Publications',
      price: '$68.00',
      summary: 'Hardcover linen-bound architectural study with 1:5 measured detail drawings.',
      imageIndex: 2,
    },
    {
      name: 'Honed Limestone Table Vessel',
      category: 'Objects',
      price: '$240.00',
      salePrice: '$195.00',
      summary: 'Small-batch Nordic ceramic vessel shaped for warm daylight interiors.',
      imageIndex: 1,
    },
    {
      name: 'Acoustic Oak Desk Tray',
      category: 'Workspace',
      price: '$145.00',
      summary: 'Quarter-sawn white oak organizer milled from studio furniture offcuts.',
      imageIndex: 0,
    },
  ],
  courseHeading: 'Architectural Practice & Passive Design Academy',
  courseSubheading:
    'LearnDash 3.0 course catalog and student progress tracking synchronized cleanly with your theme design tokens.',
  courseItems: [
    {
      title: 'Passive Daylight & Envelope Modeling',
      level: 'Core Track',
      lessons: 14,
      duration: '6h 20m',
      progressPercent: 64,
      summary: 'Practical solar orientation, glazing ratios, and thermal mass workflows for residential and studio projects.',
      imageIndex: 0,
    },
    {
      title: 'Nordic Mass Timber Detailing',
      level: 'Advanced',
      lessons: 18,
      duration: '8h 45m',
      progressPercent: 28,
      summary: 'Acoustic layering, concealed steel connectors, and moisture detailing for cross-laminated timber builds.',
      imageIndex: 2,
    },
    {
      title: 'Material Specifications & Tactile Palettes',
      level: 'Foundations',
      lessons: 10,
      duration: '4h 15m',
      progressPercent: 0,
      summary: 'Sourcing breathable lime plaster, honed stone, and low-VOC finishes for enduring interior environments.',
      imageIndex: 1,
    },
  ],
  footerTagline: 'Atelier Nord — Architectural Practice & Material Research.',
  customCss: `/* Bespoke theme refinements layered on top of design tokens */
.pf-hero-editorial {
  letter-spacing: -0.025em;
}

.pf-feature-row {
  border-top: 1px solid var(--wp-border);
  padding-top: 1.5rem;
}`,
  plugins: {
    slideStudioPro: {
      enabled: true,
      shortcodeTag: 'slidestudio_pro',
      cssPrefix: 'slidestudio',
      aspectRatio: '16/9',
      heroHeightMode: 'framed',
    },
    formaForge: {
      enabled: true,
      shortcodeTag: 'formaforge',
      cssPrefix: 'formaforge',
      formStyle: 'outlined',
      enableMultiStepStyles: true,
    },
    installer: {
      enabled: true,
      plugins: [
        {
          id: 'slidestudio-pro',
          name: 'SlideStudio Pro',
          slug: 'slidestudio-pro',
          pluginFile: 'slidestudio-pro/slidestudio-pro.php',
          description: 'Full-width homepage hero slider and campaign showcase.',
          sourceType: 'url',
          sourceUrl: '',
          required: false,
          enabled: true,
          isCoreSuite: true,
        },
        {
          id: 'formaforge',
          name: 'FormaForge',
          slug: 'formaforge',
          pluginFile: 'formaforge/formaforge.php',
          description: 'Theme-matched lead capture, consultation, and multi-step forms.',
          sourceType: 'url',
          sourceUrl: '',
          required: false,
          enabled: true,
          isCoreSuite: true,
        },
        {
          id: 'blockcraft-pro',
          name: 'Blockcraft Pro',
          slug: 'blockcraft-pro',
          pluginFile: 'blockcraft-pro/blockcraft-pro.php',
          description: 'Advanced WordPress block library and section builder.',
          sourceType: 'url',
          sourceUrl: '',
          required: false,
          enabled: true,
          isCoreSuite: true,
        },
      ],
    },
  },
  ecosystem: {
    woocommerce: {
      enabled: true,
      shopColumns: 3,
      enableGalleryZoom: true,
      enableGalleryLightbox: true,
      enableGallerySlider: true,
    },
    learnDash: {
      enabled: true,
      courseColumns: 3,
      showProgressBars: true,
    },
    themeSystems: {
      gutenbergFse: false,
      elementorThemeBuilder: true,
      pageBuilderCanvas: true,
      themeHookBridge: true,
    },
    kadence: {
      dynamicStyles: true,
      modularComponents: true,
      postSettingsMetabox: true,
      hookedElements: true,
      fontDelivery: 'local-library',
      defaultSidebarLayout: 'no-sidebar',
      contentContainerMode: 'normal',
      zeroJqueryAssets: true,
      headerRows: {
        topRowEnabled: false,
        mainRowEnabled: true,
        bottomRowEnabled: false,
        mobileDrawerEnabled: true,
      },
      footerRows: {
        topRowEnabled: false,
        middleRowEnabled: true,
        bottomRowEnabled: true,
      },
    },
    seo: {
      enabled: true,
      renderBreadcrumbs: true,
      deduplicateSchema: true,
    },
    customFields: {
      enabled: true,
      registerCptHooks: true,
      fieldHelpers: true,
    },
  },
  updatedAt: '2026-12-25T09:15:00.000Z',
};

DEFAULT_THEME_BLUEPRINT.megaMenu = buildDefaultMegaMenuFromBlueprint(DEFAULT_THEME_BLUEPRINT);

