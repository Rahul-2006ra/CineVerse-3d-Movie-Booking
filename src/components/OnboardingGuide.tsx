import { useEffect, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Eye,
  X,
} from 'lucide-react';
import { ONBOARDING_STEPS, clampOnboardingStep } from '../utils/onboarding';

interface OnboardingGuideProps {
  isOpen: boolean;
  stepIndex: number;
  isSeatViewStep: boolean;
  onStepChange: (nextIndex: number) => void;
  onDismiss: () => void;
  onTrySeatPov: () => void;
}

export function OnboardingGuide({
  isOpen,
  stepIndex,
  isSeatViewStep,
  onStepChange,
  onDismiss,
  onTrySeatPov,
}: OnboardingGuideProps) {
  const safeIndex = clampOnboardingStep(stepIndex);
  const step = ONBOARDING_STEPS[safeIndex];
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === ONBOARDING_STEPS.length - 1;
  const cardRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
        event.preventDefault();
        onDismiss();
        return;
      }
      if (!cardRef.current?.contains(document.activeElement)) return;
      if (event.key === 'ArrowRight' && !isLast) {
        event.preventDefault();
        onStepChange(safeIndex + 1);
      } else if (event.key === 'ArrowLeft' && !isFirst) {
        event.preventDefault();
        onStepChange(safeIndex - 1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isFirst, isLast, safeIndex, onStepChange, onDismiss]);

  if (!isOpen) return null;

  // Keep guide clear of the 3D viewport center, top hint bar, bottom camera preset bar,
  // and SeatViewOverlay HUD.
  const desktopPlacementClass = isSeatViewStep
    ? 'lg:top-16 lg:bottom-auto lg:left-4'
    : 'lg:bottom-[68px] lg:top-auto lg:left-4';

  return (
    <aside
      ref={cardRef}
      data-testid="onboarding-guide"
      role="region"
      aria-label="3D Cinema quick guide"
      aria-live="polite"
      className={`fixed bottom-3 inset-x-3 z-30 mx-auto max-w-sm rounded-xl border border-cyan-400/35 bg-[#0b111e]/96 p-3.5 text-slate-100 shadow-[0_18px_48px_rgba(0,0,0,0.65)] backdrop-blur-md transition-[opacity,transform] duration-200 lg:absolute lg:inset-x-auto lg:mx-0 lg:w-[320px] ${desktopPlacementClass}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px] font-semibold tracking-wide text-cyan-300">
          <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="font-mono tabular-nums">
            Step {step.number} of {ONBOARDING_STEPS.length}
          </span>
        </div>

        <button
          type="button"
          data-testid="onboarding-dismiss-btn"
          onClick={onDismiss}
          aria-label="Dismiss cinema guide"
          className="-mr-1 -mt-1 inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Slim progress indicator bars */}
      <div className="mt-2 flex items-center gap-1" aria-hidden="true">
        {ONBOARDING_STEPS.map((item, idx) => (
          <span
            key={item.id}
            className={`h-1 flex-1 rounded-full transition-colors ${
              idx < safeIndex
                ? 'bg-cyan-400/80'
                : idx === safeIndex
                  ? 'bg-cyan-300'
                  : 'bg-white/12'
            }`}
          />
        ))}
      </div>

      <h2 className="mt-2.5 font-display text-sm font-bold text-white">{step.title}</h2>
      <p className="mt-1 text-xs leading-relaxed text-slate-300">{step.description}</p>
      <p className="mt-1.5 text-[11px] leading-snug text-slate-400">{step.actionHint}</p>

      {step.ctaLabel && (
        <button
          type="button"
          data-testid="onboarding-try-pov-btn"
          onClick={onTrySeatPov}
          className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{step.ctaLabel}</span>
        </button>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
        {!isLast ? (
          <button
            type="button"
            data-testid="onboarding-skip-btn"
            onClick={onDismiss}
            className="min-h-[34px] rounded-md px-1.5 py-1 text-[11px] font-medium text-slate-400 transition-colors hover:text-slate-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
          >
            Skip
          </button>
        ) : (
          <span className="text-[11px] text-slate-500">All set to book</span>
        )}

        <div className="flex items-center gap-1.5">
          {!isFirst && (
            <button
              type="button"
              data-testid="onboarding-prev-btn"
              onClick={() => onStepChange(safeIndex - 1)}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-white/15 bg-[#121a2a] px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              <ArrowLeft className="h-3 w-3" aria-hidden="true" />
              <span>Back</span>
            </button>
          )}

          <button
            type="button"
            data-testid="onboarding-next-btn"
            onClick={() => {
              if (isLast) {
                onDismiss();
              } else {
                onStepChange(safeIndex + 1);
              }
            }}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-md bg-cyan-500 px-3 py-1 text-[11px] font-semibold text-slate-950 transition-colors hover:bg-cyan-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            <span>{isLast ? 'Done' : 'Next'}</span>
            {!isLast && <ArrowRight className="h-3 w-3" aria-hidden="true" />}
          </button>
        </div>
      </div>
    </aside>
  );
}
