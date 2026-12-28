import assert from 'node:assert/strict';
import test from 'node:test';
import jsQR from 'jsqr';
import {
  DEFAULT_PUBLIC_APP_URL,
  buildBookingVerificationUrl,
  extractBookingCodeFromScanInput,
  getPublicAppBaseUrl,
  isBookingVerificationPathname,
  normalizePublicAppBaseUrl,
  parseBookingCodeFromPathname,
} from './appConfig.ts';
import { QR_QUIET_ZONE_MODULES, buildQrMatrix, renderQrMatrixToRgba } from '../utils/qrMatrix.ts';

test('default public base URL matches deployed CineVerse domain without trailing slash', () => {
  assert.equal(DEFAULT_PUBLIC_APP_URL, 'https://cineverse-3d-2.ai.studio');
  assert.equal(getPublicAppBaseUrl(''), 'https://cineverse-3d-2.ai.studio');
  assert.equal(
    normalizePublicAppBaseUrl('https://cineverse-3d-2.ai.studio///'),
    'https://cineverse-3d-2.ai.studio',
  );
});

test('normalizePublicAppBaseUrl rejects localhost and dev loopback hosts', () => {
  assert.equal(normalizePublicAppBaseUrl('http://localhost:3000'), DEFAULT_PUBLIC_APP_URL);
  assert.equal(normalizePublicAppBaseUrl('http://127.0.0.1:3000'), DEFAULT_PUBLIC_APP_URL);
  assert.equal(normalizePublicAppBaseUrl('http://0.0.0.0:3000'), DEFAULT_PUBLIC_APP_URL);
  assert.equal(normalizePublicAppBaseUrl('not-a-valid-url'), DEFAULT_PUBLIC_APP_URL);
  assert.equal(
    normalizePublicAppBaseUrl('https://tickets.cineverse.in/'),
    'https://tickets.cineverse.in',
  );
});

test('buildBookingVerificationUrl generates exact canonical URL format', () => {
  assert.equal(
    buildBookingVerificationUrl('cv3d-abc123'),
    'https://cineverse-3d-2.ai.studio/bookings/CV3D-ABC123',
  );
  assert.equal(
    buildBookingVerificationUrl('CV3D-XYZ789', 'https://custom.cineverse.app/'),
    'https://custom.cineverse.app/bookings/CV3D-XYZ789',
  );
});

test('parseBookingCodeFromPathname parses valid booking deep links cleanly', () => {
  assert.equal(parseBookingCodeFromPathname('/bookings/CV3D-ABC123'), 'CV3D-ABC123');
  assert.equal(parseBookingCodeFromPathname('/bookings/cv3d-9z8y7x/'), 'CV3D-9Z8Y7X');
  assert.equal(parseBookingCodeFromPathname('/bookings/CV3D-123456?ref=qr'), 'CV3D-123456');
  assert.equal(parseBookingCodeFromPathname('/'), null);
  assert.equal(parseBookingCodeFromPathname('/bookings/'), null);
  assert.equal(parseBookingCodeFromPathname('/bookings/bad code!'), null);
  assert.equal(isBookingVerificationPathname('/bookings/bad!'), true);
  assert.equal(isBookingVerificationPathname('/'), false);
});

test('extractBookingCodeFromScanInput handles full URLs, paths, legacy pipe payloads, and raw IDs', () => {
  assert.equal(
    extractBookingCodeFromScanInput('https://cineverse-3d-2.ai.studio/bookings/CV3D-ALPHA1'),
    'CV3D-ALPHA1',
  );
  assert.equal(
    extractBookingCodeFromScanInput('https://cineverse-3d-2.ai.studio/bookings/cv3d-beta22/?src=lens'),
    'CV3D-BETA22',
  );
  assert.equal(extractBookingCodeFromScanInput('/bookings/CV3D-PATH09'), 'CV3D-PATH09');
  assert.equal(
    extractBookingCodeFromScanInput('CV3D|CV3D-PIPE42|pvr-luxe|avengers|2026-12-28|6:30 PM|G9|FB-1'),
    'CV3D-PIPE42',
  );
  assert.equal(extractBookingCodeFromScanInput('cv3d-raw123'), 'CV3D-RAW123');
});

test('buildQrMatrix emits genuine scannable ISO/IEC 18004 QR codes decoded identically by jsQR', () => {
  const bookingCodes = ['CV3D-ALPHA1', 'CV3D-BETA22'];
  const decodedUrls: string[] = [];

  for (const code of bookingCodes) {
    const expectedUrl = buildBookingVerificationUrl(code);
    const matrix = buildQrMatrix(expectedUrl, 'M');
    // Standard ISO QR codes are at least 21x21 and sized 17 + 4*version
    assert.ok(matrix.length >= 21, `Expected valid QR matrix size, got ${matrix.length}`);
    assert.equal((matrix.length - 17) % 4, 0, 'Matrix dimension must conform to ISO/IEC 18004');
    assert.equal(matrix.length, matrix[0].length, 'QR matrix must be square');

    const rgba = renderQrMatrixToRgba(matrix, 6, QR_QUIET_ZONE_MODULES);
    const decoded = jsQR(rgba.data, rgba.width, rgba.height, {
      inversionAttempts: 'dontInvert',
    });

    assert.ok(decoded, `jsQR failed to decode QR code for ${expectedUrl}`);
    assert.equal(decoded.data, expectedUrl);
    assert.ok(!decoded.data.includes('localhost'));
    decodedUrls.push(decoded.data);
  }

  assert.notEqual(decodedUrls[0], decodedUrls[1]);
});
