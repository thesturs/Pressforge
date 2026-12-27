import type {
  FeatureHighlight,
  FormaForgeSectionContent,
  HeaderBehavior,
  HeaderLayout,
  HeroSlideItem,
  LayoutStyle,
  LearnDashCourseSample,
  PreviewPage,
  RecentPostSampleItem,
  ShopProductSample,
  ThemeColors,
  WizardSiteType,
  WordPressThemeBlueprint,
} from '../types/theme';
import { deriveDarkPaletteFromLight } from './contrast';
import { normalizeBlueprint, sanitizeSlug } from './sanitizers';
import { DEFAULT_THEME_BLUEPRINT } from './themePresets';

export interface WizardPalettePreset {
  id: string;
  name: string;
  mood: string;
  colors: ThemeColors;
}

export const WIZARD_PALETTES: WizardPalettePreset[] = [
  {
    id: 'nordic-stone',
    name: 'Nordic Travertine',
    mood: 'Architectural · Navy & Bronze',
    colors: {
      background: '#FAF9F7',
      surface: '#FFFFFF',
      ink: '#18181B',
      muted: '#52525B',
      primary: '#1E3A5F',
      accent: '#B45309',
      border: '#E4E4E7',
    },
  },
  {
    id: 'slate-cobalt',
    name: 'Crisp Cobalt',
    mood: 'Modern SaaS · Slate & Cobalt',
    colors: {
      background: '#F8FAFC',
      surface: '#FFFFFF',
      ink: '#0F172A',
      muted: '#475569',
      primary: '#1D4ED8',
      accent: '#0F766E',
      border: '#E2E8F0',
    },
  },
  {
    id: 'forest-editorial',
    name: 'Botanical Paper',
    mood: 'Calm Commerce · Pine & Ochre',
    colors: {
      background: '#F6F8F6',
      surface: '#FFFFFF',
      ink: '#14211A',
      muted: '#475A4E',
      primary: '#165339',
      accent: '#9A5B13',
      border: '#DCE4DD',
    },
  },
  {
    id: 'monochrome-ink',
    name: 'Editorial Ink',
    mood: 'High-Contrast · Gallery Press',
    colors: {
      background: '#FFFFFF',
      surface: '#F7F7F8',
      ink: '#111111',
      muted: '#52525B',
      primary: '#18181B',
      accent: '#B91C1C',
      border: '#E4E4E7',
    },
  },
  {
    id: 'indigo-academy',
    name: 'Studio Indigo',
    mood: 'Education · Deep Indigo & Amber',
    colors: {
      background: '#F8F9FC',
      surface: '#FFFFFF',
      ink: '#111827',
      muted: '#4B5563',
      primary: '#3730A3',
      accent: '#B45309',
      border: '#E5E7EB',
    },
  },
  {
    id: 'espresso-craft',
    name: 'Roastery Espresso',
    mood: 'Craft & Journal · Warm Earth',
    colors: {
      background: '#FAF7F2',
      surface: '#FFFFFF',
      ink: '#221814',
      muted: '#5C4B42',
      primary: '#6B3410',
      accent: '#1F5C3F',
      border: '#E6DDD2',
    },
  },
];

export interface WizardSiteArchetype {
  id: WizardSiteType;
  label: string;
  shortDesc: string;
  defaultPreviewPage: PreviewPage;
  themeName: string;
  description: string;
  tags: string[];
  recommendedPaletteId: string;
  layoutStyle: LayoutStyle;
  displayFont: string;
  bodyFont: string;
  radiusPx: number;
  containerMaxPx: number;
  headerLayout: HeaderLayout;
  headerBehavior: HeaderBehavior;
  showAnnouncementBar: boolean;
  announcementText: string;
  showHeaderSearch: boolean;
  showHeaderCart: boolean;
  footerColumns: 2 | 3 | 4;
  showFooterNewsletter: boolean;
  navItems: string[];
  hero: HeroSlideItem;
  features: FeatureHighlight[];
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
  recommendedModules: {
    slideStudioPro: boolean;
    recentPosts: boolean;
    formaForge: boolean;
    woocommerce: boolean;
    learnDash: boolean;
  };
}

