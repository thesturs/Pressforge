import type { ThemeColors } from '../types/theme';

export interface ContrastCheckResult {
  id: 'canvas-ink' | 'surface-ink' | 'canvas-muted' | 'primary-white';
  label: string;
  foreground: string;
  background: string;
  ratio: number;
  target: number;
  status: 'pass' | 'large' | 'fail';
}

function expandHex(hex: string): string {
  const clean = (hex || '').trim().replace(/^#/, '');
  if (clean.length === 3 && /^[0-9a-fA-F]{3}$/.test(clean)) {
    return `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`.toUpperCase();
  }
  if (clean.length === 6 && /^[0-9a-fA-F]{6}$/.test(clean)) {
    return clean.toUpperCase();
  }
  return '0F172A';
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const full = expandHex(hex);
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${clamp(r).toString(16).padStart(2, '0')}${clamp(g).toString(16).padStart(2, '0')}${clamp(b).toString(16).padStart(2, '0')}`.toUpperCase();
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return { h: h * 360, s: s * 100, l: l * 100 };
}

export function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;

  if (sn === 0) {
    const v = Math.round(ln * 255);
    return { r: v, g: v, b: v };
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;

  return {
    r: Math.round(hue2rgb(p, q, hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, hn) * 255),
    b: Math.round(hue2rgb(p, q, hn - 1 / 3) * 255),
  };
}

export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = getRelativeLuminance(hexA);
  const l2 = getRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function classifyRatio(ratio: number, target = 4.5): 'pass' | 'large' | 'fail' {
  if (ratio >= target) return 'pass';
  if (ratio >= 3.0) return 'large';
  return 'fail';
}

export function auditPaletteContrast(colors: ThemeColors): ContrastCheckResult[] {
  const pairs: Array<{
    id: ContrastCheckResult['id'];
    label: string;
    foreground: string;
    background: string;
    target: number;
  }> = [
    {
      id: 'canvas-ink',
      label: 'Canvas / Primary Ink',
      foreground: colors.ink,
      background: colors.background,
      target: 4.5,
    },
    {
      id: 'surface-ink',
      label: 'Surface / Primary Ink',
      foreground: colors.ink,
      background: colors.surface,
      target: 4.5,
    },
    {
      id: 'canvas-muted',
      label: 'Canvas / Muted Ink',
      foreground: colors.muted,
      background: colors.background,
      target: 4.5,
    },
    {
      id: 'primary-white',
      label: 'Primary Button / White Text',
      foreground: '#FFFFFF',
      background: colors.primary,
      target: 4.5,
    },
  ];

  return pairs.map((pair) => {
    const ratio = getContrastRatio(pair.foreground, pair.background);
    return {
      ...pair,
      ratio: Math.round(ratio * 100) / 100,
      status: classifyRatio(ratio, pair.target),
    };
  });
}

function tuneColorForContrastAgainst(
  colorHex: string,
  backgrounds: string[],
  minRatio = 4.65,
): string {
  const currentPasses = backgrounds.every((bg) => getContrastRatio(colorHex, bg) >= minRatio);
  if (currentPasses) return colorHex.toUpperCase();

  const { r, g, b } = hexToRgb(colorHex);
  const { h, s } = rgbToHsl(r, g, b);

  // Average background luminance determines whether we darken or lighten the foreground
  const avgLum =
    backgrounds.reduce((sum, bg) => sum + getRelativeLuminance(bg), 0) / backgrounds.length;
  const preferDark = avgLum > 0.35;

  let bestHex = preferDark ? '#0F172A' : '#F8FAFC';
  let bestDelta = Infinity;
  const startL = rgbToHsl(r, g, b).l;

  for (let l = 2; l <= 98; l += 1) {
    const rgb = hslToRgb(h, s, l);
    const candidate = rgbToHex(rgb.r, rgb.g, rgb.b);
    const passesAll = backgrounds.every((bg) => getContrastRatio(candidate, bg) >= minRatio);
    if (passesAll) {
      const delta = Math.abs(l - startL);
      if (delta < bestDelta) {
        bestDelta = delta;
        bestHex = candidate;
      }
    }
  }

  return bestHex;
}

/**
 * Deterministically repairs failing WCAG AA color pairs while preserving hue identity.
 */
export function autoFixPaletteContrast(colors: ThemeColors): ThemeColors {
  const fixedInk = tuneColorForContrastAgainst(
    colors.ink,
    [colors.background, colors.surface],
    4.7,
  );
  const fixedMuted = tuneColorForContrastAgainst(
    colors.muted,
    [colors.background, colors.surface],
    4.6,
  );
  const fixedPrimary = tuneColorForContrastAgainst(colors.primary, ['#FFFFFF'], 4.65);

  return {
    ...colors,
    ink: fixedInk,
    muted: fixedMuted,
    primary: fixedPrimary,
  };
}

/**
 * Derives a cohesive, WCAG AA compliant dark mode palette subtly tinted by the light theme hues.
 */
export function deriveDarkPaletteFromLight(light: ThemeColors): ThemeColors {
  const primaryRgb = hexToRgb(light.primary);
  const primaryHsl = rgbToHsl(primaryRgb.r, primaryRgb.g, primaryRgb.b);
  const accentRgb = hexToRgb(light.accent);
  const accentHsl = rgbToHsl(accentRgb.r, accentRgb.g, accentRgb.b);

  const bgRgb = hslToRgb(primaryHsl.h, Math.min(18, primaryHsl.s * 0.35), 7);
  const surfaceRgb = hslToRgb(primaryHsl.h, Math.min(18, primaryHsl.s * 0.35), 11);
  const borderRgb = hslToRgb(primaryHsl.h, Math.min(16, primaryHsl.s * 0.3), 21);
  const inkRgb = hslToRgb(primaryHsl.h, 12, 95);
  const mutedRgb = hslToRgb(primaryHsl.h, 12, 70);
  const primaryDarkRgb = hslToRgb(
    primaryHsl.h,
    Math.max(42, Math.min(72, primaryHsl.s)),
    42,
  );
  const accentDarkRgb = hslToRgb(
    accentHsl.h,
    Math.max(55, Math.min(82, accentHsl.s)),
    62,
  );

  const rawDark: ThemeColors = {
    background: rgbToHex(bgRgb.r, bgRgb.g, bgRgb.b),
    surface: rgbToHex(surfaceRgb.r, surfaceRgb.g, surfaceRgb.b),
    ink: rgbToHex(inkRgb.r, inkRgb.g, inkRgb.b),
    muted: rgbToHex(mutedRgb.r, mutedRgb.g, mutedRgb.b),
    primary: rgbToHex(primaryDarkRgb.r, primaryDarkRgb.g, primaryDarkRgb.b),
    accent: rgbToHex(accentDarkRgb.r, accentDarkRgb.g, accentDarkRgb.b),
    border: rgbToHex(borderRgb.r, borderRgb.g, borderRgb.b),
  };

  return autoFixPaletteContrast(rawDark);
}
