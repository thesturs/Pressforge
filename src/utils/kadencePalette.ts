import type { ThemeColors } from '../types/theme';
import { getRelativeLuminance, hexToRgb, hslToRgb, rgbToHex, rgbToHsl } from './contrast';

export interface KadenceGlobalPalette {
  /** Accent (primary brand color) */
  palette1: string;
  /** Accent - alt (hover / secondary brand color) */
  palette2: string;
  /** Strongest text (headings) */
  palette3: string;
  /** Strong text (body copy) */
  palette4: string;
  /** Medium text (secondary / metadata) */
  palette5: string;
  /** Subtle text (captions / muted icons) */
  palette6: string;
  /** Subtle background / borders / hairlines */
  palette7: string;
  /** Lighter background / elevated card surfaces */
  palette8: string;
  /** Main canvas background (white or off-white in light mode) */
  palette9: string;
}

export const KADENCE_PALETTE_LABELS: Array<{
  key: keyof KadenceGlobalPalette;
  cssVar: string;
  slug: string;
  name: string;
  role: string;
}> = [
  { key: 'palette1', cssVar: '--global-palette1', slug: 'theme-palette1', name: 'Accent', role: 'Primary brand & CTAs' },
  { key: 'palette2', cssVar: '--global-palette2', slug: 'theme-palette2', name: 'Accent - Alt', role: 'Hover & secondary accent' },
  { key: 'palette3', cssVar: '--global-palette3', slug: 'theme-palette3', name: 'Strongest Text', role: 'Headings & display ink' },
  { key: 'palette4', cssVar: '--global-palette4', slug: 'theme-palette4', name: 'Strong Text', role: 'Primary body copy' },
  { key: 'palette5', cssVar: '--global-palette5', slug: 'theme-palette5', name: 'Medium Text', role: 'Muted copy & metadata' },
  { key: 'palette6', cssVar: '--global-palette6', slug: 'theme-palette6', name: 'Subtle Text', role: 'Captions & dividers' },
  { key: 'palette7', cssVar: '--global-palette7', slug: 'theme-palette7', name: 'Subtle Background', role: 'Borders & soft tints' },
  { key: 'palette8', cssVar: '--global-palette8', slug: 'theme-palette8', name: 'Lighter Background', role: 'Cards & panel surfaces' },
  { key: 'palette9', cssVar: '--global-palette9', slug: 'theme-palette9', name: 'Base Canvas', role: 'Main page background' },
];

function mixHex(hexA: string, hexB: string, weightA: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const w = Math.max(0, Math.min(1, weightA));
  return rgbToHex(
    a.r * w + b.r * (1 - w),
    a.g * w + b.g * (1 - w),
    a.b * w + b.b * (1 - w),
  );
}

function shiftLightness(hex: string, deltaL: number): string {
  const { r, g, b } = hexToRgb(hex);
  const { h, s, l } = rgbToHsl(r, g, b);
  const shifted = hslToRgb(h, s, Math.max(4, Math.min(96, l + deltaL)));
  return rgbToHex(shifted.r, shifted.g, shifted.b);
}

/**
 * Deterministically derives Kadence WP's 9-token Global Color Palette
 * (--global-palette1 through --global-palette9) from any light or dark ThemeColors object.
 */
export function deriveKadencePalette(colors: ThemeColors): KadenceGlobalPalette {
  const isDarkCanvas = getRelativeLuminance(colors.background) < 0.35;

  const palette1 = colors.primary.toUpperCase();
  const palette2 = shiftLightness(colors.primary, isDarkCanvas ? 10 : -10);
  const palette3 = colors.ink.toUpperCase();
  const palette4 = mixHex(colors.ink, colors.muted, 0.82);
  const palette5 = colors.muted.toUpperCase();
  const palette6 = mixHex(colors.muted, colors.border, 0.68);
  const palette7 = colors.border.toUpperCase();
  const palette8 = colors.surface.toUpperCase();
  const palette9 = colors.background.toUpperCase();

  return {
    palette1,
    palette2,
    palette3,
    palette4,
    palette5,
    palette6,
    palette7,
    palette8,
    palette9,
  };
}

export function buildKadencePaletteCssVars(colors: ThemeColors, indent = '  '): string {
  const p = deriveKadencePalette(colors);
  return [
    `${indent}--global-palette1: ${p.palette1};`,
    `${indent}--global-palette2: ${p.palette2};`,
    `${indent}--global-palette3: ${p.palette3};`,
    `${indent}--global-palette4: ${p.palette4};`,
    `${indent}--global-palette5: ${p.palette5};`,
    `${indent}--global-palette6: ${p.palette6};`,
    `${indent}--global-palette7: ${p.palette7};`,
    `${indent}--global-palette8: ${p.palette8};`,
    `${indent}--global-palette9: ${p.palette9};`,
    `${indent}--global-palette-highlight: var(--global-palette1);`,
    `${indent}--global-palette-highlight-alt: var(--global-palette2);`,
    `${indent}--global-palette-btn-bg: var(--global-palette1);`,
    `${indent}--global-palette-btn-bg-hover: var(--global-palette2);`,
    `${indent}--global-palette-btn: #FFFFFF;`,
    `${indent}--global-palette-accent: ${colors.accent.toUpperCase()};`,
  ].join('\n');
}