export const WIZARD_SITE_ARCHETYPES: WizardSiteArchetype[] = [
  {
    id: 'business',
    label: 'Business & Agency',
    shortDesc: 'Services, case studies & lead capture',
    defaultPreviewPage: 'home',
    themeName: 'Northline Advisory',
    description:
      'A structured WordPress 6.7+ business and agency theme built for service positioning, case-study libraries, and high-trust client inquiries.',
    tags: ['business', 'custom-layout', 'full-site-editing', 'accessible-ready', 'responsive'],
    recommendedPaletteId: 'slate-cobalt',
    layoutStyle: 'asymmetric-split',
    displayFont: 'Bricolage Grotesque',
    bodyFont: 'Plus Jakarta Sans',
    radiusPx: 8,
    containerMaxPx: 1200,
    headerLayout: 'left',
    headerBehavior: 'sticky',
    showAnnouncementBar: false,
    announcementText: 'Now scheduling Q2 strategy sprints · Complimentary technical discovery call.',
    showHeaderSearch: false,
    showHeaderCart: false,
    footerColumns: 3,
    showFooterNewsletter: true,
    navItems: ['Home', 'Blog', 'Contact Us'],
    hero: {
      eyebrow: 'B2B Strategy & Product Engineering',
      headline: 'Turn complex operations into clear digital products',
      subheadline:
        'We partner with leadership teams to design resilient web platforms, measurable conversion systems, and scalable WordPress publishing workflows.',
      primaryCta: 'Explore Case Studies',
      secondaryCta: 'Book Discovery Call',
    },
    features: [
      {
        title: 'Measurable Conversion Gains',
        description:
          'Structured landing architectures and friction-free intake flows built to turn executive traffic into qualified pipeline.',
        metric: '+38% qualified leads',
      },
      {
        title: 'Editorial Speed at Scale',
        description:
          'Reusable block patterns and clean theme tokens let marketing teams ship campaign pages in minutes.',
        metric: '4x faster launches',
      },
      {
        title: 'Accessible Performance Core',
        description:
          'Lightweight semantic markup with WCAG AA color contrast and Core Web Vitals optimization out of the box.',
        metric: '99 Lighthouse score',
      },
    ],
    recentPostsHeading: 'Recent Client Insights & Dispatches',
    recentPostsSubheading:
      'Latest published WordPress posts rendered natively with uniform card ratios and category metadata.',
    recentPostsItems: [
      {
        category: 'Energy Tech',
        title: 'GridPulse Enterprise Portal Redesign',
        excerpt:
          'Unified 14 regional documentation portals into a single fast WordPress hub serving 42,000 monthly engineers.',
        meta: 'Q1 Launch · 6 weeks',
        imageIndex: 0,
      },
      {
        category: 'Logistics',
        title: 'HarborFreight Global Quote Platform',
        excerpt:
          'Replaced legacy PDF rate sheets with an interactive service catalog and multi-step enterprise quote workflow.',
        meta: 'Conversion · +44% SQLs',
        imageIndex: 1,
      },
      {
        category: 'Healthcare',
        title: 'ClearPath Clinical Resource Library',
        excerpt:
          'WCAG AA-audited knowledge base and practitioner onboarding hub built on clean hybrid block templates.',
        meta: 'Accessibility · AA Certified',
        imageIndex: 2,
      },
    ],
    formaForgeSection: {
      heading: 'Start a Project Conversation',
      subheading:
        'Tell us about your timeline and business goals. Powered natively by FormaForge with theme-matched multi-step validation.',
      submitLabel: 'Request Proposal',
      consentNote: 'Direct partner response within one business day. Never shared with third parties.',
      fields: [
        {
          label: 'Your Name',
          name: 'full_name',
          type: 'text',
          placeholder: 'Jordan Patel',
          required: true,
        },
        {
          label: 'Work Email',
          name: 'email',
          type: 'email',
          placeholder: 'jordan@company.example',
          required: true,
        },
        {
          label: 'Primary Need',
          name: 'service_scope',
          type: 'select',
          placeholder: 'Select scope',
          required: true,
          options: ['Website Redesign', 'WordPress Platform Build', 'Conversion Audit', 'Ongoing Retainer'],
        },
        {
          label: 'Project Goals & Timeline',
          name: 'project_brief',
          type: 'textarea',
          placeholder: 'Share key milestones, team size, and target launch window...',
          required: true,
        },
      ],
    },
    shopHeading: 'Advisory Playbooks & Audits',
    shopSubheading: 'Optional digital products and fixed-scope retainers powered by WooCommerce.',
    shopProducts: DEFAULT_THEME_BLUEPRINT.shopProducts,
    courseHeading: 'Executive Workshops',
    courseSubheading: 'Optional team enablement modules powered by LearnDash 3.0.',
    courseItems: DEFAULT_THEME_BLUEPRINT.courseItems,
    footerTagline: 'Northline Advisory — Digital Strategy & WordPress Platform Engineering.',
    recommendedModules: {
      slideStudioPro: true,
      recentPosts: true,
      formaForge: true,
      woocommerce: true,
      learnDash: true,
    },
  },
  {
    id: 'store',
    label: 'Online Store',
    shortDesc: 'WooCommerce storefront, cart & merchandising',
    defaultPreviewPage: 'shop',
    themeName: 'Verve Goods Co.',
    description:
      'A conversion-focused WooCommerce WordPress 6.7+ storefront theme with crisp product grids, gallery zoom/lightbox hooks, and announcement merchandising.',
    tags: ['e-commerce', 'woocommerce', 'custom-layout', 'accessible-ready', 'responsive'],
    recommendedPaletteId: 'forest-editorial',
    layoutStyle: 'editorial-grid',
    displayFont: 'Fraunces',
    bodyFont: 'DM Sans',
    radiusPx: 10,
    containerMaxPx: 1240,
    headerLayout: 'split',
    headerBehavior: 'sticky',
    showAnnouncementBar: true,
    announcementText: 'Complimentary carbon-neutral shipping on orders over $75 · 30-day studio returns.',
    showHeaderSearch: false,
    showHeaderCart: true,
    footerColumns: 4,
    showFooterNewsletter: true,
    navItems: ['Home', 'Blog', 'Shop', 'Contact Us'],
    hero: {
      eyebrow: 'Autumn Small-Batch Release',
      headline: 'Everyday objects crafted for calmer living spaces',
      subheadline:
        'Tactile stoneware, woven organic textiles, and heirloom kitchenware designed in small numbered runs and shipped plastic-free.',
      primaryCta: 'Shop New Arrivals',
      secondaryCta: 'View Lookbook',
    },
    features: [
      {
        title: 'Small-Batch Craftsmanship',
        description:
          'Every piece is kiln-fired or loomed with independent partner workshops using traceable raw materials.',
        metric: '100% traceable',
      },
      {
        title: 'Plastic-Free Fulfillment',
        description:
          'Molded pulp inserts and FSC-certified boxes protect fragile ceramics from our warehouse to your table.',
        metric: 'Zero foam packaging',
      },
      {
        title: 'Lifetime Repair Guarantee',
        description:
          'Built to age gracefully with spare hardware and care guides included with every order.',
        metric: '4.9/5 buyer rating',
      },
    ],
    recentPostsHeading: 'Material Stories & Care Guides',
    recentPostsSubheading:
      'Latest WordPress posts and workshop dispatches synced alongside your WooCommerce catalog.',
    recentPostsItems: [
      {
        category: 'Ceramics',
        title: 'Inside Our Wood-Ash Glaze Trials',
        excerpt:
          'How subtle kiln temperature shifts give each stoneware carafe its matte mineral finish.',
        meta: 'Workshop · 4 min read',
        imageIndex: 1,
      },
      {
        category: 'Textiles',
        title: 'Caring for Heavyweight Belgian Linen',
        excerpt:
          'Cold-wash rituals and line-drying techniques that soften table linens across decades of use.',
        meta: 'Care Guide · 3 min read',
        imageIndex: 0,
      },
      {
        category: 'Objects',
        title: 'Designing a Modular Espresso Tray',
        excerpt:
          'From hand-planed white oak prototypes to our precision-milled countertop serving set.',
        meta: 'Product Note · 5 min read',
        imageIndex: 2,
      },
    ],
    formaForgeSection: {
      heading: 'Wholesale & Trade Inquiries',
      subheading:
        'Stocking a boutique, restaurant, or hospitality space? Request our seasonal trade catalog and wholesale tiers.',
      submitLabel: 'Request Trade Sheet',
      consentNote: 'Trade approvals are processed within 24 hours by our studio team.',
      fields: [
        {
          label: 'Contact Name',
          name: 'contact_name',
          type: 'text',
          placeholder: 'Elena Morales',
          required: true,
        },
        {
          label: 'Business Email',
          name: 'email',
          type: 'email',
          placeholder: 'buying@boutique.example',
          required: true,
        },
        {
          label: 'Store Type',
          name: 'store_type',
          type: 'select',
          placeholder: 'Select store type',
          required: true,
          options: ['Independent Retail', 'Hospitality / Cafe', 'Interior Designer', 'Corporate Gifting'],
        },
        {
          label: 'Order Volume & Notes',
          name: 'order_notes',
          type: 'textarea',
          placeholder: 'Share collections of interest and preferred delivery window...',
          required: true,
        },
      ],
    },
    shopHeading: 'Featured Storefront Collection',
    shopSubheading:
      'Responsive WooCommerce product cards with automatic theme token inheritance, sale pricing, and gallery zoom.',
    shopProducts: [
      {
        name: 'Speckled Stoneware Pour-Over Set',
        category: 'Ceramics',
        price: '$84.00',
        summary: 'Hand-thrown matte stoneware dripper paired with a 500ml heat-retaining server.',
        imageIndex: 1,
      },
      {
        name: 'Heavyweight Washed Linen Throw',
        category: 'Textiles',
        price: '$165.00',
        salePrice: '$138.00',
        summary: 'Pre-washed 280gsm European flax throw in warm oat with mitered corner stitching.',
        imageIndex: 0,
      },
      {
        name: 'White Oak Countertop Serving Tray',
        category: 'Kitchen',
        price: '$112.00',
        summary: 'Sustainably harvested American white oak finished in food-safe raw tung oil.',
        imageIndex: 2,
      },
    ],
    courseHeading: 'Studio Care Workshops',
    courseSubheading: 'Optional buyer workshops powered by LearnDash 3.0.',
    courseItems: DEFAULT_THEME_BLUEPRINT.courseItems,
    footerTagline: 'Verve Goods Co. — Thoughtful Home Objects & Small-Batch Craft.',
    recommendedModules: {
      slideStudioPro: true,
      recentPosts: true,
      formaForge: true,
      woocommerce: true,
      learnDash: true,
    },
  },
  {
    id: 'academy',
    label: 'Online Academy',
    shortDesc: 'LearnDash 3.0 courses, lessons & student progress',
    defaultPreviewPage: 'course',
    themeName: 'Meridian Academy',
    description:
      'A distraction-free LearnDash 3.0 (LD30) education and cohort learning theme with clean syllabus typography, progress bars, and enrollment forms.',
    tags: ['education', 'learndash', 'full-site-editing', 'accessible-ready', 'responsive'],
    recommendedPaletteId: 'indigo-academy',
    layoutStyle: 'editorial-grid',
    displayFont: 'Outfit',
    bodyFont: 'Manrope',
    radiusPx: 10,
    containerMaxPx: 1200,
    headerLayout: 'left',
    headerBehavior: 'sticky',
    showAnnouncementBar: true,
    announcementText: 'Spring Cohort enrollment closes Friday · Live weekly office hours included.',
    showHeaderSearch: false,
    showHeaderCart: false,
    footerColumns: 3,
    showFooterNewsletter: true,
    navItems: ['Home', 'Blog', 'Courses', 'Contact Us'],
    hero: {
      eyebrow: 'Practical Self-Paced & Cohort Learning',
      headline: 'Master modern craft through hands-on studio courses',
      subheadline:
        'Structured video lessons, downloadable project files, and instructor critiques engineered natively for LearnDash 3.0 learners.',
      primaryCta: 'Browse Courses',
      secondaryCta: 'Request Syllabus',
    },
    features: [
      {
        title: 'Project-First Curriculum',
        description:
          'Every module culminates in a real portfolio deliverable reviewed with structured rubrics.',
        metric: '18 guided projects',
      },
      {
        title: 'Distraction-Free Focus Mode',
        description:
          'Calibrated line lengths and clear progress bars keep students engaged from lesson one to certificate.',
        metric: '86% completion rate',
      },
      {
        title: 'Team & Enterprise Seats',
        description:
          'Seat management and cohort reporting ready for universities, agencies, and internal L&D teams.',
        metric: '4,200+ graduates',
      },
    ],
    recentPostsHeading: 'Student Guides & Free Lessons',
    recentPostsSubheading:
      'Public learning resources and recent WordPress posts organized cleanly by category.',
    recentPostsItems: [
      {
        category: 'Study Guide',
        title: 'How to Build a 30-Minute Daily Practice',
        excerpt:
          'Evidence-backed spacing schedules used by our highest-completing working professionals.',
        meta: 'Learning Lab · 5 min read',
        imageIndex: 0,
      },
      {
        category: 'Career',
        title: 'Presenting Capstone Case Studies',
        excerpt:
          'A clear narrative structure for showing process, trade-offs, and measurable outcomes.',
        meta: 'Portfolio · 7 min read',
        imageIndex: 2,
      },
      {
        category: 'Toolkit',
        title: 'Open-Source Starter Kits for Lesson 1',
        excerpt:
          'Download pre-configured templates so you spend time practicing instead of debugging setup.',
        meta: 'Resources · Updated 2026',
        imageIndex: 1,
      },
    ],
    formaForgeSection: {
      heading: 'Ask an Admissions Advisor',
      subheading:
        'Need help picking a learning track or enrolling a team of five or more? Send us your questions.',
      submitLabel: 'Send Admissions Question',
      consentNote: 'Our academic support team replies within one business day.',
      fields: [
        {
          label: 'Full Name',
          name: 'student_name',
          type: 'text',
          placeholder: 'Samira Haddad',
          required: true,
        },
        {
          label: 'Email Address',
          name: 'email',
          type: 'email',
          placeholder: 'samira@learner.example',
          required: true,
        },
        {
          label: 'Track of Interest',
          name: 'track',
          type: 'select',
          placeholder: 'Select learning track',
          required: true,
          options: ['Design Systems', 'Full-Stack WordPress', 'Product Analytics', 'Team Licensing'],
        },
        {
          label: 'How can we help?',
          name: 'question',
          type: 'textarea',
          placeholder: 'Share your background, goals, or team size...',
          required: true,
        },
      ],
    },
    shopHeading: 'Course Workbooks & Kits',
    shopSubheading: 'Optional companion workbooks powered by WooCommerce.',
    shopProducts: DEFAULT_THEME_BLUEPRINT.shopProducts,
    courseHeading: 'Featured LearnDash 3.0 Courses',
    courseSubheading:
      'Token-synced LD30 course grid cards with live completion meters, lesson counts, and clean focus wrappers.',
    courseItems: [
      {
        title: 'Design Systems & Accessible UI Tokens',
        level: 'Intermediate',
        lessons: 18,
        duration: '6h 20m',
        progressPercent: 72,
        summary: 'Build scalable multi-brand color systems, fluid type scales, and WCAG AA component specs.',
        imageIndex: 0,
      },
      {
        title: 'Modern WordPress Block & Hybrid Themes',
        level: 'All Levels',
        lessons: 24,
        duration: '8h 45m',
        progressPercent: 45,
        summary: 'Master theme.json architecture, block patterns, and clean WooCommerce/LearnDash integrations.',
        imageIndex: 2,
      },
      {
        title: 'Product Analytics & Experimentation Lab',
        level: 'Advanced',
        lessons: 14,
        duration: '5h 10m',
        progressPercent: 100,
        summary: 'Instrument cohorts, run statistically sound A/B tests, and present executive readouts.',
        imageIndex: 1,
      },
    ],
    footerTagline: 'Meridian Academy — Practical Online Education & Cohort Learning.',
    recommendedModules: {
      slideStudioPro: true,
      recentPosts: true,
      formaForge: true,
      woocommerce: true,
      learnDash: true,
    },
  },
  {
    id: 'blog',
    label: 'Editorial Blog & Magazine',
    shortDesc: 'Longform publishing, essays & newsletter growth',
    defaultPreviewPage: 'home',
    themeName: 'Fieldwork Dispatch',
    description:
      'A typography-led WordPress 6.7+ editorial blog and digital magazine theme built for comfortable reading measures, category archives, and reader subscriptions.',
    tags: ['blog', 'news', 'editorial', 'full-site-editing', 'accessible-ready'],
    recommendedPaletteId: 'espresso-craft',
    layoutStyle: 'magazine-hub',
    displayFont: 'Playfair Display',
    bodyFont: 'Public Sans',
    radiusPx: 6,
    containerMaxPx: 1160,
    headerLayout: 'center',
    headerBehavior: 'standard',
    showAnnouncementBar: false,
    announcementText: 'Issue 14 is out now · Weekly essays delivered every Sunday morning.',
    showHeaderSearch: false,
    showHeaderCart: false,
    footerColumns: 3,
    showFooterNewsletter: true,
    navItems: ['Home', 'Blog', 'Contact Us'],
    hero: {
      eyebrow: 'Issue 14 · Independent Publishing',
      headline: 'Slow journalism on craft, cities, and everyday culture',
      subheadline:
        'Longform reporting, photo essays, and reader conversations designed with generous typography and zero pop-up clutter.',
      primaryCta: 'Read Latest Issue',
      secondaryCta: 'Subscribe Free',
    },
    features: [
      {
        title: 'Comfortable Reading Rhythm',
        description:
          'Calibrated 68-character line widths and crisp serif headlines keep longform articles effortless on any screen.',
        metric: '16px–18px measure',
      },
      {
        title: 'Structured Topic Archives',
        description:
          'Organize issues, columns, and author dossiers with native WordPress categories and clean archive grids.',
        metric: 'Zero clutter UI',
      },
      {
        title: 'Built-In Reader Growth',
        description:
          'Clean footer newsletter signup and pitch submission forms styled natively to match your masthead.',
        metric: '28k weekly readers',
      },
    ],
    recentPostsHeading: 'Latest Dispatches & Columns',
    recentPostsSubheading:
      'Multi-column native WordPress posts grid styled cleanly for essays, interviews, and field notes.',
    recentPostsItems: [
      {
        category: 'Food & Craft',
        title: 'The Quiet Revival of Wood-Fired Grain Mills',
        excerpt:
          'Regional bakers across Northern Europe are rebuilding stone-milled supply chains one harvest at a time.',
        meta: 'Feature · 9 min read',
        imageIndex: 1,
      },
      {
        category: 'Cities',
        title: 'How Pocket Courtyards Cool Dense Neighborhoods',
        excerpt:
          'Measuring microclimates inside five shaded public passages retrofitted with permeable stone and native trees.',
        meta: 'Urbanism · 6 min read',
        imageIndex: 0,
      },
      {
        category: 'Books',
        title: 'Notes on Keeping a Paper Commonplace Book',
        excerpt:
          'Why tactile indexing still outperforms digital bookmarks when synthesizing a year of reading.',
        meta: 'Essay · 5 min read',
        imageIndex: 2,
      },
    ],
    formaForgeSection: {
      heading: 'Pitch a Story or Letter to the Editor',
      subheading:
        'We welcome reported essays, visual dispatches, and reader feedback for upcoming quarterly issues.',
      submitLabel: 'Submit Pitch',
      consentNote: 'Our editorial desk reviews all pitches every Tuesday.',
      fields: [
        {
          label: 'Writer Name',
          name: 'writer_name',
          type: 'text',
          placeholder: 'Nadia Okafor',
          required: true,
        },
        {
          label: 'Email Address',
          name: 'email',
          type: 'email',
          placeholder: 'nadia@press.example',
          required: true,
        },
        {
          label: 'Section',
          name: 'section',
          type: 'select',
          placeholder: 'Select section',
          required: true,
          options: ['Longform Feature', 'Photo Essay', 'Book Review', 'Letter to the Editor'],
        },
        {
          label: 'Pitch Summary',
          name: 'pitch',
          type: 'textarea',
          placeholder: 'Outline your angle, reporting plan, and estimated word count...',
          required: true,
        },
      ],
    },
    shopHeading: 'Print Editions & Back Issues',
    shopSubheading: 'Optional quarterly print issues powered by WooCommerce.',
    shopProducts: DEFAULT_THEME_BLUEPRINT.shopProducts,
    courseHeading: 'Writing Workshops',
    courseSubheading: 'Optional editorial courses powered by LearnDash 3.0.',
    courseItems: DEFAULT_THEME_BLUEPRINT.courseItems,
    footerTagline: 'Fieldwork Dispatch — Independent Essays, Reporting & Quarterly Print.',
    recommendedModules: {
      slideStudioPro: true,
      recentPosts: true,
      formaForge: true,
      woocommerce: true,
      learnDash: true,
    },
  },
  {
    id: 'portfolio',
    label: 'Portfolio & Creative Studio',
    shortDesc: 'Visual showcase, case studies & commissions',
    defaultPreviewPage: 'home',
    themeName: 'Atelier Nord',
    description:
      'A serene, gallery-paced WordPress 6.7+ portfolio theme for architects, designers, photographers, and creative studios.',
    tags: ['portfolio', 'minimal', 'full-site-editing', 'accessible-ready', 'responsive'],
    recommendedPaletteId: 'nordic-stone',
    layoutStyle: 'minimal-studio',
    displayFont: 'Fraunces',
    bodyFont: 'Plus Jakarta Sans',
    radiusPx: 6,
    containerMaxPx: 1200,
    headerLayout: 'left',
    headerBehavior: 'sticky',
    showAnnouncementBar: false,
    announcementText: 'Now booking Q2 commissions · Complimentary studio consultations available.',
    showHeaderSearch: false,
    showHeaderCart: false,
    footerColumns: 3,
    showFooterNewsletter: true,
    navItems: ['Home', 'Blog', 'Contact Us'],
    hero: DEFAULT_THEME_BLUEPRINT.hero,
    features: DEFAULT_THEME_BLUEPRINT.features,
    recentPostsHeading: DEFAULT_THEME_BLUEPRINT.recentPostsHeading,
    recentPostsSubheading: DEFAULT_THEME_BLUEPRINT.recentPostsSubheading,
    recentPostsItems: DEFAULT_THEME_BLUEPRINT.recentPostsItems,
    formaForgeSection: DEFAULT_THEME_BLUEPRINT.formaForgeSection,
    shopHeading: DEFAULT_THEME_BLUEPRINT.shopHeading,
    shopSubheading: DEFAULT_THEME_BLUEPRINT.shopSubheading,
    shopProducts: DEFAULT_THEME_BLUEPRINT.shopProducts,
    courseHeading: DEFAULT_THEME_BLUEPRINT.courseHeading,
    courseSubheading: DEFAULT_THEME_BLUEPRINT.courseSubheading,
    courseItems: DEFAULT_THEME_BLUEPRINT.courseItems,
    footerTagline: DEFAULT_THEME_BLUEPRINT.footerTagline,
    recommendedModules: {
      slideStudioPro: true,
      recentPosts: true,
      formaForge: true,
      woocommerce: true,
      learnDash: true,
    },
  },
];

