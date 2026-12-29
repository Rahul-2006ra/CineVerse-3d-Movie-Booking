import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ONBOARDING_SEEN_KEY,
  ONBOARDING_STEPS,
  clampOnboardingStep,
  safeReadStorageFlag,
  safeWriteStorageFlag,
  shouldAutoOpenOnboarding,
  type StorageLike,
} from './onboarding';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

function createThrowingStorage(): StorageLike {
  return {
    getItem: () => {
      throw new Error('SecurityError');
    },
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
  };
}

test('ONBOARDING_STEPS contains the exact 5 ordered cinema discovery steps', () => {
  assert.equal(ONBOARDING_STEPS.length, 5);
  assert.deepEqual(
    ONBOARDING_STEPS.map((s) => s.number),
    [1, 2, 3, 4, 5],
  );
  assert.equal(ONBOARDING_STEPS[0].title, 'Explore the auditorium');
  assert.equal(ONBOARDING_STEPS[0].description, 'Look around and discover your cinema.');
  assert.equal(ONBOARDING_STEPS[1].title, 'Zoom and camera presets');
  assert.equal(ONBOARDING_STEPS[2].title, 'Choose your seat');
  assert.equal(ONBOARDING_STEPS[3].title, 'Inspect your seat');
  assert.equal(ONBOARDING_STEPS[4].title, 'Experience your seat');
  assert.equal(ONBOARDING_STEPS[4].ctaLabel, 'Try Seat POV');
});

test('clampOnboardingStep bounds indices safely', () => {
  assert.equal(clampOnboardingStep(-3), 0);
  assert.equal(clampOnboardingStep(0), 0);
  assert.equal(clampOnboardingStep(2.9), 2);
  assert.equal(clampOnboardingStep(4), 4);
  assert.equal(clampOnboardingStep(99), 4);
  assert.equal(clampOnboardingStep(Number.NaN), 0);
  assert.equal(clampOnboardingStep(Number.POSITIVE_INFINITY), 0);
});

test('safeReadStorageFlag and safeWriteStorageFlag persist flags cleanly', () => {
  const storage = createMemoryStorage();
  assert.equal(safeReadStorageFlag(storage, ONBOARDING_SEEN_KEY), false);
  assert.equal(safeWriteStorageFlag(storage, ONBOARDING_SEEN_KEY, true), true);
  assert.equal(safeReadStorageFlag(storage, ONBOARDING_SEEN_KEY), true);
  assert.equal(safeWriteStorageFlag(storage, ONBOARDING_SEEN_KEY, false), true);
  assert.equal(safeReadStorageFlag(storage, ONBOARDING_SEEN_KEY), false);
});

test('storage helpers fail gracefully when storage is missing or throws', () => {
  const broken = createThrowingStorage();
  assert.equal(safeReadStorageFlag(null, ONBOARDING_SEEN_KEY), false);
  assert.equal(safeReadStorageFlag(undefined, ONBOARDING_SEEN_KEY), false);
  assert.equal(safeReadStorageFlag(broken, ONBOARDING_SEEN_KEY), false);
  assert.equal(safeWriteStorageFlag(null, ONBOARDING_SEEN_KEY, true), false);
  assert.equal(safeWriteStorageFlag(broken, ONBOARDING_SEEN_KEY, true), false);
});

test('shouldAutoOpenOnboarding only opens on first visit and never on verification routes', () => {
  const storage = createMemoryStorage();
  assert.equal(shouldAutoOpenOnboarding(true, storage), false);
  assert.equal(shouldAutoOpenOnboarding(false, storage), true);

  safeWriteStorageFlag(storage, ONBOARDING_SEEN_KEY, true);
  assert.equal(shouldAutoOpenOnboarding(false, storage), false);
  assert.equal(shouldAutoOpenOnboarding(true, storage), false);

  assert.equal(shouldAutoOpenOnboarding(false, createThrowingStorage()), true);
  assert.equal(shouldAutoOpenOnboarding(true, createThrowingStorage()), false);
});
