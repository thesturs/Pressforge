import JSZip from 'jszip';
import type {
  ThemeAuditFinding,
  ThemeCompatibilityChecks,
  ThemeMergeSummary,
  ThemeUpgradeFileEntry,
  ThemeUpgradeOptions,
  ThemeUpgradeResult,
  UploadedThemeAnalysis,
  UploadedThemeHeaders,
} from '../types/theme';
import { escapePhpSingleQuoted, sanitizeSlug } from './sanitizers';

export const MAX_THEME_ZIP_BYTES = 25 * 1024 * 1024; // 25 MB compressed archive cap
export const MAX_THEME_ZIP_ENTRIES = 1500;
export const MAX_THEME_ZIP_UNCOMPRESSED_BYTES = 60 * 1024 * 1024; // 60 MB uncompressed safety cap
const MAX_SCANNED_TEXT_FILE_BYTES = 512 * 1024; // 512 KB per text file scanned

const WP_TARGET_VERSION = '6.7';
const PHP_TARGET_VERSION = '8.1';

const JUNK_FILE_PATTERNS = [
  /^__MACOSX\//i,
  /(?:^|\/)__MACOSX\//i,
  /(?:^|\/)\.DS_Store$/i,
  /(?:^|\/)Thumbs\.db$/i,
  /(?:^|\/)desktop\.ini$/i,
  /(?:^|\/)\._[^/]+$/,
  /\.(?:bak|orig|swp|swo|tmp)$/i,
];

const DEMO_CLUTTER_PATTERNS = [
  /(?:^|\/)(?:demo|sample|dummy)[-_]?(?:content|data|import|posts|widgets|customizer)\.(?:xml|json|wie|dat|txt|sql)$/i,
  /(?:^|\/)demo[-_]?content\//i,
  /(?:^|\/)sample[-_]?data\//i,
  /(?:^|\/)(?:install|setup)[-_]?demo\.(?:txt|html)$/i,
];