export function getWizardArchetype(siteType: WizardSiteType): WizardSiteArchetype {
  return WIZARD_SITE_ARCHETYPES.find((item) => item.id === siteType) ?? WIZARD_SITE_ARCHETYPES[0];
}

export function getWizardPalette(paletteId: string): WizardPalettePreset {
  return WIZARD_PALETTES.find((item) => item.id === paletteId) ?? WIZARD_PALETTES[0];
}

export function detectMatchingPaletteId(colors: ThemeColors): string {
  const match = WIZARD_PALETTES.find(
    (preset) =>
      preset.colors.background.toUpperCase() === colors.background.toUpperCase() &&
      preset.colors.primary.toUpperCase() === colors.primary.toUpperCase() &&
      preset.colors.accent.toUpperCase() === colors.accent.toUpperCase() &&
      preset.colors.ink.toUpperCase() === colors.ink.toUpperCase(),
  );
  return match ? match.id : 'custom';
}

export function syncNavItemsForModules(
  currentNav: string[],
  wooEnabled: boolean,
  learnDashEnabled: boolean,
): string[] {
  const next = currentNav.filter(Boolean);
  const hasShop = next.some((item) => item.toLowerCase() === 'shop');
  const hasCourses = next.some((item) => item.toLowerCase() === 'courses');
  const isContactItem = (item: string) => {
    const lower = item.toLowerCase().trim();
    return lower === 'contact' || lower === 'contact us';
  };

  let updated = [...next];
  if (wooEnabled && !hasShop) {
    const contactIdx = updated.findIndex(isContactItem);
    if (contactIdx >= 0) {
      updated.splice(contactIdx, 0, 'Shop');
    } else {
      updated.push('Shop');
    }
  } else if (!wooEnabled && hasShop && updated.length > 3) {
    updated = updated.filter((item) => item.toLowerCase() !== 'shop');
  }

  if (learnDashEnabled && !hasCourses) {
    const contactIdx = updated.findIndex(isContactItem);
    if (contactIdx >= 0) {
      updated.splice(contactIdx, 0, 'Courses');
    } else {
      updated.push('Courses');
    }
  } else if (!learnDashEnabled && hasCourses && updated.length > 3) {
    updated = updated.filter((item) => item.toLowerCase() !== 'courses');
  }

  return updated.slice(0, 5);
}

