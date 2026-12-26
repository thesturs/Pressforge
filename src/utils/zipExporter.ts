import JSZip from 'jszip';
import type {
  BundledHeroImageAsset,
  BundledLogoAsset,
  BundledPluginZipAsset,
  WordPressThemeBlueprint,
} from '../types/theme';
import { sanitizeSlug, sanitizeVersion } from './sanitizers';
import { decodeBase64ToBytes } from './imageValidation';
import { getActiveInstallerPlugins } from './pluginInstaller';
import { generateWordPressThemeFiles } from './wpThemeGenerator';

// Minimal valid 1x1 PNG fallback (used only in non-DOM Node unit test environments)
const FALLBACK_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

async function renderThemeScreenshotPng(bp: WordPressThemeBlueprint): Promise<Uint8Array> {
  if (typeof document === 'undefined') {
    const raw = Buffer.from(FALLBACK_PNG_BASE64, 'base64');
    return new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 900;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const binary = atob(FALLBACK_PNG_BASE64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  // Background canvas
  ctx.fillStyle = bp.colors.background;
  ctx.fillRect(0, 0, 1200, 900);

  // Header strip
  ctx.fillStyle = bp.colors.surface;
  ctx.fillRect(0, 0, 1200, 88);
  ctx.fillStyle = bp.colors.border;
  ctx.fillRect(0, 88, 1200, 2);

  // Brand name
  ctx.fillStyle = bp.colors.ink;
  ctx.font = '700 28px sans-serif';
  ctx.fillText(bp.themeName, 72, 54);

  // Eyebrow & headline
  ctx.fillStyle = bp.colors.accent;
  ctx.font = '600 18px sans-serif';
  ctx.fillText(bp.hero.eyebrow, 72, 195);

  ctx.fillStyle = bp.colors.ink;
  ctx.font = '700 54px serif';
  const words = bp.hero.headline.split(' ');
  let line = '';
  let y = 265;
  for (const word of words) {
    const testLine = line ? `${line} ${word}` : word;
    if (ctx.measureText(testLine).width > 540 && line) {
      ctx.fillText(line, 72, y);
      line = word;
      y += 66;
      if (y > 470) break;
    } else {
      line = testLine;
    }
  }
  if (line && y <= 470) ctx.fillText(line, 72, y);

  // Primary CTA block
  ctx.fillStyle = bp.colors.primary;
  ctx.fillRect(72, 515, 220, 56);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 18px sans-serif';
  ctx.fillText(bp.hero.primaryCta.slice(0, 20), 100, 550);

  // Right preview panel representing SlideStudio Pro hero stage
  ctx.fillStyle = bp.colors.primary;
  ctx.fillRect(660, 155, 468, 416);
  ctx.fillStyle = bp.colors.surface;
  ctx.globalAlpha = 0.14;
  ctx.fillRect(692, 187, 404, 240);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 18px sans-serif';
  ctx.fillText('SlideStudio Pro Ready', 696, 480);

  // Bottom 3-card Recent Posts strip
  const cardWidth = 330;
  for (let i = 0; i < 3; i += 1) {
    const x = 72 + i * 363;
    ctx.fillStyle = bp.colors.surface;
    ctx.fillRect(x, 636, cardWidth, 196);
    ctx.strokeStyle = bp.colors.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, 636, cardWidth, 196);
    ctx.fillStyle = bp.colors.accent;
    ctx.fillRect(x + 24, 666, 72, 6);
    ctx.fillStyle = bp.colors.ink;
    ctx.font = '600 20px sans-serif';
    ctx.fillText((bp.recentPostsItems[i]?.title || 'Latest Post').slice(0, 24), x + 24, 718);
    ctx.fillStyle = bp.colors.muted;
    ctx.font = '400 15px sans-serif';
    ctx.fillText((bp.recentPostsItems[i]?.category || 'Journal').slice(0, 28), x + 24, 754);
  }

  // Footer palette swatch line
  const activePlugins = [
    bp.plugins.slideStudioPro.enabled ? 'SlideStudio Pro' : null,
    bp.plugins.formaForge.enabled ? 'FormaForge' : null,
    bp.ecosystem.woocommerce.enabled ? 'WooCommerce' : null,
    bp.ecosystem.learnDash.enabled ? 'LearnDash 3.0' : null,
  ]
    .filter(Boolean)
    .join(' · ');
  ctx.fillStyle = bp.colors.muted;
  ctx.font = '500 15px sans-serif';
  ctx.fillText(`WordPress 6.7+ Theme · ${activePlugins || 'Universal Core'}`, 72, 872);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) {
    const binary = atob(FALLBACK_PNG_BASE64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  const arrayBuffer = await blob.arrayBuffer();
  return new Uint8Array(arrayBuffer);
}

export async function createWordPressThemeZip(
  bp: WordPressThemeBlueprint,
  options?: {
    heroAsset?: BundledHeroImageAsset | null;
    logoAsset?: BundledLogoAsset | null;
    bundledPluginAssets?: Record<string, BundledPluginZipAsset>;
  },
): Promise<{
  filename: string;
  folderName: string;
  fileCount: number;
  bytes: Uint8Array;
}> {
  const slug = sanitizeSlug(bp.slug || bp.themeName);
  const version = sanitizeVersion(bp.version, '1.0.0');
  const heroAsset = options?.heroAsset ?? null;
  const logoAsset = options?.logoAsset ?? null;
  const bundledPluginAssets = options?.bundledPluginAssets;
  const files = generateWordPressThemeFiles(bp, {
    heroAsset,
    logoAsset,
    bundledPluginAssets,
  });
  const zip = new JSZip();
  const rootFolder = zip.folder(slug);

  if (!rootFolder) {
    throw new Error('Could not initialize ZIP archive folder.');
  }

  for (const file of files) {
    rootFolder.file(file.path, file.content);
  }

  const screenshotBytes = await renderThemeScreenshotPng(bp);
  rootFolder.file('screenshot.png', screenshotBytes);

  let binaryExtraCount = 0;
  if (heroAsset) {
    const heroBytes = decodeBase64ToBytes(heroAsset.base64Data);
    rootFolder.file(heroAsset.relativePath, heroBytes);
    binaryExtraCount += 1;
  }
  if (logoAsset) {
    const logoBytes = decodeBase64ToBytes(logoAsset.base64Data);
    rootFolder.file(logoAsset.relativePath, logoBytes);
    binaryExtraCount += 1;
  }

  if (bundledPluginAssets) {
    const activePlugins = getActiveInstallerPlugins(bp);
    const addedPaths = new Set<string>();
    for (const plugin of activePlugins) {
      if (plugin.sourceType !== 'bundled') continue;
      const asset =
        bundledPluginAssets[plugin.id] ??
        Object.values(bundledPluginAssets).find((a) => a.slug === plugin.slug);
      if (asset && !addedPaths.has(asset.relativePath)) {
        rootFolder.file(asset.relativePath, asset.bytes, { compression: 'STORE' });
        addedPaths.add(asset.relativePath);
        binaryExtraCount += 1;
      }
    }
  }

  const bytes = await zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  return {
    filename: `${slug}-v${version}.zip`,
    folderName: slug,
    fileCount: files.length + 1 + binaryExtraCount,
    bytes,
  };
}

export async function downloadWordPressThemeZip(
  bp: WordPressThemeBlueprint,
  options?: {
    heroAsset?: BundledHeroImageAsset | null;
    logoAsset?: BundledLogoAsset | null;
    bundledPluginAssets?: Record<string, BundledPluginZipAsset>;
  },
): Promise<{
  filename: string;
  fileCount: number;
  totalBytes: number;
}> {
  const { filename, fileCount, bytes } = await createWordPressThemeZip(bp, options);
  const bufferCopy = new Uint8Array(bytes.byteLength);
  bufferCopy.set(bytes);
  const blob = new Blob([bufferCopy.buffer], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);

  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return {
    filename,
    fileCount,
    totalBytes: bytes.byteLength,
  };
}
