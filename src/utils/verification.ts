export type VerificationErrorKind = 'not-found' | 'permission' | 'quota' | 'network' | 'invalid';

export interface VerificationFailureResolution {
  status: number;
  kind: VerificationErrorKind;
  error: string;
}

function extractRawErrorMessage(reason: unknown): string {
  if (!reason) return '';
  const raw = reason instanceof Error ? reason.message : String(reason);
  const trimmed = raw.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as { error?: unknown };
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        return parsed.error.trim();
      }
    } catch {
      // Fall back to raw message string
    }
  }
  return trimmed;
}

export function classifyCloudLookupFailure(
  reason: unknown,
): { kind: 'permission' | 'quota' | 'network'; detail: string } {
  const detail = extractRawErrorMessage(reason);
  const lower = detail.toLowerCase();

  if (
    lower.includes('permission-denied') ||
    lower.includes('permission_denied') ||
    lower.includes('missing or insufficient permissions')
  ) {
    return { kind: 'permission', detail };
  }

  if (
    lower.includes('resource-exhausted') ||
    lower.includes('quota exceeded') ||
    lower.includes('free daily')
  ) {
    return { kind: 'quota', detail };
  }

  return { kind: 'network', detail };
}

/**
 * Resolves the final error status & user-facing message when neither the booking API
 * nor Cloud Firestore returned a ticket. Ensures permission, quota, and network
 * failures are NEVER silently masked as "Booking Not Found".
 */
export function resolveVerificationFailure(params: {
  bookingCode: string;
  serverStatus: number;
  serverError?: string;
  serverRejected: boolean;
  cloudRejected: boolean;
  cloudReason?: unknown;
}): VerificationFailureResolution {
  const code = params.bookingCode;

  if (params.cloudRejected) {
    const classified = classifyCloudLookupFailure(params.cloudReason);
    if (classified.kind === 'permission') {
      return {
        status: 403,
        kind: 'permission',
        error: `Cloud verification permission error while retrieving "${code}". Access was denied by database security rules rather than the ticket being missing.`,
      };
    }
    if (classified.kind === 'quota') {
      return {
        status: 429,
        kind: 'quota',
        error: `Cloud verification database quota has been temporarily reached (resets midnight Pacific). Please try again later for "${code}".`,
      };
    }
    return {
      status: 503,
      kind: 'network',
      error: `Unable to reach the cloud verification database for "${code}" due to a network or service error. Please check your connection and tap Try Again.`,
    };
  }

  // Cloud confirmed document does not exist (fulfilled with null)
  if (params.serverStatus === 404) {
    return {
      status: 404,
      kind: 'not-found',
      error: params.serverError || `No confirmed booking was found for reference "${code}".`,
    };
  }

  // Server failed with non-404 error or network rejection; don't hide behind 404
  if (params.serverRejected || params.serverStatus >= 500 || params.serverStatus === 0) {
    return {
      status: params.serverStatus >= 500 ? params.serverStatus : 503,
      kind: 'network',
      error: `The booking server could not be reached while verifying "${code}". Cloud lookup did not find a matching pass; please retry in a moment.`,
    };
  }

  if (params.serverStatus === 403 || params.serverStatus === 401) {
    return {
      status: 403,
      kind: 'permission',
      error: params.serverError || `Permission denied while verifying booking "${code}".`,
    };
  }

  return {
    status: 404,
    kind: 'not-found',
    error: params.serverError || `No confirmed booking was found for reference "${code}".`,
  };
}

/**
 * Formats an ISO booking timestamp (e.g. `issuedAt` / Firestore `createdAt`) in IST.
 * Returns "Unavailable" instead of fabricating a date or outputting "Invalid Date".
 */
export function formatBookingDateTime(iso?: string | null): string {
  if (!iso || typeof iso !== 'string') return 'Unavailable';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Unavailable';
  try {
    const formatted = new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    }).format(parsed);
    return `${formatted} IST`;
  } catch {
    return parsed.toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  }
}

export function maskGuestPhoneForPublicView(phone?: string | null): string {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (digits.length < 4) return '';
  return `••••••${digits.slice(-4)}`;
}