export function applyWizardPalette(
  current: WordPressThemeBlueprint,
  paletteId: string,
): WordPressThemeBlueprint {
  const preset = getWizardPalette(paletteId);
  return normalizeBlueprint(
    {
      ...current,
      colors: { ...preset.colors },
      darkMode: {
        ...current.darkMode,
        colors: deriveDarkPaletteFromLight(preset.colors),
      },
      updatedAt: new Date().toISOString(),
    },
    DEFAULT_THEME_BLUEPRINT,
  );
}

export function applyWizardSiteArchetype(
  current: WordPressThemeBlueprint,
  siteType: WizardSiteType,
  options?: { preserveCustomCopy?: boolean },
): WordPressThemeBlueprint {
  const archetype = getWizardArchetype(siteType);
  const palette = getWizardPalette(archetype.recommendedPaletteId);
  const preserveCopy = Boolean(options?.preserveCustomCopy);

  const nextThemeName = preserveCopy ? current.themeName : archetype.themeName;
  const nextSlug = preserveCopy ? current.slug : sanitizeSlug(archetype.themeName, 'pressforge-theme');

  return normalizeBlueprint(
    {
      ...current,
      themeName: nextThemeName,
      slug: nextSlug,
      description: preserveCopy ? current.description : archetype.description,
      tags: [...archetype.tags],
      layoutStyle: archetype.layoutStyle,
      navItems: [...archetype.navItems],
      colors: { ...palette.colors },
      typography: {
        ...current.typography,
        displayFont: archetype.displayFont,
        bodyFont: archetype.bodyFont,
        radiusPx: archetype.radiusPx,
        containerMaxPx: archetype.containerMaxPx,
      },
      chrome: {
        headerLayout: archetype.headerLayout,
        headerBehavior: archetype.headerBehavior,
        showAnnouncementBar: archetype.showAnnouncementBar,
        announcementText: preserveCopy ? current.chrome.announcementText : archetype.announcementText,
        showHeaderSearch: archetype.showHeaderSearch,
        showHeaderCart: archetype.showHeaderCart,
        showHeaderDarkToggle: false,
        footerColumns: archetype.footerColumns,
        showFooterNewsletter: archetype.showFooterNewsletter,
        headerWidgets: undefined,
        footerWidgets: undefined,
      },
      darkMode: {
        strategy: current.darkMode.strategy,
        colors: deriveDarkPaletteFromLight(palette.colors),
      },
      hero: preserveCopy ? current.hero : { ...archetype.hero },
      features: preserveCopy ? current.features : archetype.features.map((f) => ({ ...f })),
      recentPostsConfig: {
        ...(current.recentPostsConfig ?? DEFAULT_THEME_BLUEPRINT.recentPostsConfig!),
        enabled: archetype.recommendedModules.recentPosts,
      },
      recentPostsHeading: preserveCopy ? current.recentPostsHeading : archetype.recentPostsHeading,
      recentPostsSubheading: preserveCopy
        ? current.recentPostsSubheading
        : archetype.recentPostsSubheading,
      recentPostsItems: preserveCopy
        ? current.recentPostsItems
        : archetype.recentPostsItems.map((item) => ({ ...item })),
      formaForgeSection: preserveCopy
        ? current.formaForgeSection
        : {
            ...archetype.formaForgeSection,
            fields: archetype.formaForgeSection.fields.map((field) => ({
              ...field,
              options: field.options ? [...field.options] : undefined,
            })),
          },
      shopHeading: preserveCopy ? current.shopHeading : archetype.shopHeading,
      shopSubheading: preserveCopy ? current.shopSubheading : archetype.shopSubheading,
      shopProducts: preserveCopy
        ? current.shopProducts
        : archetype.shopProducts.map((p) => ({ ...p })),
      courseHeading: preserveCopy ? current.courseHeading : archetype.courseHeading,
      courseSubheading: preserveCopy ? current.courseSubheading : archetype.courseSubheading,
      courseItems: preserveCopy
        ? current.courseItems
        : archetype.courseItems.map((c) => ({ ...c })),
      footerTagline: preserveCopy ? current.footerTagline : archetype.footerTagline,
      plugins: {
        ...current.plugins,
        slideStudioPro: {
          ...current.plugins.slideStudioPro,
          enabled: archetype.recommendedModules.slideStudioPro,
        },
        formaForge: {
          ...current.plugins.formaForge,
          enabled: archetype.recommendedModules.formaForge,
        },
      },
      ecosystem: {
        ...current.ecosystem,
        woocommerce: {
          ...current.ecosystem.woocommerce,
          enabled: archetype.recommendedModules.woocommerce,
        },
        learnDash: {
          ...current.ecosystem.learnDash,
          enabled: archetype.recommendedModules.learnDash,
        },
      },
      updatedAt: new Date().toISOString(),
    },
    DEFAULT_THEME_BLUEPRINT,
  );
}
