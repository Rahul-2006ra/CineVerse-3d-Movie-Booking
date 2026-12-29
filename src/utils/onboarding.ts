export const ONBOARDING_SEEN_KEY = 'cineverse_onboarding_dismissed_v1';

export type OnboardingStepId =
  | 'explore-auditorium'
  | 'camera-presets'
  | 'choose-seat'
  | 'inspect-seat'
  | 'seat-pov';

export interface OnboardingStep {
  id: OnboardingStepId;
  number: number;
  title: string;
  description: string;
  actionHint: string;
  ctaLabel?: string;
}

export const ONBOARDING_STEPS: readonly OnboardingStep[] = [
  {
    id: 'explore-auditorium',
    number: 1,
    title: 'Explore the auditorium',
    description: 'Look around and discover your cinema.',
    actionHint: 'Drag across the 3D hall or swipe with two fingers to orbit 360°.',
  },
  {
    id: 'camera-presets',
    number: 2,
    title: 'Zoom and camera presets',
    description: 'Switch angles quickly to check rows, balcony height, and screen curve.',
    actionHint: 'Scroll to zoom or pick Front, Back Balcony, or Flank views below.',
  },
  {
    id: 'choose-seat',
    number: 3,
    title: 'Choose your seat',
    description: 'Every click stays synced between the 3D auditorium and the 2D seat map.',
    actionHint: 'Select any available seat (max 8) or use Best Available Seats for 2–4.',
  },
  {
    id: 'inspect-seat',
    number: 4,
    title: 'Inspect your seat',
    description: 'Compare row, tier, and transparent INR pricing before you lock seats.',
    actionHint: 'Hover or click a seat to open its inspection badge and Zoom Here control.',
  },
  {
    id: 'seat-pov',
    number: 5,
    title: 'Experience your seat',
    description: 'Step into a first-person view and test screen angle and recline comfort.',
    actionHint:
      'Click the eye icon on any selected seat, then continue to Preview to finish booking.',
    ctaLabel: 'Try Seat POV',
  },
] as const;

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export function safeReadStorageFlag(
  storage: StorageLike | null | undefined,
  key: string,
): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function safeWriteStorageFlag(
  storage: StorageLike | null | undefined,
  key: string,
  value: boolean = true,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, value ? '1' : '0');
    return true;
  } catch {
    return false;
  }
}

export function getBrowserStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function shouldAutoOpenOnboarding(
  isVerificationRoute: boolean,
  storage: StorageLike | null | undefined,
): boolean {
  if (isVerificationRoute) return false;
  return !safeReadStorageFlag(storage, ONBOARDING_SEEN_KEY);
}

export function clampOnboardingStep(index: number): number {
  if (!Number.isFinite(index)) return 0;
  const maxIndex = ONBOARDING_STEPS.length - 1;
  return Math.min(maxIndex, Math.max(0, Math.trunc(index)));
}
