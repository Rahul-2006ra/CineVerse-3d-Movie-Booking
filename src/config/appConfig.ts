export const DEFAULT_PUBLIC_APP_URL = 'https://cineverse-3d-2.ai.studio';
export const BOOKING_VERIFICATION_PATH_PREFIX = '/bookings/';

const BOOKING_CODE_PATTERN = /^[A-Z0-9-]{4,32}$/;

/**
 * Normalizes a configured public base URL and prevents accidental localhost or
 * private development URLs from ever being encoded into issued booking QR codes.
 */
export function normalizePublicAppBaseUrl(rawUrl?: string | null): string {
  const trimmed = (rawUrl ?? '').trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_PUBLIC_APP_URL;

  try {
    const parsed = new URL(trimmed);
    const hostname = parsed.hostname.toLowerCase();
    const isLocalHost =
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '0.0.0.0' ||
      hostname === '[::1]' ||
      hostname.endsWith('.local');

    if ((parsed.protocol !== 'https:' && parsed.protocol !== 'http:') || isLocalHost) {
      return DEFAULT_PUBLIC_APP_URL;
    }

    const pathname = parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, '');
    return `${parsed.origin}${pathname}`;
  } catch {
    return DEFAULT_PUBLIC_APP_URL;
  }
}

/**
 * Single central accessor for the public CineVerse 3D deployment URL.
 * Reads VITE_PUBLIC_APP_URL when configured so migrating domains later only
 * requires changing one environment variable (or DEFAULT_PUBLIC_APP_URL).
 */
export function getPublicAppBaseUrl(envOverride?: string | null): string {
  if (envOverride !== undefined) {
    return normalizePublicAppBaseUrl(envOverride);
  }
  const viteEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
  return normalizePublicAppBaseUrl(viteEnv?.VITE_PUBLIC_APP_URL);
}

/**
 * Builds the canonical verification URL encoded inside every booking QR code:
 * https://cineverse-3d-2.ai.studio/bookings/BOOKING_ID
 */
export function buildBookingVerificationUrl(
  bookingCode: string,
  baseUrlOverride?: string | null,
): string {
  const normalizedCode = bookingCode.trim().toUpperCase();
  const baseUrl = getPublicAppBaseUrl(baseUrlOverride);
  return `${baseUrl}${BOOKING_VERIFICATION_PATH_PREFIX}${encodeURIComponent(normalizedCode)}`;
}

/**
 * Parses a booking code from a SPA pathname like `/bookings/CV3D-ABC123`.
 * Returns null if the pathname is not a booking verification route.
 */
export function parseBookingCodeFromPathname(pathname: string): string | null {
  const cleanPath = (pathname || '').split('?')[0].split('#')[0];
  const match = cleanPath.match(/^\/bookings\/([^/]+)\/?$/i);
  if (!match) return null;

  try {
    const decoded = decodeURIComponent(match[1]).trim().toUpperCase();
    return BOOKING_CODE_PATTERN.test(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

/**
 * Checks whether a pathname targets the `/bookings/...` route space (even if the
 * booking ID segment itself is malformed, so we can render a clear error state).
 */
export function isBookingVerificationPathname(pathname: string): boolean {
  const cleanPath = (pathname || '').split('?')[0].split('#')[0];
  return /^\/bookings\/.+$/i.test(cleanPath);
}

/**
 * Extracts a normalized booking reference code from:
 * - Full verification URL: `https://cineverse-3d-2.ai.studio/bookings/CV3D-ABC123`
 * - Relative verification path: `/bookings/CV3D-ABC123`
 * - Legacy pipe payload: `CV3D|CV3D-ABC123|...`
 * - Raw booking code: `CV3D-ABC123`
 */
export function extractBookingCodeFromScanInput(rawInput: string): string {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) return '';

  // Try full URL parsing first
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      const fromPath = parseBookingCodeFromPathname(parsed.pathname);
      if (fromPath) return fromPath;
    } catch {
      // Fall through to regex extraction
    }
  }

  // Relative `/bookings/CODE` path
  const pathMatch = trimmed.match(/\/bookings\/([A-Za-z0-9-]{4,32})(?:[/?#]|$)/i);
  if (pathMatch) {
    return pathMatch[1].toUpperCase();
  }

  // Legacy pipe-delimited payload (`CV3D|CODE|...`)
  if (trimmed.includes('|')) {
    const segments = trimmed.split('|').map((s) => s.trim());
    if (segments[1]) return segments[1].toUpperCase();
  }

  return trimmed.toUpperCase();
}
