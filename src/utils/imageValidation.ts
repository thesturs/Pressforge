import type { AllowedReferenceImageMime, ImageInfluenceMode } from '../types/theme';

export const MAX_REFERENCE_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB
export const MAX_BRAND_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB

export const ALLOWED_REFERENCE_IMAGE_MIMES: readonly AllowedReferenceImageMime[] = [
  'image/png',
  'image/jpeg',
  'image/webp',
] as const;

export function isAllowedReferenceImageMime(value: unknown): value is AllowedReferenceImageMime {
  return (
    typeof value === 'string' &&
    (ALLOWED_REFERENCE_IMAGE_MIMES as readonly string[]).includes(value)
  );
}

export function sanitizeImageInfluenceMode(
  value: unknown,
  fallback: ImageInfluenceMode = 'full-direction',
): ImageInfluenceMode {
  if (value === 'full-direction' || value === 'palette-mood' || value === 'layout-match') {
    return value;
  }
  return fallback;
}

export function getHeroAssetRelativePath(mimeType: AllowedReferenceImageMime): string {
  if (mimeType === 'image/png') return 'assets/images/hero-reference.png';
  if (mimeType === 'image/webp') return 'assets/images/hero-reference.webp';
  return 'assets/images/hero-reference.jpg';
}

export function getLogoAssetRelativePath(mimeType: AllowedReferenceImageMime): string {
  if (mimeType === 'image/png') return 'assets/images/brand-logo.png';
  if (mimeType === 'image/webp') return 'assets/images/brand-logo.webp';
  return 'assets/images/brand-logo.jpg';
}

export function decodeBase64ToBytes(base64Data: string): Uint8Array {
  const cleaned = base64Data.replace(/\s+/g, '');
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(cleaned, 'base64');
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function verifyImageMagicBytes(
  bytes: Uint8Array,
  mimeType: AllowedReferenceImageMime,
): boolean {
  if (bytes.byteLength < 12) return false;

  if (mimeType === 'image/png') {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }

  if (mimeType === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }

  if (mimeType === 'image/webp') {
    return (
      bytes[0] === 0x52 && // R
      bytes[1] === 0x49 && // I
      bytes[2] === 0x46 && // F
      bytes[3] === 0x46 && // F
      bytes[8] === 0x57 && // W
      bytes[9] === 0x45 && // E
      bytes[10] === 0x42 && // B
      bytes[11] === 0x50 // P
    );
  }

  return false;
}

export interface ValidatedReferenceImagePayload {
  mimeType: AllowedReferenceImageMime;
  base64Data: string;
  byteLength: number;
  influenceMode: ImageInfluenceMode;
}

export function validateReferenceImagePayload(
  raw: unknown,
): { ok: true; value: ValidatedReferenceImagePayload } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid reference image payload.' };
  }

  const obj = raw as Record<string, unknown>;
  if (!isAllowedReferenceImageMime(obj.mimeType)) {
    return {
      ok: false,
      error: 'Unsupported image format. Please upload a PNG, JPG, or WebP image.',
    };
  }

  if (typeof obj.base64Data !== 'string' || obj.base64Data.trim().length < 16) {
    return { ok: false, error: 'Uploaded image data is empty or unreadable.' };
  }

  const cleanedBase64 = obj.base64Data.trim().replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
  if (!/^[A-Za-z0-9+/=\s]+$/.test(cleanedBase64)) {
    return { ok: false, error: 'Uploaded image encoding is invalid.' };
  }

  // Fast upper-bound estimate before decoding
  const estimatedBytes = Math.floor((cleanedBase64.length * 3) / 4);
  if (estimatedBytes > MAX_REFERENCE_IMAGE_BYTES + 4096) {
    return {
      ok: false,
      error: 'Reference image exceeds the 4 MB limit. Please choose a smaller image.',
    };
  }

  let bytes: Uint8Array;
  try {
    bytes = decodeBase64ToBytes(cleanedBase64);
  } catch {
    return { ok: false, error: 'Could not decode uploaded image data.' };
  }

  if (bytes.byteLength === 0 || bytes.byteLength > MAX_REFERENCE_IMAGE_BYTES) {
    return {
      ok: false,
      error: 'Reference image must be between 1 byte and 4 MB.',
    };
  }

  if (!verifyImageMagicBytes(bytes, obj.mimeType)) {
    return {
      ok: false,
      error: 'The uploaded file content does not match its PNG, JPG, or WebP image format.',
    };
  }

  return {
    ok: true,
    value: {
      mimeType: obj.mimeType,
      base64Data: cleanedBase64.replace(/\s+/g, ''),
      byteLength: bytes.byteLength,
      influenceMode: sanitizeImageInfluenceMode(obj.influenceMode, 'full-direction'),
    },
  };
}