const DEPRECATED_PHP_WP_RULES: Array<{
  id: string;
  pattern: RegExp;
  title: string;
  detail: string;
}> = [
  {
    id: 'php-create-function',
    pattern: /\bcreate_function\s*\(/,
    title: 'Removed PHP API: create_function()',
    detail:
      'Removed in PHP 8.0. Replace with standard anonymous closures (`function () { ... }`) to prevent fatal errors on PHP 8.1+.',
  },
  {
    id: 'php-mysql-ext',
    pattern: /\bmysql_(?:connect|query|fetch_assoc|fetch_array|select_db|real_escape_string)\s*\(/,
    title: 'Removed PHP API: legacy mysql_* functions',
    detail:
      'Removed in PHP 7.0+. Use WordPress `$wpdb->prepare()` and `$wpdb->get_results()` instead.',
  },
  {
    id: 'php-ereg',
    pattern: /\b(?:ereg|eregi|ereg_replace|split)\s*\(/,
    title: 'Removed PHP API: POSIX regex/split functions',
    detail: 'Removed in PHP 7.0+. Replace with `preg_match()`, `preg_replace()`, or `explode()`.',
  },
  {
    id: 'wp-get-settings',
    pattern: /\bget_settings\s*\(/,
    title: 'Deprecated WordPress API: get_settings()',
    detail: 'Deprecated since WP 2.1. Replace with `get_option()`.',
  },
  {
    id: 'wp-screen-icon',
    pattern: /\bscreen_icon\s*\(/,
    title: 'Deprecated WordPress API: screen_icon()',
    detail: 'Deprecated since WP 3.8. Safe to remove in modern admin pages.',
  },
  {
    id: 'wp-get-theme-data',
    pattern: /\bget_theme_data\s*\(/,
    title: 'Deprecated WordPress API: get_theme_data()',
    detail: 'Deprecated since WP 3.4. Replace with `wp_get_theme()`.',
  },
  {
    id: 'wp-bloginfo-url',
    pattern: /\b(?:get_)?bloginfo\s*\(\s*['"](?:url|home|siteurl|stylesheet_directory|template_directory)['"]\s*\)/,
    title: 'Legacy bloginfo() URL parameter',
    detail:
      'Prefer `home_url()`, `site_url()`, `get_stylesheet_directory_uri()`, or `get_template_directory_uri()` for proper escaping and child theme support.',
  },
  {
    id: 'wp-specialchars',
    pattern: /\b(?:wp_specialchars|clean_url|attribute_escape)\s*\(/,
    title: 'Deprecated escaping helper',
    detail: 'Replace with modern `esc_html()`, `esc_url()`, or `esc_attr()`.',
  },
];

const DEBUG_LEFTOVER_RULES: Array<{
  id: string;
  pattern: RegExp;
  title: string;
  detail: string;
}> = [
  {
    id: 'php-var-dump',
    pattern: /\b(?:var_dump|print_r)\s*\(/,
    title: 'Debug output call detected',
    detail:
      'Debug dump calls can expose internal objects or break HTML layout in production. Review and guard behind `WP_DEBUG` or remove manually.',
  },
  {
    id: 'js-console-log',
    pattern: /\bconsole\.log\s*\(/,
    title: 'Console debug statement detected',
    detail: 'Non-essential `console.log()` calls can be trimmed in production theme scripts.',
  },
];

const VENDOR_NOTICE_RULES: Array<{
  id: string;
  pattern: RegExp;
  title: string;
  detail: string;
}> = [
  {
    id: 'vendor-update-checker',
    pattern:
      /\b(?:pre_set_site_transient_update_themes|PluginUpdateChecker|Puc_v4_Factory|EDD_Theme_Updater)\b/,
    title: 'Custom remote theme updater hook detected',
    detail:
      'Discontinued vendor update endpoints can slow down wp-admin if the remote domain is offline. Listed for manual owner review (not modified automatically).',
  },
  {
    id: 'vendor-license-trial-notice',
    pattern:
      /\b(?:activate_license|license_key|theme_license|trial_expired|is_trial|purchase_code|envato_market)\b/i,
    title: 'Vendor license or trial notice reference detected',
    detail:
      'Detected a license/trial reference in theme code. PressForge Studio preserves licensing code untouched and flags its location here for manual review.',
  },
];

const SAFE_HTTP_DOMAINS = [
  'w3.org',
  'gmpg.org',
  'schema.org',
  'wordpress.org',
  'gnu.org',
  'xmlns.com',
  'localhost',
  '127.0.0.1',
  'example.com',
  'example.org',
];

export function isUnsafeZipEntryPath(entryPath: string): boolean {
  if (!entryPath || entryPath.includes('\0')) return true;
  if (entryPath.startsWith('/') || entryPath.startsWith('\\')) return true;
  if (/^[a-zA-Z]:/.test(entryPath)) return true;
  if (entryPath.includes('\\')) return true;
  const segments = entryPath.split('/');
  return segments.some((seg) => seg === '..');
}

export function isZipMagicBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false;
  return (
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07) &&
    (bytes[3] === 0x04 || bytes[3] === 0x06 || bytes[3] === 0x08)
  );
}

function compareSemverLoose(current: string, target: string): number {
  const parse = (v: string) =>
    v
      .trim()
      .replace(/^[^0-9]*/, '')
      .split('.')
      .slice(0, 3)
      .map((part) => {
        const n = parseInt(part, 10);
        return Number.isFinite(n) ? n : 0;
      });
  const a = parse(current);
  const b = parse(target);
  for (let i = 0; i < 3; i += 1) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    if (av !== bv) return av - bv;
  }
  return 0;
}

export function parseWordPressStyleHeaders(styleCss: string): UploadedThemeHeaders {
  const commentMatch = styleCss.match(/\/\*[\s\S]*?\*\//);
  const block = commentMatch ? commentMatch[0] : styleCss.slice(0, 2000);

  const readField = (fieldName: string): string => {
    const regex = new RegExp(`^[ \\t/*#@]*${fieldName}\\s*:\\s*(.+)$`, 'im');
    const match = block.match(regex);
    return match ? match[1].replace(/\*\/$/, '').trim().slice(0, 240) : '';
  };

  return {
    themeName: readField('Theme Name') || 'Uploaded WordPress Theme',
    themeUri: readField('Theme URI'),
    author: readField('Author') || 'Theme Author',
    description: readField('Description'),
    version: readField('Version') || '1.0.0',
    requiresAtLeast: readField('Requires at least'),
    testedUpTo: readField('Tested up to'),
    requiresPhp: readField('Requires PHP'),
    license: readField('License'),
    textDomain: readField('Text Domain'),
    template: readField('Template'),
  };
}

function isJunkPath(relPath: string): boolean {
  return JUNK_FILE_PATTERNS.some((pattern) => pattern.test(relPath));
}

function isDemoClutterPath(relPath: string): boolean {
  return DEMO_CLUTTER_PATTERNS.some((pattern) => pattern.test(relPath));
}

function findLineNumber(content: string, index: number): number {
  if (index <= 0) return 1;
  let line = 1;
  for (let i = 0; i < index && i < content.length; i += 1) {
    if (content.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function scanTextFileForFindings(
  relPath: string,
  content: string,
  findings: ThemeAuditFinding[],
): void {
  const isPhp = relPath.toLowerCase().endsWith('.php');
  const isJs = relPath.toLowerCase().endsWith('.js');
  const isCss = relPath.toLowerCase().endsWith('.css');

  if (isPhp) {
    for (const rule of DEPRECATED_PHP_WP_RULES) {
      const m = rule.pattern.exec(content);
      if (m) {
        findings.push({
          id: `${rule.id}:${relPath}`,
          category: 'deprecated',
          severity: 'review',
          title: rule.title,
          detail: rule.detail,
          filePath: relPath,
          line: findLineNumber(content, m.index),
        });
      }
    }

    for (const rule of VENDOR_NOTICE_RULES) {
      const m = rule.pattern.exec(content);
      if (m) {
        findings.push({
          id: `${rule.id}:${relPath}`,
          category: 'cleanup',
          severity: 'review',
          title: rule.title,
          detail: rule.detail,
          filePath: relPath,
          line: findLineNumber(content, m.index),
        });
      }
    }
  }

  for (const rule of DEBUG_LEFTOVER_RULES) {
    if (rule.id === 'php-var-dump' && !isPhp) continue;
    if (rule.id === 'js-console-log' && !isJs) continue;
    const m = rule.pattern.exec(content);
    if (m) {
      findings.push({
        id: `${rule.id}:${relPath}`,
        category: 'deprecated',
        severity: 'review',
        title: rule.title,
        detail: rule.detail,
        filePath: relPath,
        line: findLineNumber(content, m.index),
      });
    }
  }

  if (isPhp || isCss || isJs) {
    const httpRegex = /http:\/\/([a-zA-Z0-9.-]+)/g;
    let match: RegExpExecArray | null;
    while ((match = httpRegex.exec(content)) !== null) {
      const host = match[1].toLowerCase();
      const isSafe = SAFE_HTTP_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
      if (!isSafe) {
        findings.push({
          id: `legacy-http:${relPath}`,
          category: 'deprecated',
          severity: 'review',
          title: `Unencrypted external URL (http://${host})`,
          detail:
            'Legacy `http://` external URLs can trigger mixed-content warnings or point to discontinued domains. Review and update to `https://` or self-host locally.',
          filePath: relPath,
          line: findLineNumber(content, match.index),
        });
        break;
      }
    }
  }
}

export async function analyzeThemeZip(
  input: ArrayBuffer | Uint8Array,
  fileName: string,
): Promise<UploadedThemeAnalysis> {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  let sourceBuffer: ArrayBuffer;
  if (input instanceof ArrayBuffer) {
    sourceBuffer = input;
  } else {
    sourceBuffer = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(sourceBuffer).set(bytes);
  }

  if (bytes.byteLength === 0) {
    throw new Error('The uploaded ZIP file is empty.');
  }
  if (bytes.byteLength > MAX_THEME_ZIP_BYTES) {
    throw new Error('Theme ZIP exceeds the 25 MB safety limit. Please upload a smaller archive.');
  }
  if (!isZipMagicBytes(bytes)) {
    throw new Error('The selected file is not a valid ZIP archive.');
  }

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(sourceBuffer);
  } catch {
    throw new Error('Could not unpack the ZIP archive. Please verify the file is not corrupted.');
  }

  const allEntries = Object.values(zip.files);
  if (allEntries.length === 0) {
    throw new Error('The uploaded ZIP archive does not contain any files.');
  }
  if (allEntries.length > MAX_THEME_ZIP_ENTRIES) {
    throw new Error(
      `Archive contains too many entries (${allEntries.length}). Maximum supported is ${MAX_THEME_ZIP_ENTRIES}.`,
    );
  }

  // Validate every entry path against path traversal before reading any file
  for (const entry of allEntries) {
    if (isUnsafeZipEntryPath(entry.name)) {
      throw new Error(
        `Archive rejected for security: unsafe file path detected ("${entry.name.slice(0, 80)}").`,
      );
    }
  }

  // Locate WordPress theme root via style.css
  const styleCandidates = allEntries
    .filter((entry) => !entry.dir && /(?:^|\/)style\.css$/i.test(entry.name))
    .filter((entry) => !isJunkPath(entry.name))
    .sort((a, b) => a.name.split('/').length - b.name.split('/').length);

  if (styleCandidates.length === 0) {
    throw new Error(
      'No WordPress theme style.css was found inside this ZIP. Make sure you upload a valid WordPress theme package.',
    );
  }

  let rootEntry = styleCandidates[0];
  let originalStyleCss = '';
  for (const candidate of styleCandidates) {
    const text = await candidate.async('string');
    if (/Theme Name\s*:/i.test(text)) {
      rootEntry = candidate;
      originalStyleCss = text;
      break;
    }
    if (!originalStyleCss) {
      originalStyleCss = text;
    }
  }

  const lastSlash = rootEntry.name.lastIndexOf('/');
  const rootPrefix = lastSlash >= 0 ? rootEntry.name.slice(0, lastSlash + 1) : '';
  const headers = parseWordPressStyleHeaders(originalStyleCss);
  const folderName = rootPrefix ? rootPrefix.replace(/\/$/, '').split('/').pop() || '' : '';
  const slug = sanitizeSlug(
    headers.textDomain || folderName || headers.themeName,
    'upgraded-wp-theme',
  );

  const templateFiles: string[] = [];
  const relativeFilePaths: string[] = [];
  const textFileMap: Record<string, string> = {};
  const junkFilePaths: string[] = [];
  const demoClutterPaths: string[] = [];
  const staticFindings: ThemeAuditFinding[] = [];

  let totalUncompressedBytes = 0;
  let totalFiles = 0;
  let originalThemeJson: string | null = null;
  let originalFunctionsPhp: string | null = null;
  let combinedPhpSignals = '';
  let headerPhpContent = '';

  for (const entry of allEntries) {
    if (entry.dir) continue;

    // Check archive-wide junk first (e.g. __MACOSX outside theme root)
    if (isJunkPath(entry.name)) {
      junkFilePaths.push(entry.name);
      continue;
    }

    if (rootPrefix && !entry.name.startsWith(rootPrefix)) {
      continue;
    }

    const relPath = rootPrefix ? entry.name.slice(rootPrefix.length) : entry.name;
    if (!relPath) continue;
    totalFiles += 1;
    relativeFilePaths.push(relPath);

    if (isDemoClutterPath(relPath)) {
      demoClutterPaths.push(entry.name);
    }

    const lower = relPath.toLowerCase();
    if (lower.endsWith('.php') || lower === 'theme.json' || lower === 'style.css') {
      templateFiles.push(relPath);
    }

    const isInspectableText =
      lower === 'theme.json' ||
      lower === 'functions.php' ||
      lower === 'header.php' ||
      lower.endsWith('.php') ||
      lower.endsWith('.css') ||
      lower.endsWith('.js') ||
      lower.endsWith('.json') ||
      lower.endsWith('.html');

    if (!isInspectableText) {
      // Track approximate binary size safely without decoding giant binaries unnecessarily
      const metaSize = (entry as unknown as { _data?: { uncompressedSize?: number } })._data
        ?.uncompressedSize;
      if (typeof metaSize === 'number' && metaSize > 0) {
        totalUncompressedBytes += metaSize;
        if (totalUncompressedBytes > MAX_THEME_ZIP_UNCOMPRESSED_BYTES) {
          throw new Error('Archive exceeds the 60 MB uncompressed size limit.');
        }
      }
      continue;
    }

    const rawBytes = await entry.async('uint8array');
    totalUncompressedBytes += rawBytes.byteLength;
    if (totalUncompressedBytes > MAX_THEME_ZIP_UNCOMPRESSED_BYTES) {
      throw new Error('Archive exceeds the 60 MB uncompressed size limit.');
    }

    if (rawBytes.byteLength > MAX_SCANNED_TEXT_FILE_BYTES) {
      continue;
    }

    const textContent = new TextDecoder('utf-8', { fatal: false }).decode(rawBytes);

    if (Object.keys(textFileMap).length < 220) {
      textFileMap[relPath] = textContent;
    }

    if (lower === 'theme.json') {
      originalThemeJson = textContent;
    } else if (lower === 'functions.php') {
      originalFunctionsPhp = textContent;
    } else if (lower === 'header.php') {
      headerPhpContent = textContent;
    }

    if (lower.endsWith('.php')) {
      combinedPhpSignals += `\n${textContent}`;
    }

    if (staticFindings.length < 60 && lower !== 'style.css') {
      scanTextFileForFindings(relPath, textContent, staticFindings);
    }
  }

  let themeJsonVersion: number | null = null;
  if (originalThemeJson) {
    try {
      const parsedJson = JSON.parse(originalThemeJson) as { version?: unknown };
      if (typeof parsedJson.version === 'number') {
        themeJsonVersion = parsedJson.version;
      }
    } catch {
      staticFindings.push({
        id: 'invalid-theme-json',
        category: 'modernization',
        severity: 'review',
        title: 'Existing theme.json contains invalid JSON syntax',
        detail:
          'We detected a `theme.json` file that could not be parsed cleanly. Review syntax before merging or use Child Theme mode.',
        filePath: 'theme.json',
      });
    }
  }

  const checks: ThemeCompatibilityChecks = {
    hasThemeJson: originalThemeJson !== null,
    themeJsonVersion,
    hasFunctionsPhp: originalFunctionsPhp !== null,
    hasWooCommerceSupport:
      /add_theme_support\s*\(\s*['"]woocommerce['"]\s*\)/i.test(combinedPhpSignals) ||
      templateFiles.some((f) => f.toLowerCase().startsWith('woocommerce/')),
    hasLearnDashSupport:
      /learndash|ld30|sfwd-courses/i.test(combinedPhpSignals) ||
      templateFiles.some((f) => f.toLowerCase().includes('learndash')),
    hasElementorSupport: /elementor_theme_do_location|elementor\/theme\/register_locations/i.test(
      combinedPhpSignals,
    ),
    hasPageBuilderSupport:
      /elementor|fl_builder|bricks|et_builder|generate_before_header|kadence_before_header|astra_header/i.test(
        combinedPhpSignals,
      ),
    hasWpBodyOpen:
      !headerPhpContent || /\bwp_body_open\s*\(\s*\)/i.test(headerPhpContent),
    hasTitleTagSupport: /add_theme_support\s*\(\s*['"]title-tag['"]\s*\)/i.test(combinedPhpSignals),
    hasHtml5Support: /add_theme_support\s*\(\s*['"]html5['"]/i.test(combinedPhpSignals),
    hasBlockStylesSupport: /add_theme_support\s*\(\s*['"](?:wp-block-styles|align-wide)['"]\s*\)/i.test(
      combinedPhpSignals,
    ),
    isChildTheme: Boolean(headers.template),
  };

  if (headerPhpContent && !checks.hasWpBodyOpen) {
    staticFindings.push({
      id: 'missing-wp-body-open',
      category: 'modernization',
      severity: 'review',
      title: 'Missing wp_body_open() hook in header.php',
      detail:
        'WordPress 5.2+ expects `<?php wp_body_open(); ?>` right after `<body>` for accessibility skip links and plugin scripts. Add manually right after the opening `<body>` tag.',
      filePath: 'header.php',
    });
  }

  return {
    archiveFileName: fileName.slice(0, 120),
    archiveSizeBytes: bytes.byteLength,
    rootPrefix,
    slug,
    totalFiles,
    templateFiles: templateFiles.sort().slice(0, 120),
    relativeFilePaths: relativeFilePaths.sort(),
    textFileMap,
    headers,
    checks,
    staticFindings,
    junkFilePaths,
    demoClutterPaths,
    originalStyleCss,
    originalThemeJson,
    originalFunctionsPhp,
    sourceBuffer,
  };
}

export function createDefaultUpgradeOptions(
  analysis: UploadedThemeAnalysis,
  childAnalysis?: UploadedThemeAnalysis | null,
): ThemeUpgradeOptions {
  const hasWoo =
    analysis.checks.hasWooCommerceSupport || Boolean(childAnalysis?.checks.hasWooCommerceSupport);
  const hasLd =
    analysis.checks.hasLearnDashSupport || Boolean(childAnalysis?.checks.hasLearnDashSupport);
  const hasBuilders =
    analysis.checks.hasPageBuilderSupport || Boolean(childAnalysis?.checks.hasPageBuilderSupport);
  const junkCount = analysis.junkFilePaths.length + (childAnalysis?.junkFilePaths.length ?? 0);
  const demoCount =
    analysis.demoClutterPaths.length + (childAnalysis?.demoClutterPaths.length ?? 0);

  return {
    strategy: childAnalysis ? 'merge-child-parent' : 'in-place',
    wpModernStandards: true,
    woocommerceCompat: !hasWoo,
    learnDashCompat: !hasLd,
    pageBuilderHooks: !hasBuilders,
    cleanJunkFiles: junkCount > 0,
    cleanDemoClutter: demoCount > 0,
    childThemeName: `${analysis.headers.themeName} Modernized`,
    mergedThemeName: childAnalysis
      ? `${childAnalysis.headers.themeName} Standalone`
      : `${analysis.headers.themeName} Standalone`,
  };
}

function updateStyleCssHeaders(
  originalCss: string,
  slug: string,
  headers: UploadedThemeHeaders,
): string {
  const commentMatch = originalCss.match(/\/\*[\s\S]*?\*\//);
  if (!commentMatch) {
    return `/*\nTheme Name: ${headers.themeName}\nVersion: ${headers.version}\nRequires at least: ${WP_TARGET_VERSION}\nTested up to: ${WP_TARGET_VERSION}\nRequires PHP: ${PHP_TARGET_VERSION}\nText Domain: ${slug}\n*/\n\n${originalCss}`;
  }

  let block = commentMatch[0];
  const upsertHeader = (key: string, value: string, shouldUpdate: boolean) => {
    const regex = new RegExp(`^([ \\t/*#@]*${key}\\s*:\\s*)(.+)$`, 'im');
    if (regex.test(block)) {
      if (shouldUpdate) {
        block = block.replace(regex, `$1${value}`);
      }
      return;
    }
    block = block.replace(/\s*\*\/$/, `\n${key}: ${value}\n*/`);
  };

  const needsRequiresWp =
    !headers.requiresAtLeast || compareSemverLoose(headers.requiresAtLeast, WP_TARGET_VERSION) < 0;
  const needsTestedUpTo =
    !headers.testedUpTo || compareSemverLoose(headers.testedUpTo, WP_TARGET_VERSION) < 0;
  const needsRequiresPhp =
    !headers.requiresPhp || compareSemverLoose(headers.requiresPhp, PHP_TARGET_VERSION) < 0;

  upsertHeader('Requires at least', WP_TARGET_VERSION, needsRequiresWp);
  upsertHeader('Tested up to', WP_TARGET_VERSION, needsTestedUpTo);
  upsertHeader('Requires PHP', PHP_TARGET_VERSION, needsRequiresPhp);
  if (!headers.textDomain) {
    upsertHeader('Text Domain', slug, true);
  }

  return originalCss.replace(commentMatch[0], block);
}

function buildModernThemeJson(existingRaw: string | null): string {
  const baseDefaults = {
    $schema: 'https://schemas.wp.org/wp/6.7/theme.json',
    version: 3,
    settings: {
      appearanceTools: true,
      useRootPaddingAwareAlignments: true,
      layout: {
        contentSize: '820px',
        wideSize: '1200px',
      },
      typography: {
        fluid: true,
      },
    },
  };

  if (!existingRaw) {
    return `${JSON.stringify(baseDefaults, null, 2)}\n`;
  }

  try {
    const parsed = JSON.parse(existingRaw) as Record<string, unknown>;
    const existingSettings =
      parsed.settings && typeof parsed.settings === 'object' && !Array.isArray(parsed.settings)
        ? (parsed.settings as Record<string, unknown>)
        : {};
    const existingLayout =
      existingSettings.layout &&
      typeof existingSettings.layout === 'object' &&
      !Array.isArray(existingSettings.layout)
        ? (existingSettings.layout as Record<string, unknown>)
        : {};
    const existingTypography =
      existingSettings.typography &&
      typeof existingSettings.typography === 'object' &&
      !Array.isArray(existingSettings.typography)
        ? (existingSettings.typography as Record<string, unknown>)
        : {};

    const merged = {
      ...parsed,
      $schema: 'https://schemas.wp.org/wp/6.7/theme.json',
      version: 3,
      settings: {
        ...existingSettings,
        appearanceTools:
          typeof existingSettings.appearanceTools === 'boolean'
            ? existingSettings.appearanceTools
            : true,
        useRootPaddingAwareAlignments:
          typeof existingSettings.useRootPaddingAwareAlignments === 'boolean'
            ? existingSettings.useRootPaddingAwareAlignments
            : true,
        layout: {
          contentSize: existingLayout.contentSize ?? '820px',
          wideSize: existingLayout.wideSize ?? '1200px',
          ...existingLayout,
        },
        typography: {
          fluid:
            typeof existingTypography.fluid === 'boolean' ? existingTypography.fluid : true,
          ...existingTypography,
        },
      },
    };
    return `${JSON.stringify(merged, null, 2)}\n`;
  } catch {
    return `${JSON.stringify(baseDefaults, null, 2)}\n`;
  }
}

function buildModernCompatPhp(
  slug: string,
  options: ThemeUpgradeOptions,
  checks: ThemeCompatibilityChecks,
): string {
  const fnPrefix = sanitizeSlug(slug, 'theme').replace(/-/g, '_');
  const safeSlug = escapePhpSingleQuoted(slug);

  const setupLines: string[] = [];
  if (options.wpModernStandards) {
    setupLines.push(
      `        if ( ! current_theme_supports( 'title-tag' ) ) {`,
      `            add_theme_support( 'title-tag' );`,
      `        }`,
      `        if ( ! current_theme_supports( 'post-thumbnails' ) ) {`,
      `            add_theme_support( 'post-thumbnails' );`,
      `        }`,
      `        if ( ! current_theme_supports( 'html5' ) ) {`,
      `            add_theme_support( 'html5', array( 'search-form', 'comment-form', 'comment-list', 'gallery', 'caption', 'style', 'script' ) );`,
      `        }`,
      `        if ( ! current_theme_supports( 'responsive-embeds' ) ) {`,
      `            add_theme_support( 'responsive-embeds' );`,
      `        }`,
      `        if ( ! current_theme_supports( 'align-wide' ) ) {`,
      `            add_theme_support( 'align-wide' );`,
      `        }`,
      `        if ( ! current_theme_supports( 'wp-block-styles' ) ) {`,
      `            add_theme_support( 'wp-block-styles' );`,
      `        }`,
    );
  }

  if (options.woocommerceCompat) {
    setupLines.push(
      `        if ( class_exists( 'WooCommerce' ) && ! current_theme_supports( 'woocommerce' ) ) {`,
      `            add_theme_support( 'woocommerce', array(`,
      `                'thumbnail_image_width' => 420,`,
      `                'single_image_width'    => 760,`,
      `                'product_grid'          => array( 'default_columns' => 3, 'min_columns' => 2, 'max_columns' => 4 ),`,
      `            ) );`,
      `            add_theme_support( 'wc-product-gallery-zoom' );`,
      `            add_theme_support( 'wc-product-gallery-lightbox' );`,
      `            add_theme_support( 'wc-product-gallery-slider' );`,
      `        }`,
    );
  }

  const enqueueLines: string[] = [];
  if (options.woocommerceCompat) {
    enqueueLines.push(
      `        if ( class_exists( 'WooCommerce' ) ) {`,
      `            wp_enqueue_style( '${safeSlug}-pf-woocommerce', get_stylesheet_directory_uri() . '/assets/css/pressforge-woocommerce.css', array(), '1.5.0' );`,
      `        }`,
    );
  }
  if (options.learnDashCompat) {
    enqueueLines.push(
      `        if ( defined( 'LEARNDASH_VERSION' ) ) {`,
      `            wp_enqueue_style( '${safeSlug}-pf-learndash', get_stylesheet_directory_uri() . '/assets/css/pressforge-learndash.css', array(), '1.5.0' );`,
      `        }`,
    );
  }
  if (options.pageBuilderHooks) {
    enqueueLines.push(
      `        wp_enqueue_style( '${safeSlug}-pf-builders', get_stylesheet_directory_uri() . '/assets/css/pressforge-builders.css', array(), '1.5.0' );`,
    );
  }

  const builderBlock = options.pageBuilderHooks
    ? `
/**
 * Guarded Elementor Pro Theme Builder locations (non-destructive).
 */
if ( ! function_exists( '${fnPrefix}_pf_register_elementor_locations' ) ) {
    function ${fnPrefix}_pf_register_elementor_locations( $elementor_theme_manager ) {
        if ( method_exists( $elementor_theme_manager, 'register_all_core_location' ) ) {
            $elementor_theme_manager->register_all_core_location();
        }
    }
}
add_action( 'elementor/theme/register_locations', '${fnPrefix}_pf_register_elementor_locations', 20 );
`
    : '';

  const learnDashBodyClass = options.learnDashCompat
    ? `
/**
 * Add non-invasive LearnDash 3.0 styling scope class only when LearnDash is active.
 */
if ( ! function_exists( '${fnPrefix}_pf_learndash_body_class' ) ) {
    function ${fnPrefix}_pf_learndash_body_class( $classes ) {
        if ( defined( 'LEARNDASH_VERSION' ) ) {
            $classes[] = 'pf-ld30-compat';
        }
        return $classes;
    }
}
add_filter( 'body_class', '${fnPrefix}_pf_learndash_body_class' );
`
    : '';

  return `<?php
/**
 * PressForge Studio — Non-Destructive WordPress 6.7+ Compatibility Module
 *
 * Every declaration is guarded with function_exists() and current_theme_supports()
 * so existing parent theme templates, hooks, and customizers remain unaffected.
 * Detected baseline: theme.json=${checks.hasThemeJson ? 'yes' : 'no'}, WooCommerce=${checks.hasWooCommerceSupport ? 'yes' : 'no'}, LearnDash=${checks.hasLearnDashSupport ? 'yes' : 'no'}.
 *
 * @package ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

if ( ! function_exists( '${fnPrefix}_pf_modern_setup' ) ) {
    function ${fnPrefix}_pf_modern_setup() {
${setupLines.length > 0 ? setupLines.join('\n') : '        // All selected theme supports already declared.'}
    }
}
add_action( 'after_setup_theme', '${fnPrefix}_pf_modern_setup', 25 );

if ( ! function_exists( '${fnPrefix}_pf_enqueue_compat_assets' ) ) {
    function ${fnPrefix}_pf_enqueue_compat_assets() {
${enqueueLines.length > 0 ? enqueueLines.join('\n') : '        // No additional scoped stylesheets selected.'}
    }
}
add_action( 'wp_enqueue_scripts', '${fnPrefix}_pf_enqueue_compat_assets', 30 );
${builderBlock}${learnDashBodyClass}`;
}

function buildScopedWooCommerceCss(): string {
  return `/* PressForge Studio — Non-Destructive WooCommerce Compatibility Styles */
.woocommerce ul.products,
.woocommerce-page ul.products {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 1.5rem;
}

.woocommerce ul.products::before,
.woocommerce ul.products::after {
  display: none;
}

.woocommerce ul.products li.product,
.woocommerce-page ul.products li.product {
  width: auto;
  margin: 0;
  float: none;
}

.woocommerce ul.products li.product img {
  width: 100%;
  height: auto;
  border-radius: 6px;
}

.woocommerce #respond input#submit,
.woocommerce a.button,
.woocommerce button.button,
.woocommerce input.button {
  border-radius: 6px;
  font-weight: 600;
  line-height: 1.3;
  padding: 0.7rem 1.2rem;
}

.woocommerce-page .woocommerce-cart-form table.shop_table {
  border-collapse: collapse;
  width: 100%;
}
`;
}

function buildScopedLearnDashCss(): string {
  return `/* PressForge Studio — Non-Destructive LearnDash 3.0 (LD30) Compatibility Styles */
.pf-ld30-compat .learndash-wrapper {
  font-family: inherit;
  line-height: 1.65;
}

.pf-ld30-compat .learndash-wrapper .ld-progress .ld-progress-bar {
  border-radius: 999px;
  overflow: hidden;
}

.pf-ld30-compat .learndash-wrapper .ld-item-list .ld-item-list-item {
  border-radius: 8px;
}

.pf-ld30-compat .ld-course-list-items.row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 1.5rem;
}

.pf-ld30-compat .ld-course-list-items .ld_course_grid {
  width: auto;
  max-width: none;
}
`;
}

function buildScopedPageBuildersCss(): string {
  return `/* PressForge Studio — Non-Destructive Page Builder Canvas Compatibility */
.elementor-page .site-main,
.fl-builder .site-main,
.bricks-is-frontend .site-main,
.et_pb_pagebuilder_layout .site-main {
  max-width: 100%;
}

.alignwide {
  max-width: 1200px;
  margin-left: auto;
  margin-right: auto;
}

.alignfull {
  width: 100%;
  max-width: 100%;
}
`;
}

function phpHasNamespaceDeclaration(phpCode: string): boolean {
  return /^\s*namespace\s+[A-Za-z_\\][A-Za-z0-9_\\]*\s*(?:;|\{)/m.test(phpCode);
}

function appendGuardedLoaderToFunctionsPhp(originalFunctionsPhp: string | null): string {
  const isNamespaced = Boolean(originalFunctionsPhp && phpHasNamespaceDeclaration(originalFunctionsPhp));
  const fnPrefix = isNamespaced ? '\\' : '';
  const loaderSnippet = `// PressForge Studio: Guarded WordPress 6.7+ compatibility loader (non-destructive)
$pf_compat_file = ${fnPrefix}trailingslashit( ${fnPrefix}get_stylesheet_directory() ) . 'inc/pressforge-modern-compat.php';
if ( ${fnPrefix}file_exists( $pf_compat_file ) ) {
    require_once $pf_compat_file;
}
`;

  if (!originalFunctionsPhp) {
    return `<?php\n/**\n * Theme functions and definitions.\n */\n\nif ( ! defined( 'ABSPATH' ) ) {\n    exit;\n}\n\n${loaderSnippet}`;
  }

  if (originalFunctionsPhp.includes('inc/pressforge-modern-compat.php')) {
    return originalFunctionsPhp;
  }

  const trimmed = originalFunctionsPhp.trimEnd();
  if (trimmed.endsWith('?>')) {
    const withoutClosing = trimmed.slice(0, -2).trimEnd();
    return `${withoutClosing}\n\n${loaderSnippet}?>\n`;
  }

  return `${trimmed}\n\n${loaderSnippet}`;
}

/**
 * Safely inserts the modular child functions.php loader at the TOP of the merged
 * functions.php (after <?php, leading comments, declare(), namespace, and top-level use
 * statements) so child code executes BEFORE parent code—matching WordPress's exact
 * child-first load order for pluggable `if ( ! function_exists(...) )` overrides.
 */
function prependModularChildFunctionsLoader(parentFunctionsPhp: string | null): string {
  if (!parentFunctionsPhp || !parentFunctionsPhp.trim()) {
    return `<?php
/**
 * Merged theme functions and definitions.
 * Child theme functions load first to preserve WordPress pluggable override order.
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

// PressForge Studio: Child theme functions module (runs first to preserve override order)
$pf_merged_child_file = trailingslashit( get_stylesheet_directory() ) . 'inc/pressforge-merged-child-functions.php';
if ( file_exists( $pf_merged_child_file ) ) {
    require_once $pf_merged_child_file;
}
`;
  }

  if (parentFunctionsPhp.includes('inc/pressforge-merged-child-functions.php')) {
    return parentFunctionsPhp;
  }

  const isNamespaced = phpHasNamespaceDeclaration(parentFunctionsPhp);
  const fnPrefix = isNamespaced ? '\\' : '';
  const childLoaderBlock = `// PressForge Studio: Child theme functions module (loaded first to preserve WordPress override order)
$pf_merged_child_file = ${fnPrefix}trailingslashit( ${fnPrefix}get_stylesheet_directory() ) . 'inc/pressforge-merged-child-functions.php';
if ( ${fnPrefix}file_exists( $pf_merged_child_file ) ) {
    require_once $pf_merged_child_file;
}`;

  const lines = parentFunctionsPhp.split(/\r?\n/);
  let insertAfterIndex = -1;
  let seenPhpOpen = false;
  let inBlockComment = false;

  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!seenPhpOpen) {
      if (trimmed.startsWith('<?php')) {
        seenPhpOpen = true;
        insertAfterIndex = i;
        // Handle single-line `<?php declare(strict_types=1);` or `<?php /* comment */`
        const afterOpen = trimmed.slice(5).trim();
        if (afterOpen.startsWith('/*') && !afterOpen.includes('*/')) {
          inBlockComment = true;
        }
        continue;
      }
      if (trimmed === '') continue;
      // Non-PHP content before <?php — stop and prepend a clean PHP tag above everything
      break;
    }

    if (inBlockComment) {
      insertAfterIndex = i;
      if (trimmed.includes('*/')) {
        inBlockComment = false;
      }
      continue;
    }

    if (trimmed === '' || trimmed.startsWith('//') || trimmed.startsWith('#')) {
      insertAfterIndex = i;
      continue;
    }

    if (trimmed.startsWith('/*')) {
      insertAfterIndex = i;
      if (!trimmed.includes('*/')) {
        inBlockComment = true;
      }
      continue;
    }

    // Must stay above executable code in PHP: declare(), namespace, and top-level use imports
    if (
      /^declare\s*\([^)]*\)\s*;/i.test(trimmed) ||
      /^namespace\s+[A-Za-z_\\][A-Za-z0-9_\\]*\s*;/i.test(trimmed) ||
      /^use\s+(?:function\s+|const\s+)?[A-Za-z_\\][A-Za-z0-9_\\,\s{}as]+;/i.test(trimmed)
    ) {
      insertAfterIndex = i;
      continue;
    }

    break;
  }

  if (!seenPhpOpen) {
    return `<?php\n${childLoaderBlock}\n?>\n${parentFunctionsPhp}`;
  }

  const before = lines.slice(0, insertAfterIndex + 1).join('\n');
  const after = lines.slice(insertAfterIndex + 1).join('\n');
  return `${before}\n\n${childLoaderBlock}\n\n${after}`;
}

interface PhpDeclaredSymbol {
  kind: 'function' | 'class' | 'constant';
  name: string;
  filePath: string;
  line: number;
  isGuarded: boolean;
}

function extractPhpDeclaredSymbols(filePath: string, phpCode: string): PhpDeclaredSymbol[] {
  const symbols: PhpDeclaredSymbol[] = [];
  const lines = phpCode.split(/\r?\n/);

  for (let i = 0; i < lines.length; i += 1) {
    const lineText = lines[i];
    const trimmed = lineText.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('#')) {
      continue;
    }

    const prevWindow = lines.slice(Math.max(0, i - 5), i + 1).join('\n');

    // Function declarations (skip class methods that carry visibility modifiers or leading heavy indentation inside classes)
    const fnMatch = lineText.match(/^\s*function\s+&?\s*([A-Za-z_][A-Za-z0-9_]*)\s*\(/);
    if (fnMatch) {
      const name = fnMatch[1];
      if (!name.startsWith('__')) {
        const guardRegex = new RegExp(`function_exists\\s*\\(\\s*['"]\\\\?${name}['"]\\s*\\)`, 'i');
        symbols.push({
          kind: 'function',
          name,
          filePath,
          line: i + 1,
          isGuarded: guardRegex.test(prevWindow),
        });
      }
    }

    // Class / Interface / Trait declarations
    const classMatch = lineText.match(
      /^\s*(?:abstract\s+|final\s+|readonly\s+)*(?:class|interface|trait)\s+([A-Za-z_][A-Za-z0-9_]*)\b/,
    );
    if (classMatch) {
      const name = classMatch[1];
      const guardRegex = new RegExp(
        `(?:class|interface|trait)_exists\\s*\\(\\s*['"]\\\\?${name}['"]\\s*\\)`,
        'i',
      );
      symbols.push({
        kind: 'class',
        name,
        filePath,
        line: i + 1,
        isGuarded: guardRegex.test(prevWindow),
      });
    }

    // Top-level define('CONST_NAME', ...)
    const defMatch = lineText.match(/\bdefine\s*\(\s*['"]([A-Z0-9_]{3,})['"]\s*,/);
    if (defMatch) {
      const name = defMatch[1];
      const guardRegex = new RegExp(`defined\\s*\\(\\s*['"]${name}['"]\\s*\\)`, 'i');
      symbols.push({
        kind: 'constant',
        name,
        filePath,
        line: i + 1,
        isGuarded: guardRegex.test(prevWindow),
      });
    }
  }

  return symbols;
}

function collectThemePhpSymbols(analysis: UploadedThemeAnalysis): PhpDeclaredSymbol[] {
  const result: PhpDeclaredSymbol[] = [];
  for (const [relPath, content] of Object.entries(analysis.textFileMap)) {
    const lower = relPath.toLowerCase();
    if (lower === 'functions.php' || (lower.startsWith('inc/') && lower.endsWith('.php'))) {
      result.push(...extractPhpDeclaredSymbols(relPath, content));
    }
  }
  return result;
}

function stripLeadingCssHeaderComment(css: string): string {
  return css.replace(/^\s*\/\*[\s\S]*?\*\/\s*/, '');
}

function mergeParentAndChildStyleCss(
  parentAnalysis: UploadedThemeAnalysis,
  childAnalysis: UploadedThemeAnalysis,
  mergedName: string,
  mergedSlug: string,
  applyWpModern: boolean,
): { mergedCss: string; strippedImportLine: string | null } {
  const parentBody = stripLeadingCssHeaderComment(parentAnalysis.originalStyleCss).trim();
  let childBody = stripLeadingCssHeaderComment(childAnalysis.originalStyleCss).trim();

  let strippedImportLine: string | null = null;
  const importRegex = /^@import\s+(?:url\(\s*)?['"]?\.\.\/[^)'"\n]+style\.css['"]?\s*\)?\s*;\s*$/gim;
  const importMatch = childBody.match(importRegex);
  if (importMatch && importMatch.length > 0) {
    strippedImportLine = importMatch[0].trim();
    childBody = childBody.replace(importRegex, '').trim();
  }

  const requiresWp = applyWpModern
    ? WP_TARGET_VERSION
    : parentAnalysis.headers.requiresAtLeast || WP_TARGET_VERSION;
  const testedWp = applyWpModern
    ? WP_TARGET_VERSION
    : parentAnalysis.headers.testedUpTo || WP_TARGET_VERSION;
  const requiresPhp = applyWpModern
    ? PHP_TARGET_VERSION
    : parentAnalysis.headers.requiresPhp || PHP_TARGET_VERSION;

  const headerBlock = `/*
Theme Name: ${mergedName}
Author: ${childAnalysis.headers.author || parentAnalysis.headers.author || 'PressForge Studio'}
Description: Standalone merged theme combining ${parentAnalysis.headers.themeName} (v${parentAnalysis.headers.version}) and ${childAnalysis.headers.themeName} (v${childAnalysis.headers.version}).
Version: ${childAnalysis.headers.version || parentAnalysis.headers.version || '1.0.0'}
Requires at least: ${requiresWp}
Tested up to: ${testedWp}
Requires PHP: ${requiresPhp}
License: ${parentAnalysis.headers.license || childAnalysis.headers.license || 'GNU General Public License v2 or later'}
Text Domain: ${mergedSlug}
*/`;

  const sections: string[] = [headerBlock];
  if (parentBody) {
    sections.push(`/* === Parent Theme Styles (${parentAnalysis.headers.themeName}) === */\n${parentBody}`);
  }
  if (childBody) {
    sections.push(`/* === Child Theme Styles (${childAnalysis.headers.themeName}) === */\n${childBody}`);
  }

  return {
    mergedCss: `${sections.join('\n\n')}\n`,
    strippedImportLine,
  };
}

function deepMergeJsonObjects(
  base: Record<string, unknown>,
  override: Record<string, unknown>,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base };
  for (const [key, val] of Object.entries(override)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    const baseVal = result[key];
    if (
      val &&
      typeof val === 'object' &&
      !Array.isArray(val) &&
      baseVal &&
      typeof baseVal === 'object' &&
      !Array.isArray(baseVal)
    ) {
      result[key] = deepMergeJsonObjects(
        baseVal as Record<string, unknown>,
        val as Record<string, unknown>,
      );
    } else {
      result[key] = val;
    }
  }
  return result;
}

function mergeParentAndChildThemeJson(
  parentRaw: string | null,
  childRaw: string | null,
  applyWpModern: boolean,
): { mergedJson: string | null; parseError: boolean } {
  if (!parentRaw && !childRaw) {
    return {
      mergedJson: applyWpModern ? buildModernThemeJson(null) : null,
      parseError: false,
    };
  }

  try {
    const parentObj = parentRaw ? (JSON.parse(parentRaw) as Record<string, unknown>) : {};
    const childObj = childRaw ? (JSON.parse(childRaw) as Record<string, unknown>) : {};
    const combined = deepMergeJsonObjects(parentObj, childObj);
    const serialized = `${JSON.stringify(combined, null, 2)}\n`;
    return {
      mergedJson: applyWpModern ? buildModernThemeJson(serialized) : serialized,
      parseError: false,
    };
  } catch {
    return {
      mergedJson: applyWpModern ? buildModernThemeJson(childRaw || parentRaw) : childRaw || parentRaw,
      parseError: true,
    };
  }
}

function detectFileLanguage(relPath: string): ThemeUpgradeFileEntry['language'] {
  const lower = relPath.toLowerCase();
  if (lower.endsWith('.php')) return 'php';
  if (lower.endsWith('.css')) return 'css';
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.js')) return 'js';
  if (lower.endsWith('.html')) return 'html';
  return 'md';
}

export function buildChildAndParentMergePlan(
  parentAnalysis: UploadedThemeAnalysis,
  childAnalysis: UploadedThemeAnalysis,
  options: ThemeUpgradeOptions,
): ThemeUpgradeResult {
  const addedFiles: ThemeUpgradeFileEntry[] = [];
  const modifiedFiles: ThemeUpgradeFileEntry[] = [];
  const removedPaths: string[] = [];
  const findings: ThemeAuditFinding[] = [];

  const mergedName =
    options.mergedThemeName.trim() || `${childAnalysis.headers.themeName} Standalone`;
  const mergedSlug = sanitizeSlug(mergedName, `${parentAnalysis.slug}-merged`);

  const needsCompatModule =
    options.wpModernStandards ||
    options.woocommerceCompat ||
    options.learnDashCompat ||
    options.pageBuilderHooks;

  // 1. Validate Parent <-> Child Template match
  const declaredTemplate = childAnalysis.headers.template.trim().toLowerCase();
  const templateMismatch =
    Boolean(declaredTemplate) &&
    declaredTemplate !== parentAnalysis.slug.toLowerCase();

  if (templateMismatch) {
    findings.push({
      id: 'merge-template-mismatch',
      category: 'compatibility',
      severity: 'review',
      title: `Child Template header ("${childAnalysis.headers.template}") differs from Parent slug ("${parentAnalysis.slug}")`,
      detail:
        'Verify that you uploaded the matching Parent and Child theme ZIPs (or click Swap Parent & Child if reversed). Merge will still proceed cleanly if intentional.',
      filePath: 'style.css',
    });
  } else if (!declaredTemplate) {
    findings.push({
      id: 'merge-child-no-template-header',
      category: 'compatibility',
      severity: 'review',
      title: 'Uploaded Child ZIP does not declare a Template: header in style.css',
      detail:
        'Double-check that the right ZIP is in the Child slot. Merging still layers Child files on top of Parent files cleanly.',
      filePath: 'style.css',
    });
  }

  // 2. Static PHP symbol collision & path-shift audit across both themes
  const parentSymbols = collectThemePhpSymbols(parentAnalysis);
  const childSymbols = collectThemePhpSymbols(childAnalysis);
  const parentSymbolMap = new Map<string, PhpDeclaredSymbol>();
  for (const sym of parentSymbols) {
    parentSymbolMap.set(`${sym.kind}:${sym.name.toLowerCase()}`, sym);
  }

  const safePluggableOverrides: string[] = [];
  let collisionCount = 0;
  let pathWarningCount = 0;

  for (const childSym of childSymbols) {
    const key = `${childSym.kind}:${childSym.name.toLowerCase()}`;
    const parentSym = parentSymbolMap.get(key);
    if (!parentSym) continue;

    if (parentSym.isGuarded) {
      safePluggableOverrides.push(childSym.name);
      findings.push({
        id: `merge-pluggable-${childSym.kind}-${childSym.name}`,
        category: 'compatibility',
        severity: 'preserved',
        title: `Safe pluggable ${childSym.kind} override preserved: ${childSym.name}()`,
        detail: `Child runs before Parent via modular include, so Parent's guarded declaration in ${parentSym.filePath}:${parentSym.line} safely yields to the Child version.`,
        filePath: 'inc/pressforge-merged-child-functions.php',
        line: childSym.line,
      });
    } else {
      collisionCount += 1;
      findings.push({
        id: `merge-collision-${childSym.kind}-${childSym.name}`,
        category: 'deprecated',
        severity: 'review',
        title: `Unguarded duplicate PHP ${childSym.kind} detected: ${childSym.name}`,
        detail: `Declared in both Child (${childSym.filePath}:${childSym.line}) and Parent (${parentSym.filePath}:${parentSym.line}) without an existence guard. Wrap one in \`if ( ! ${childSym.kind === 'function' ? 'function_exists' : childSym.kind === 'class' ? 'class_exists' : 'defined'}( '${childSym.name}' ) )\` or rename to avoid a PHP fatal error.`,
        filePath:
          childSym.filePath === 'functions.php'
            ? 'inc/pressforge-merged-child-functions.php'
            : childSym.filePath,
        line: childSym.line,
      });
    }
  }

  // Scan relocated child functions.php for __DIR__/dirname(__FILE__) path shifts & redundant parent stylesheet enqueues
  if (childAnalysis.originalFunctionsPhp) {
    const childLines = childAnalysis.originalFunctionsPhp.split(/\r?\n/);
    for (let i = 0; i < childLines.length; i += 1) {
      const line = childLines[i];
      if (/\b__DIR__\b|\bdirname\s*\(\s*__FILE__\s*\)/i.test(line)) {
        pathWarningCount += 1;
        findings.push({
          id: `merge-child-dir-shift-${i + 1}`,
          category: 'compatibility',
          severity: 'review',
          title: 'Child functions.php uses __DIR__ or dirname(__FILE__)',
          detail:
            'Because child functions.php is isolated into `inc/pressforge-merged-child-functions.php`, `__DIR__` resolves to `/inc` instead of the theme root. Update this line to `get_stylesheet_directory()` or `dirname( __DIR__ )` if it loads files from the theme root.',
          filePath: 'inc/pressforge-merged-child-functions.php',
          line: i + 1,
        });
      }
      if (/get_template_directory_uri\s*\(\s*\)\s*\.\s*['"]\/style\.css['"]/i.test(line)) {
        pathWarningCount += 1;
        findings.push({
          id: `merge-child-parent-style-enqueue-${i + 1}`,
          category: 'cleanup',
          severity: 'review',
          title: 'Child functions.php manually enqueues parent style.css',
          detail:
            'Parent and Child CSS are now combined in the merged `style.css`. Review this `wp_enqueue_style()` call so the standalone stylesheet is not enqueued twice.',
          filePath: 'inc/pressforge-merged-child-functions.php',
          line: i + 1,
        });
      }
    }
  }

  // 3. Merge style.css (Standalone headers + Parent CSS + Child CSS cascade)
  const { mergedCss, strippedImportLine } = mergeParentAndChildStyleCss(
    parentAnalysis,
    childAnalysis,
    mergedName,
    mergedSlug,
    options.wpModernStandards,
  );
  modifiedFiles.push({
    path: 'style.css',
    language: 'css',
    status: 'modified',
    summary: `Standalone headers (Template removed) + Parent CSS followed by Child CSS cascade`,
    before: parentAnalysis.originalStyleCss,
    after: mergedCss,
  });
  findings.unshift({
    id: 'merge-style-css',
    category: 'modernization',
    severity: 'added',
    title: 'Merged Parent & Child style.css into standalone stylesheet',
    detail: strippedImportLine
      ? `Removed Template header, preserved Parent CSS followed by Child overrides, and stripped legacy parent import (\`${strippedImportLine}\`) to prevent double-loading.`
      : 'Removed Template header and preserved Parent CSS followed by Child CSS overrides in exact WordPress cascade order.',
    filePath: 'style.css',
  });

  // 4. Merge functions.php (Child-first modular include + untouched Parent code + optional compat loader)
  let mergedFunctionsPhp = parentAnalysis.originalFunctionsPhp;
  if (childAnalysis.originalFunctionsPhp && childAnalysis.originalFunctionsPhp.trim().length > 0) {
    addedFiles.push({
      path: 'inc/pressforge-merged-child-functions.php',
      language: 'php',
      status: 'added',
      summary: 'Original Child functions.php isolated verbatim and loaded before Parent PHP',
      after: childAnalysis.originalFunctionsPhp,
    });
    mergedFunctionsPhp = prependModularChildFunctionsLoader(mergedFunctionsPhp);
    findings.unshift({
      id: 'merge-functions-child-first',
      category: 'compatibility',
      severity: 'added',
      title: 'Preserved child-first functions.php load order via modular include',
      detail:
        'Isolated Child functions.php verbatim into `inc/pressforge-merged-child-functions.php` and loaded it at the top of `functions.php` before Parent code runs, keeping `function_exists()` overrides intact without altering existing PHP syntax.',
      filePath: 'functions.php',
    });
  }

  if (needsCompatModule) {
    mergedFunctionsPhp = appendGuardedLoaderToFunctionsPhp(mergedFunctionsPhp);
    const combinedChecks: ThemeCompatibilityChecks = {
      hasThemeJson: parentAnalysis.checks.hasThemeJson || childAnalysis.checks.hasThemeJson,
      themeJsonVersion:
        childAnalysis.checks.themeJsonVersion ?? parentAnalysis.checks.themeJsonVersion,
      hasFunctionsPhp: true,
      hasWooCommerceSupport:
        parentAnalysis.checks.hasWooCommerceSupport || childAnalysis.checks.hasWooCommerceSupport,
      hasLearnDashSupport:
        parentAnalysis.checks.hasLearnDashSupport || childAnalysis.checks.hasLearnDashSupport,
      hasElementorSupport:
        parentAnalysis.checks.hasElementorSupport || childAnalysis.checks.hasElementorSupport,
      hasPageBuilderSupport:
        parentAnalysis.checks.hasPageBuilderSupport || childAnalysis.checks.hasPageBuilderSupport,
      hasWpBodyOpen: childAnalysis.textFileMap['header.php']
        ? childAnalysis.checks.hasWpBodyOpen
        : parentAnalysis.checks.hasWpBodyOpen,
      hasTitleTagSupport:
        parentAnalysis.checks.hasTitleTagSupport || childAnalysis.checks.hasTitleTagSupport,
      hasHtml5Support: parentAnalysis.checks.hasHtml5Support || childAnalysis.checks.hasHtml5Support,
      hasBlockStylesSupport:
        parentAnalysis.checks.hasBlockStylesSupport || childAnalysis.checks.hasBlockStylesSupport,
      isChildTheme: false,
    };
    addedFiles.push({
      path: 'inc/pressforge-modern-compat.php',
      language: 'php',
      status: 'added',
      summary: 'Guarded WP 6.7+, WooCommerce, LearnDash 3.0 & Page Builder compatibility module',
      after: buildModernCompatPhp(mergedSlug, options, combinedChecks),
    });
  }

  if (mergedFunctionsPhp !== null) {
    if (parentAnalysis.originalFunctionsPhp) {
      if (mergedFunctionsPhp !== parentAnalysis.originalFunctionsPhp) {
        modifiedFiles.push({
          path: 'functions.php',
          language: 'php',
          status: 'modified',
          summary:
            'Prepends Child functions module before Parent code and appends optional guarded WP 6.7+ loader',
          before: parentAnalysis.originalFunctionsPhp,
          after: mergedFunctionsPhp,
        });
      }
    } else {
      addedFiles.push({
        path: 'functions.php',
        language: 'php',
        status: 'added',
        summary: 'Generated merged functions.php loading Child functions and compatibility modules',
        after: mergedFunctionsPhp,
      });
    }
  }

  // 5. Deep-merge theme.json (Child overrides Parent + optional v3 modernization)
  const { mergedJson, parseError } = mergeParentAndChildThemeJson(
    parentAnalysis.originalThemeJson,
    childAnalysis.originalThemeJson,
    options.wpModernStandards,
  );
  if (parseError) {
    findings.push({
      id: 'merge-theme-json-parse-error',
      category: 'modernization',
      severity: 'review',
      title: 'Could not deep-merge theme.json due to invalid JSON syntax',
      detail: 'Fallback used valid theme.json baseline. Verify custom JSON tokens manually.',
      filePath: 'theme.json',
    });
  }
  if (mergedJson) {
    if (parentAnalysis.originalThemeJson) {
      modifiedFiles.push({
        path: 'theme.json',
        language: 'json',
        status: 'modified',
        summary: 'Deep-merged Child theme.json onto Parent theme.json and upgraded to v3',
        before: parentAnalysis.originalThemeJson,
        after: mergedJson,
      });
    } else {
      addedFiles.push({
        path: 'theme.json',
        language: 'json',
        status: 'added',
        summary: 'Added merged WordPress 6.7+ theme.json v3',
        after: mergedJson,
      });
    }
  }

  // 6. Layer Child templates & assets on top of Parent (Child wins, record diffs!)
  const parentPathSet = new Set(parentAnalysis.relativeFilePaths);
  const overriddenTemplatePaths: string[] = [];
  const childDemoSet = new Set(
    childAnalysis.demoClutterPaths.map((p) =>
      childAnalysis.rootPrefix && p.startsWith(childAnalysis.rootPrefix)
        ? p.slice(childAnalysis.rootPrefix.length)
        : p,
    ),
  );

  for (const relPath of childAnalysis.relativeFilePaths) {
    const lower = relPath.toLowerCase();
    if (lower === 'style.css' || lower === 'functions.php' || lower === 'theme.json') {
      continue;
    }
    if (options.cleanDemoClutter && childDemoSet.has(relPath)) {
      continue;
    }

    const childText = childAnalysis.textFileMap[relPath];
    if (parentPathSet.has(relPath)) {
      overriddenTemplatePaths.push(relPath);
      if (childText !== undefined) {
        modifiedFiles.push({
          path: relPath,
          language: detectFileLanguage(relPath),
          status: 'modified',
          summary: `Child template/file overrides Parent version (WordPress precedence)`,
          before: parentAnalysis.textFileMap[relPath] ?? '(Binary or oversized parent file)',
          after: childText,
        });
      }
      findings.push({
        id: `merge-override-${relPath}`,
        category: 'compatibility',
        severity: 'preserved',
        title: `Child override applied: ${relPath}`,
        detail:
          'Child file takes precedence over the matching Parent file, matching exact WordPress template hierarchy. Inspect the Before/After diff to confirm.',
        filePath: relPath,
      });
    } else if (childText !== undefined && addedFiles.length < 40) {
      addedFiles.push({
        path: relPath,
        language: detectFileLanguage(relPath),
        status: 'added',
        summary: 'Child-only file carried into merged standalone theme',
        after: childText,
      });
    }
  }

  // 7. Optional scoped CSS modules
  if (options.woocommerceCompat) {
    addedFiles.push({
      path: 'assets/css/pressforge-woocommerce.css',
      language: 'css',
      status: 'added',
      summary: 'Scoped WooCommerce responsive grid & gallery styling',
      after: buildScopedWooCommerceCss(),
    });
  }
  if (options.learnDashCompat) {
    addedFiles.push({
      path: 'assets/css/pressforge-learndash.css',
      language: 'css',
      status: 'added',
      summary: 'Scoped LearnDash 3.0 (LD30) course grid & progress bar styling',
      after: buildScopedLearnDashCss(),
    });
  }
  if (options.pageBuilderHooks) {
    addedFiles.push({
      path: 'assets/css/pressforge-builders.css',
      language: 'css',
      status: 'added',
      summary: 'Elementor, Bricks, Beaver Builder & Divi full-width canvas support',
      after: buildScopedPageBuildersCss(),
    });
  }

  // 8. Safe archive clutter cleanup across both archives
  const allJunkPaths = [...parentAnalysis.junkFilePaths, ...childAnalysis.junkFilePaths];
  const allDemoPaths = [...parentAnalysis.demoClutterPaths, ...childAnalysis.demoClutterPaths];
  if (options.cleanJunkFiles && allJunkPaths.length > 0) {
    removedPaths.push(...allJunkPaths);
    findings.push({
      id: 'merge-cleaned-junk',
      category: 'cleanup',
      severity: 'cleaned',
      title: `Removed ${allJunkPaths.length} archive junk file${allJunkPaths.length === 1 ? '' : 's'} across Parent & Child`,
      detail: 'Stripped macOS/Windows metadata and backup files (__MACOSX, .DS_Store, Thumbs.db, .bak).',
    });
  }
  if (options.cleanDemoClutter && allDemoPaths.length > 0) {
    removedPaths.push(...allDemoPaths);
    findings.push({
      id: 'merge-cleaned-demo',
      category: 'cleanup',
      severity: 'cleaned',
      title: `Removed ${allDemoPaths.length} sample demo file${allDemoPaths.length === 1 ? '' : 's'}`,
      detail: 'Removed unused sample demo XML/TXT files without touching theme code.',
    });
  }

  // Include static audit findings from both themes (prefixing child-origin findings when helpful)
  const seenFindingIds = new Set(findings.map((f) => f.id));
  for (const pf of parentAnalysis.staticFindings) {
    if (pf.id === 'missing-wp-body-open' && childAnalysis.textFileMap['header.php'] && childAnalysis.checks.hasWpBodyOpen) {
      // Child header.php overrides parent header.php and already includes wp_body_open()!
      continue;
    }
    if (!seenFindingIds.has(`parent-${pf.id}`)) {
      seenFindingIds.add(`parent-${pf.id}`);
      findings.push({ ...pf, id: `parent-${pf.id}` });
    }
  }
  for (const cf of childAnalysis.staticFindings) {
    const mappedPath =
      cf.filePath === 'functions.php' ? 'inc/pressforge-merged-child-functions.php' : cf.filePath;
    if (!seenFindingIds.has(`child-${cf.id}`)) {
      seenFindingIds.add(`child-${cf.id}`);
      findings.push({ ...cf, id: `child-${cf.id}`, filePath: mappedPath });
    }
  }

  const mergeSummary: ThemeMergeSummary = {
    parentThemeName: parentAnalysis.headers.themeName,
    childThemeName: childAnalysis.headers.themeName,
    templateMismatch,
    overriddenTemplatePaths,
    safePluggableOverrides,
    collisionCount,
    pathWarningCount,
  };

  const reportMd = buildUpgradeReportMarkdown(
    parentAnalysis,
    options,
    addedFiles,
    modifiedFiles,
    removedPaths,
    findings,
    mergeSummary,
  );
  addedFiles.push({
    path: 'UPGRADE-REPORT.md',
    language: 'md',
    status: 'added',
    summary: 'Complete Child + Parent merge changelog, PHP collision report & migration checklist',
    after: reportMd,
  });

  return {
    strategy: 'merge-child-parent',
    outputSlug: mergedSlug,
    outputZipName: `${mergedSlug}.zip`,
    addedFiles,
    modifiedFiles,
    removedPaths,
    findings,
    upgradeReportMarkdown: reportMd,
    mergeSummary,
  };
}

export function buildThemeUpgradePlan(
  analysis: UploadedThemeAnalysis,
  options: ThemeUpgradeOptions,
  childAnalysis?: UploadedThemeAnalysis | null,
): ThemeUpgradeResult {
  if (options.strategy === 'merge-child-parent' && childAnalysis) {
    return buildChildAndParentMergePlan(analysis, childAnalysis, options);
  }

  const addedFiles: ThemeUpgradeFileEntry[] = [];
  const modifiedFiles: ThemeUpgradeFileEntry[] = [];
  const removedPaths: string[] = [];
  const findings: ThemeAuditFinding[] = [...analysis.staticFindings];

  if (options.strategy === 'in-place' && analysis.checks.isChildTheme) {
    findings.unshift({
      id: 'preserved-child-template-link',
      category: 'compatibility',
      severity: 'preserved',
      title: `Child Theme link preserved (Template: ${analysis.headers.template})`,
      detail:
        'Detected an existing Child Theme. All existing child templates, custom `functions.php` code, and the parent `Template:` header were preserved intact.',
      filePath: 'style.css',
    });
  }

  const needsCompatModule =
    options.wpModernStandards ||
    options.woocommerceCompat ||
    options.learnDashCompat ||
    options.pageBuilderHooks;

  if (options.strategy === 'child-theme') {
    const childName = options.childThemeName.trim() || `${analysis.headers.themeName} Modernized`;
    const childSlug = sanitizeSlug(childName, `${analysis.slug}-modernized`);
    const parentSlug = analysis.headers.template || analysis.slug;

    const childStyleCss = `/*
Theme Name: ${childName}
Description: Zero-touch WordPress 6.7+ modernized child theme for ${analysis.headers.themeName}. Leaves parent theme templates untouched while adding guarded compatibility modules.
Author: ${analysis.headers.author || 'PressForge Studio'}
Template: ${parentSlug}
Version: 1.0.0
Requires at least: ${WP_TARGET_VERSION}
Tested up to: ${WP_TARGET_VERSION}
Requires PHP: ${PHP_TARGET_VERSION}
Text Domain: ${childSlug}
*/
`;
    addedFiles.push({
      path: 'style.css',
      language: 'css',
      status: 'added',
      summary: `Child theme header referencing parent Template: ${parentSlug}`,
      after: childStyleCss,
    });

    const fnPrefix = childSlug.replace(/-/g, '_');
    const childFunctionsPhp = `<?php
/**
 * Zero-touch modernized child theme functions.
 * Parent theme (${parentSlug}) remains 100% unmodified.
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

if ( ! function_exists( '${fnPrefix}_enqueue_parent_styles' ) ) {
    function ${fnPrefix}_enqueue_parent_styles() {
        wp_enqueue_style( '${escapePhpSingleQuoted(parentSlug)}-parent-style', get_template_directory_uri() . '/style.css', array(), null );
        wp_enqueue_style( '${escapePhpSingleQuoted(childSlug)}-child-style', get_stylesheet_uri(), array( '${escapePhpSingleQuoted(parentSlug)}-parent-style' ), '1.0.0' );
    }
}
add_action( 'wp_enqueue_scripts', '${fnPrefix}_enqueue_parent_styles', 15 );

${needsCompatModule ? `$pf_compat_file = trailingslashit( get_stylesheet_directory() ) . 'inc/pressforge-modern-compat.php';\nif ( file_exists( $pf_compat_file ) ) {\n    require_once $pf_compat_file;\n}\n` : ''}`;

    addedFiles.push({
      path: 'functions.php',
      language: 'php',
      status: 'added',
      summary: 'Enqueues parent stylesheet safely and loads guarded compatibility module',
      after: childFunctionsPhp,
    });

    if (options.wpModernStandards) {
      addedFiles.push({
        path: 'theme.json',
        language: 'json',
        status: 'added',
        summary: 'WordPress 6.7+ theme.json v3 with appearanceTools and fluid typography',
        after: buildModernThemeJson(analysis.originalThemeJson),
      });
    }

    if (needsCompatModule) {
      addedFiles.push({
        path: 'inc/pressforge-modern-compat.php',
        language: 'php',
        status: 'added',
        summary: 'Guarded WP 6.7+, WooCommerce, LearnDash 3.0 & Page Builder hooks',
        after: buildModernCompatPhp(childSlug, options, analysis.checks),
      });
    }

    if (options.woocommerceCompat) {
      addedFiles.push({
        path: 'assets/css/pressforge-woocommerce.css',
        language: 'css',
        status: 'added',
        summary: 'Scoped WooCommerce responsive grid and button styles',
        after: buildScopedWooCommerceCss(),
      });
    }
    if (options.learnDashCompat) {
      addedFiles.push({
        path: 'assets/css/pressforge-learndash.css',
        language: 'css',
        status: 'added',
        summary: 'Scoped LearnDash 3.0 (LD30) wrapper and course grid styles',
        after: buildScopedLearnDashCss(),
      });
    }
    if (options.pageBuilderHooks) {
      addedFiles.push({
        path: 'assets/css/pressforge-builders.css',
        language: 'css',
        status: 'added',
        summary: 'Elementor, Bricks, Beaver Builder & Divi full-width canvas support',
        after: buildScopedPageBuildersCss(),
      });
    }

    findings.unshift({
      id: 'strategy-child-theme',
      category: 'modernization',
      severity: 'added',
      title: `Zero-Touch Child Theme ready (${childSlug})`,
      detail: `Parent theme "${analysis.headers.themeName}" stays 100% untouched. Install this child theme alongside the parent in WordPress Appearance → Themes.`,
    });

    const reportMd = buildUpgradeReportMarkdown(analysis, options, addedFiles, modifiedFiles, removedPaths, findings);
    addedFiles.push({
      path: 'UPGRADE-REPORT.md',
      language: 'md',
      status: 'added',
      summary: 'Complete audit and upgrade changelog for QA and version control',
      after: reportMd,
    });

    return {
      strategy: 'child-theme',
      outputSlug: childSlug,
      outputZipName: `${childSlug}.zip`,
      addedFiles,
      modifiedFiles,
      removedPaths,
      findings,
      upgradeReportMarkdown: reportMd,
    };
  }

  // IN-PLACE ADDITIVE UPGRADE
  if (options.wpModernStandards) {
    const updatedStyle = updateStyleCssHeaders(
      analysis.originalStyleCss,
      analysis.slug,
      analysis.headers,
    );
    if (updatedStyle !== analysis.originalStyleCss) {
      modifiedFiles.push({
        path: 'style.css',
        language: 'css',
        status: 'modified',
        summary: `Updated WordPress headers to WP ${WP_TARGET_VERSION} / PHP ${PHP_TARGET_VERSION} without touching CSS rules`,
        before: analysis.originalStyleCss,
        after: updatedStyle,
      });
      findings.unshift({
        id: 'updated-style-headers',
        category: 'modernization',
        severity: 'added',
        title: `Updated style.css headers to WordPress ${WP_TARGET_VERSION} / PHP ${PHP_TARGET_VERSION}`,
        detail: 'Preserved all existing custom CSS rules and original metadata while updating compatibility headers.',
        filePath: 'style.css',
      });
    } else {
      findings.unshift({
        id: 'preserved-style-headers',
        category: 'modernization',
        severity: 'preserved',
        title: 'style.css headers already meet WordPress 6.7+ / PHP 8.1+',
        detail: 'Existing theme headers are already current and were preserved verbatim.',
        filePath: 'style.css',
      });
    }

    const mergedThemeJson = buildModernThemeJson(analysis.originalThemeJson);
    if (analysis.originalThemeJson) {
      if (mergedThemeJson.trim() !== analysis.originalThemeJson.trim()) {
        modifiedFiles.push({
          path: 'theme.json',
          language: 'json',
          status: 'modified',
          summary: 'Non-destructively upgraded theme.json to v3 while preserving existing settings & styles',
          before: analysis.originalThemeJson,
          after: mergedThemeJson,
        });
      }
    } else {
      addedFiles.push({
        path: 'theme.json',
        language: 'json',
        status: 'added',
        summary: 'Added WordPress 6.7+ theme.json v3 with appearanceTools and fluid typography',
        after: mergedThemeJson,
      });
    }
  }

  if (needsCompatModule) {
    const updatedFunctions = appendGuardedLoaderToFunctionsPhp(analysis.originalFunctionsPhp);
    if (analysis.originalFunctionsPhp) {
      if (updatedFunctions !== analysis.originalFunctionsPhp) {
        modifiedFiles.push({
          path: 'functions.php',
          language: 'php',
          status: 'modified',
          summary: 'Appended single guarded require_once loader for inc/pressforge-modern-compat.php',
          before: analysis.originalFunctionsPhp,
          after: updatedFunctions,
        });
      }
    } else {
      addedFiles.push({
        path: 'functions.php',
        language: 'php',
        status: 'added',
        summary: 'Created clean functions.php loading inc/pressforge-modern-compat.php',
        after: updatedFunctions,
      });
    }

    addedFiles.push({
      path: 'inc/pressforge-modern-compat.php',
      language: 'php',
      status: 'added',
      summary: 'Guarded WP 6.7+, WooCommerce, LearnDash 3.0 & Page Builder compatibility module',
      after: buildModernCompatPhp(analysis.slug, options, analysis.checks),
    });
  }

  if (options.woocommerceCompat) {
    addedFiles.push({
      path: 'assets/css/pressforge-woocommerce.css',
      language: 'css',
      status: 'added',
      summary: 'Scoped WooCommerce responsive grid & gallery styling',
      after: buildScopedWooCommerceCss(),
    });
    findings.unshift({
      id: 'added-woo-compat',
      category: 'compatibility',
      severity: 'added',
      title: 'Added guarded WooCommerce compatibility',
      detail:
        'Declares WooCommerce support + gallery zoom/lightbox/slider only when WooCommerce is active and not already declared.',
      filePath: 'inc/pressforge-modern-compat.php',
    });
  } else if (analysis.checks.hasWooCommerceSupport) {
    findings.unshift({
      id: 'preserved-woo-compat',
      category: 'compatibility',
      severity: 'preserved',
      title: 'Existing WooCommerce support preserved',
      detail: 'Detected native WooCommerce integration in your theme and left it untouched.',
    });
  }

  if (options.learnDashCompat) {
    addedFiles.push({
      path: 'assets/css/pressforge-learndash.css',
      language: 'css',
      status: 'added',
      summary: 'Scoped LearnDash 3.0 (LD30) course grid & progress bar styling',
      after: buildScopedLearnDashCss(),
    });
    findings.unshift({
      id: 'added-ld-compat',
      category: 'compatibility',
      severity: 'added',
      title: 'Added guarded LearnDash 3.0 (LD30) compatibility',
      detail:
        'Adds scoped LD30 body class and responsive course grid styles only when LearnDash is installed.',
      filePath: 'inc/pressforge-modern-compat.php',
    });
  } else if (analysis.checks.hasLearnDashSupport) {
    findings.unshift({
      id: 'preserved-ld-compat',
      category: 'compatibility',
      severity: 'preserved',
      title: 'Existing LearnDash support preserved',
      detail: 'Detected native LearnDash templates/styles in your theme and left them untouched.',
    });
  }

  if (options.pageBuilderHooks) {
    addedFiles.push({
      path: 'assets/css/pressforge-builders.css',
      language: 'css',
      status: 'added',
      summary: 'Elementor, Bricks, Beaver Builder & Divi full-width canvas support',
      after: buildScopedPageBuildersCss(),
    });
    findings.unshift({
      id: 'added-builders-compat',
      category: 'compatibility',
      severity: 'added',
      title: 'Added Elementor, Bricks, Beaver & Divi compatibility hooks',
      detail: 'Registers guarded Elementor Pro locations and full-width canvas layout helpers.',
      filePath: 'inc/pressforge-modern-compat.php',
    });
  }

  if (options.cleanJunkFiles && analysis.junkFilePaths.length > 0) {
    removedPaths.push(...analysis.junkFilePaths);
    findings.push({
      id: 'cleaned-os-junk',
      category: 'cleanup',
      severity: 'cleaned',
      title: `Removed ${analysis.junkFilePaths.length} archive junk file${analysis.junkFilePaths.length === 1 ? '' : 's'}`,
      detail: 'Stripped macOS/Windows metadata and backup files (__MACOSX, .DS_Store, Thumbs.db, .bak).',
    });
  }

  if (options.cleanDemoClutter && analysis.demoClutterPaths.length > 0) {
    removedPaths.push(...analysis.demoClutterPaths);
    findings.push({
      id: 'cleaned-demo-clutter',
      category: 'cleanup',
      severity: 'cleaned',
      title: `Removed ${analysis.demoClutterPaths.length} sample demo file${analysis.demoClutterPaths.length === 1 ? '' : 's'}`,
      detail: 'Removed unused demo/sample XML/TXT files without touching any theme templates or PHP code.',
    });
  }

  const reportMd = buildUpgradeReportMarkdown(
    analysis,
    options,
    addedFiles,
    modifiedFiles,
    removedPaths,
    findings,
  );
  addedFiles.push({
    path: 'UPGRADE-REPORT.md',
    language: 'md',
    status: 'added',
    summary: 'Complete audit and upgrade changelog for QA and version control',
    after: reportMd,
  });

  return {
    strategy: 'in-place',
    outputSlug: analysis.slug,
    outputZipName: `${analysis.slug}-upgraded.zip`,
    addedFiles,
    modifiedFiles,
    removedPaths,
    findings,
    upgradeReportMarkdown: reportMd,
  };
}

function buildPhp81MigrationChecklist(
  analysis: UploadedThemeAnalysis,
  findings: ThemeAuditFinding[],
): string[] {
  const items: string[] = [];

  const reviewFindings = findings.filter((f) => f.severity === 'review');
  if (reviewFindings.length > 0) {
    for (const f of reviewFindings) {
      const location = f.filePath ? ` (\`${f.filePath}${f.line ? `:${f.line}` : ''}\`)` : '';
      items.push(`- [ ] **Review Finding${location}**: ${f.title} — ${f.detail}`);
    }
  }

  if (!analysis.checks.hasWpBodyOpen) {
    items.push(
      `- [ ] **Add \`wp_body_open()\` in \`header.php\`**: Immediately after \`<body <?php body_class(); ?>>\`, add \`<?php wp_body_open(); ?>\` for WordPress 5.2+/6.7+ plugin compatibility.`,
    );
  }

  items.push(
    `- [ ] **PHP 8.1+ Nullable String Safety**: Ensure \`esc_html()\`, \`esc_attr()\`, \`strpos()\`, \`strlen()\`, and \`preg_replace()\` never receive \`null\` directly (cast or default via \`$val ?? ''\`).`,
    `- [ ] **PHP 8.2+ Dynamic Properties**: Declare all class properties explicitly on custom widget/theme classes instead of assigning undeclared \`$this->prop\` fields at runtime.`,
    `- [ ] **Legacy Function Replacements**: Replace \`create_function()\` with anonymous closures (\`function () {}\`), \`each()\` with \`foreach\`, and \`get_bloginfo( 'url' )\` with \`home_url( '/' )\`.`,
    `- [ ] **Staging QA Pass**: Activate on a staging site with \`WP_DEBUG\` and \`WP_DEBUG_LOG\` enabled under PHP 8.1+ / 8.2+ and WordPress 6.7+, then verify Customizer, Menus, WooCommerce checkout, LearnDash lessons, and Page Builder templates.`,
  );

  return items;
}

function buildUpgradeReportMarkdown(
  analysis: UploadedThemeAnalysis,
  options: ThemeUpgradeOptions,
  addedFiles: ThemeUpgradeFileEntry[],
  modifiedFiles: ThemeUpgradeFileEntry[],
  removedPaths: string[],
  findings: ThemeAuditFinding[],
  mergeSummary?: ThemeMergeSummary,
): string {
  const migrationChecklist = buildPhp81MigrationChecklist(analysis, findings);
  const strategyLabel =
    options.strategy === 'merge-child-parent'
      ? 'Merge Child + Parent into Standalone Theme (child-first functions.php load order)'
      : options.strategy === 'child-theme'
        ? 'Zero-Touch Child Theme (parent untouched)'
        : 'In-Place Additive Upgrade';

  const mergeLines: string[] = mergeSummary
    ? [
        `## Child + Parent Merge Summary`,
        `- **Parent Theme**: ${mergeSummary.parentThemeName}`,
        `- **Child Theme**: ${mergeSummary.childThemeName}`,
        `- **functions.php Strategy**: Child code isolated verbatim into \`inc/pressforge-merged-child-functions.php\` and loaded BEFORE Parent PHP (exact WordPress child-first override order).`,
        `- **Safe Pluggable Overrides Preserved**: ${
          mergeSummary.safePluggableOverrides.length > 0
            ? mergeSummary.safePluggableOverrides.map((fn) => `\`${fn}()\``).join(', ')
            : 'None detected'
        }`,
        `- **Overridden Parent Templates/Files (${mergeSummary.overriddenTemplatePaths.length})**: ${
          mergeSummary.overriddenTemplatePaths.length > 0
            ? mergeSummary.overriddenTemplatePaths.map((p) => `\`${p}\``).join(', ')
            : 'None'
        }`,
        `- **Unguarded PHP Collisions Flagged**: ${mergeSummary.collisionCount}`,
        `- **Child Path / Enqueue Warnings Flagged**: ${mergeSummary.pathWarningCount}`,
        ``,
      ]
    : [];

  const lines: string[] = [
    `# PressForge Studio — Theme Upgrade & Audit Report`,
    ``,
    `- **Source Theme**: ${analysis.headers.themeName} (v${analysis.headers.version})`,
    `- **Strategy**: ${strategyLabel}`,
    `- **Target Standards**: WordPress ${WP_TARGET_VERSION}+ · PHP ${PHP_TARGET_VERSION}+ · theme.json v3`,
    `- **Generated**: ${new Date().toISOString()}`,
    ``,
    ...mergeLines,
    `## Added Files (${addedFiles.length})`,
    ...(addedFiles.length > 0
      ? addedFiles.map((f) => `- \`${f.path}\` — ${f.summary}`)
      : ['- None']),
    ``,
    `## Modified Files (${modifiedFiles.length})`,
    ...(modifiedFiles.length > 0
      ? modifiedFiles.map((f) => `- \`${f.path}\` — ${f.summary}`)
      : ['- None (all original parent files left untouched)']),
    ``,
    `## Removed Clutter Files (${removedPaths.length})`,
    ...(removedPaths.length > 0 ? removedPaths.map((p) => `- \`${p}\``) : ['- None']),
    ``,
    `## Audit Findings & Manual Review Items (${findings.length})`,
    ...findings.map(
      (f) =>
        `- **[${f.severity.toUpperCase()}]** ${f.title}${f.filePath ? ` (\`${f.filePath}${f.line ? `:${f.line}` : ''}\`)` : ''}: ${f.detail}`,
    ),
    ``,
    `## PHP 8.1+ & WordPress 6.7+ Developer Migration Checklist`,
    ...migrationChecklist,
    ``,
    `> Note: Existing template files, customizers, and commercial license/DRM checks are preserved untouched so your theme's existing compatibility is never broken.`,
  ];
  return `${lines.join('\n')}\n`;
}

export async function exportUpgradedThemeZip(
  analysis: UploadedThemeAnalysis,
  plan: ThemeUpgradeResult,
  childAnalysis?: UploadedThemeAnalysis | null,
): Promise<Blob> {
  const outZip = new JSZip();

  if (plan.strategy === 'child-theme') {
    const folder = outZip.folder(plan.outputSlug);
    if (!folder) {
      throw new Error('Could not initialize child theme ZIP folder.');
    }
    for (const file of plan.addedFiles) {
      folder.file(file.path, file.after);
    }
    return outZip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });
  }

  if (plan.strategy === 'merge-child-parent' && childAnalysis) {
    const parentZip = await JSZip.loadAsync(analysis.sourceBuffer);
    const childZip = await JSZip.loadAsync(childAnalysis.sourceBuffer);
    const removedSet = new Set(plan.removedPaths);
    const rootFolder = `${plan.outputSlug}/`;
    const modifiedMap = new Map(plan.modifiedFiles.map((f) => [f.path, f.after]));
    const addedMap = new Map(plan.addedFiles.map((f) => [f.path, f.after]));

    // 1. Copy every preserved Parent entry first
    for (const entry of Object.values(parentZip.files)) {
      if (entry.dir) continue;
      if (removedSet.has(entry.name) || isUnsafeZipEntryPath(entry.name)) continue;
      if (analysis.rootPrefix && !entry.name.startsWith(analysis.rootPrefix)) continue;

      const relPath = analysis.rootPrefix ? entry.name.slice(analysis.rootPrefix.length) : entry.name;
      if (!relPath) continue;

      if (modifiedMap.has(relPath) || addedMap.has(relPath)) continue;
      const content = await entry.async('uint8array');
      outZip.file(`${rootFolder}${relPath}`, content);
    }

    // 2. Layer preserved Child entries on top (Child wins for binary/asset overrides & child-only files)
    for (const entry of Object.values(childZip.files)) {
      if (entry.dir) continue;
      if (removedSet.has(entry.name) || isUnsafeZipEntryPath(entry.name)) continue;
      if (childAnalysis.rootPrefix && !entry.name.startsWith(childAnalysis.rootPrefix)) continue;

      const relPath = childAnalysis.rootPrefix
        ? entry.name.slice(childAnalysis.rootPrefix.length)
        : entry.name;
      if (!relPath) continue;

      const lower = relPath.toLowerCase();
      // Special merged files are written from modifiedMap / addedMap below
      if (lower === 'style.css' || lower === 'functions.php' || lower === 'theme.json') continue;
      if (modifiedMap.has(relPath) || addedMap.has(relPath)) continue;

      const content = await entry.async('uint8array');
      outZip.file(`${rootFolder}${relPath}`, content);
    }

    // 3. Write all merged/modified files and generated/isolated files
    for (const [relPath, text] of modifiedMap.entries()) {
      outZip.file(`${rootFolder}${relPath}`, text);
    }
    for (const [relPath, text] of addedMap.entries()) {
      outZip.file(`${rootFolder}${relPath}`, text);
    }

    return outZip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });
  }

  // In-place additive upgrade: clone every original entry cleanly, skipping removed paths
  const sourceZip = await JSZip.loadAsync(analysis.sourceBuffer);
  const removedSet = new Set(plan.removedPaths);
  const rootFolder = analysis.rootPrefix || `${analysis.slug}/`;
  const modifiedMap = new Map(plan.modifiedFiles.map((f) => [f.path, f.after]));

  for (const entry of Object.values(sourceZip.files)) {
    if (entry.dir) continue;
    if (removedSet.has(entry.name)) continue;
    if (isUnsafeZipEntryPath(entry.name)) continue;

    if (analysis.rootPrefix && !entry.name.startsWith(analysis.rootPrefix)) {
      continue;
    }

    const relPath = analysis.rootPrefix ? entry.name.slice(analysis.rootPrefix.length) : entry.name;
    if (!relPath) continue;

    if (modifiedMap.has(relPath)) {
      outZip.file(`${rootFolder}${relPath}`, modifiedMap.get(relPath)!);
      modifiedMap.delete(relPath);
    } else {
      const content = await entry.async('uint8array');
      outZip.file(`${rootFolder}${relPath}`, content);
    }
  }

  for (const [relPath, text] of modifiedMap.entries()) {
    outZip.file(`${rootFolder}${relPath}`, text);
  }
  for (const added of plan.addedFiles) {
    outZip.file(`${rootFolder}${added.path}`, added.after);
  }

  return outZip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

export function buildCompactAuditPayload(
  analysis: UploadedThemeAnalysis,
  options: ThemeUpgradeOptions,
) {
  return {
    themeName: analysis.headers.themeName.slice(0, 120),
    version: analysis.headers.version.slice(0, 32),
    requiresAtLeast: analysis.headers.requiresAtLeast.slice(0, 32),
    requiresPhp: analysis.headers.requiresPhp.slice(0, 32),
    strategy: options.strategy,
    checks: analysis.checks,
    templateFiles: analysis.templateFiles.slice(0, 40),
    findings: analysis.staticFindings.slice(0, 20).map((f) => ({
      category: f.category,
      severity: f.severity,
      title: f.title.slice(0, 140),
      filePath: f.filePath?.slice(0, 100),
    })),
  };
}

export async function createSampleLegacyThemeZip(): Promise<{
  buffer: ArrayBuffer;
  fileName: string;
}> {
  const zip = new JSZip();
  const root = zip.folder('heritage-classic');
  if (!root) {
    throw new Error('Could not build sample legacy theme ZIP.');
  }

  root.file(
    'style.css',
    `/*
Theme Name: Heritage Classic
Theme URI: http://legacy-themes.example.com/heritage-classic
Author: Studio Archive
Description: A classic multi-purpose WordPress 5.0 theme preserved for modernization testing.
Version: 2.1.4
Requires at least: 5.0
Tested up to: 5.4
Requires PHP: 7.2
License: GNU General Public License v2 or later
Text Domain: heritage-classic
*/

body {
  font-family: Georgia, serif;
  color: #1f2937;
  background: #ffffff;
  margin: 0;
}

.site-header {
  border-bottom: 1px solid #e5e7eb;
  padding: 20px 24px;
}
`,
  );

  root.file(
    'functions.php',
    `<?php
/**
 * Heritage Classic legacy theme functions.
 */

function heritage_classic_setup() {
    add_theme_support( 'title-tag' );
    add_theme_support( 'post-thumbnails' );
    register_nav_menus( array( 'primary' => __( 'Primary Menu', 'heritage-classic' ) ) );
}
add_action( 'after_setup_theme', 'heritage_classic_setup' );

if ( ! function_exists( 'heritage_classic_footer_credit' ) ) {
    function heritage_classic_footer_credit() {
        return 'Powered by Heritage Classic';
    }
}

function heritage_classic_format_badge( $label ) {
    return '<span class="badge">' . esc_html( $label ) . '</span>';
}

function heritage_classic_scripts() {
    wp_enqueue_style( 'heritage-classic-style', get_stylesheet_uri(), array(), '2.1.4' );
    // Legacy unencrypted CDN URL kept for audit detection
    wp_enqueue_style( 'heritage-legacy-font', 'http://fonts.googleapis.com/css?family=Merriweather:400,700' );
}
add_action( 'wp_enqueue_scripts', 'heritage_classic_scripts' );

function heritage_classic_legacy_notice() {
    $home = get_bloginfo( 'url' );
    error_log( 'Heritage Classic debug check: ' . $home );
}

// Legacy vendor update & license check hook (flagged for manual review, never removed)
add_filter( 'pre_set_site_transient_update_themes', 'heritage_classic_check_license_update' );
function heritage_classic_check_license_update( $transient ) {
    return $transient;
}
`,
  );

  root.file(
    'header.php',
    `<!DOCTYPE html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="<?php bloginfo( 'charset' ); ?>">
<meta name="viewport" content="width=device-width, initial-scale=1">
<?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
<header class="site-header">
  <a href="<?php echo esc_url( home_url( '/' ) ); ?>"><?php bloginfo( 'name' ); ?></a>
</header>
`,
  );

  root.file(
    'index.php',
    `<?php get_header(); ?>
<main id="primary" class="site-main">
<?php if ( have_posts() ) : while ( have_posts() ) : the_post(); ?>
  <article <?php post_class(); ?>>
    <h2><a href="<?php the_permalink(); ?>"><?php the_title(); ?></a></h2>
    <?php the_excerpt(); ?>
  </article>
<?php endwhile; endif; ?>
</main>
<?php get_footer(); ?>
`,
  );

  root.file(
    'footer.php',
    `<footer class="site-footer">
  <p>&copy; <?php echo esc_html( date( 'Y' ) ); ?> <?php bloginfo( 'name' ); ?></p>
</footer>
<?php wp_footer(); ?>
</body>
</html>
`,
  );

  root.file('.DS_Store', 'macOS metadata placeholder');
  root.file('demo-content.xml', '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Demo</title></channel></rss>');
  zip.file('__MACOSX/heritage-classic/._style.css', 'AppleDouble metadata');

  const buffer = await zip.generateAsync({ type: 'arraybuffer' });
  return {
    buffer,
    fileName: 'heritage-classic-2.1.4.zip',
  };
}

export async function createSampleParentAndChildZips(): Promise<{
  parent: { buffer: ArrayBuffer; fileName: string };
  child: { buffer: ArrayBuffer; fileName: string };
}> {
  const parent = await createSampleLegacyThemeZip();

  const childZip = new JSZip();
  const root = childZip.folder('heritage-classic-child');
  if (!root) {
    throw new Error('Could not build sample child theme ZIP.');
  }

  root.file(
    'style.css',
    `/*
Theme Name: Heritage Classic Pro Child
Description: Custom brand overrides and header layout for Heritage Classic.
Author: Studio Client Team
Template: heritage-classic
Version: 1.3.0
Text Domain: heritage-classic-child
*/

@import url("../heritage-classic/style.css");

:root {
  --brand-accent: #1d4ed8;
}

.site-header {
  background: #f8fafc;
  border-bottom: 2px solid var(--brand-accent);
}
`,
  );

  root.file(
    'functions.php',
    `<?php
/**
 * Heritage Classic Pro Child customizations.
 */

// Safe pluggable override (Parent wraps this in function_exists)
function heritage_classic_footer_credit() {
    return 'Crafted by Studio Client Team';
}

// Unguarded helper collision example (Parent also defines this without function_exists)
function heritage_classic_format_badge( $label ) {
    return '<span class="client-badge">' . esc_html( $label ) . '</span>';
}

// Manual parent style enqueue (flagged by merger to avoid double-enqueue)
function heritage_child_enqueue_styles() {
    wp_enqueue_style( 'heritage-parent', get_template_directory_uri() . '/style.css', array(), '2.1.4' );
    wp_enqueue_style( 'heritage-child-extra', get_stylesheet_directory_uri() . '/assets/child-custom.css', array(), '1.3.0' );
}
add_action( 'wp_enqueue_scripts', 'heritage_child_enqueue_styles', 20 );
`,
  );

  root.file(
    'header.php',
    `<!DOCTYPE html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="<?php bloginfo( 'charset' ); ?>">
<meta name="viewport" content="width=device-width, initial-scale=1">
<?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>
<header class="site-header site-header--custom">
  <a class="brand-link" href="<?php echo esc_url( home_url( '/' ) ); ?>"><?php bloginfo( 'name' ); ?></a>
</header>
`,
  );

  root.file(
    'theme.json',
    JSON.stringify(
      {
        version: 2,
        settings: {
          color: {
            palette: [
              { name: 'Brand Accent', slug: 'brand-accent', color: '#1d4ed8' },
              { name: 'Slate Ink', slug: 'slate-ink', color: '#0f172a' },
            ],
          },
        },
      },
      null,
      2,
    ),
  );

  root.file(
    'assets/child-custom.css',
    `.brand-link { font-weight: 700; color: #1d4ed8; text-decoration: none; }\n`,
  );

  const childBuffer = await childZip.generateAsync({ type: 'arraybuffer' });
  return {
    parent,
    child: {
      buffer: childBuffer,
      fileName: 'heritage-classic-child-1.3.0.zip',
    },
  };
}


