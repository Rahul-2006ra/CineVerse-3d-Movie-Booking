import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  classifyCloudLookupFailure,
  formatBookingDateTime,
  maskGuestPhoneForPublicView,
  resolveVerificationFailure,
} from './verification.ts';

test('classifyCloudLookupFailure detects permission-denied wrapped in FirestoreErrorInfo JSON', () => {
  const err = new Error(
    JSON.stringify({
      error: 'FirebaseError: Missing or insufficient permissions. (permission-denied)',
      operationType: 'get',
      path: 'ticket_passes/CV3D-TEST12',
    }),
  );
  const res = classifyCloudLookupFailure(err);
  assert.equal(res.kind, 'permission');
});

test('classifyCloudLookupFailure detects quota exhaustion errors', () => {
  const err = new Error("Quota exceeded for quota metric 'Free daily read units'");
  const res = classifyCloudLookupFailure(err);
  assert.equal(res.kind, 'quota');
});

test('resolveVerificationFailure never masks Firestore permission error as 404 when server returns 404', () => {
  const res = resolveVerificationFailure({
    bookingCode: 'CV3D-TEST12',
    serverStatus: 404,
    serverError: 'Booking "CV3D-TEST12" not found.',
    serverRejected: false,
    cloudRejected: true,
    cloudReason: new Error('Missing or insufficient permissions'),
  });
  assert.equal(res.status, 403);
  assert.equal(res.kind, 'permission');
  assert.match(res.error, /permission/i);
});

test('resolveVerificationFailure never masks Firestore network error as 404 when server returns 404', () => {
  const res = resolveVerificationFailure({
    bookingCode: 'CV3D-TEST12',
    serverStatus: 404,
    serverError: 'Booking "CV3D-TEST12" not found.',
    serverRejected: false,
    cloudRejected: true,
    cloudReason: new Error('Failed to get document because the client is offline.'),
  });
  assert.equal(res.status, 503);
  assert.equal(res.kind, 'network');
  assert.match(res.error, /network or service error/i);
});

test('resolveVerificationFailure returns 404 only when server returns 404 and Firestore confirms absence', () => {
  const res = resolveVerificationFailure({
    bookingCode: 'CV3D-NOPE99',
    serverStatus: 404,
    serverError: 'Booking "CV3D-NOPE99" not found.',
    serverRejected: false,
    cloudRejected: false,
  });
  assert.equal(res.status, 404);
  assert.equal(res.kind, 'not-found');
});

test('resolveVerificationFailure returns network error when server rejects even if cloud returns null', () => {
  const res = resolveVerificationFailure({
    bookingCode: 'CV3D-TEST12',
    serverStatus: 0,
    serverRejected: true,
    cloudRejected: false,
  });
  assert.equal(res.status, 503);
  assert.equal(res.kind, 'network');
});

test('formatBookingDateTime formats valid ISO date in IST and returns Unavailable for empty/invalid input', () => {
  const formatted = formatBookingDateTime('2026-12-28T18:08:23.000Z');
  assert.match(formatted, /2026/);
  assert.match(formatted, /IST$/);
  assert.equal(formatBookingDateTime(''), 'Unavailable');
  assert.equal(formatBookingDateTime('not-a-date'), 'Unavailable');
});

test('maskGuestPhoneForPublicView preserves only last 4 digits', () => {
  assert.equal(maskGuestPhoneForPublicView('9876543210'), '••••••3210');
  assert.equal(maskGuestPhoneForPublicView(''), '');
});
