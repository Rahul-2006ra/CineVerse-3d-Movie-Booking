import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Clock,
  Loader2,
  MapPin,
  Send,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import type { ConciergeRecommendation, ConciergeResponse } from '../utils/concierge';
import { formatCurrency } from '../utils/seating';

interface ConciergeDrawerProps {
  isOpen: boolean;
  cityId: string;
  dateId: string;
  onClose: () => void;
  onAsk: (params: { query: string; cityId: string; dateId: string }) => Promise<ConciergeResponse>;
  onApplyRecommendation: (rec: ConciergeRecommendation) => void;
}

const QUICK_PROMPTS = [
  'Suggest a movie tonight in Bengaluru under ₹600 with the best center view',
  'Plan a 2-ticket + snacks combo under ₹1,500',
  'Best IMAX 3D recliner view for 2 tonight',
  'Hindi comedy with snacks combo in Mumbai',
];

export function ConciergeDrawer({
  isOpen,
  cityId,
  dateId,
  onClose,
  onAsk,
  onApplyRecommendation,
}: ConciergeDrawerProps) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ConciergeResponse | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const runSearch = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    setQuery(trimmed);
    setLoading(true);
    setError(null);
    try {
      const response = await onAsk({ query: trimmed, cityId, dateId });
      setResult(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch recommendations right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await runSearch(query);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="concierge-drawer-title"
      data-testid="concierge-drawer"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-white/15 bg-[#0b101b] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#090d16] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-400/40 bg-cyan-500/15 text-cyan-300">
              <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="concierge-drawer-title"
                className="font-display text-base font-bold text-white"
              >
                CineVerse AI Concierge
              </h2>
              <p className="text-[11px] text-slate-400">
                Smart movie, budget &amp; center-seat matchmaker
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Concierge"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Quick Prompts */}
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Try Asking
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  data-testid="concierge-quick-prompt"
                  onClick={() => runSearch(prompt)}
                  className="rounded-lg border border-white/12 bg-[#0f1626] px-2.5 py-1.5 text-left text-[11px] leading-snug text-slate-200 transition-colors hover:border-cyan-400/50 hover:bg-cyan-500/10 hover:text-cyan-200"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {loading && (
            <div className="flex items-center gap-2.5 rounded-xl border border-cyan-400/30 bg-cyan-500/10 p-4 text-xs text-cyan-200">
              <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
              <span>Scanning live ₹ pricing &amp; center eye-level seats across halls...</span>
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
            >
              {error}
            </p>
          )}

          {!loading && result && (
            <div className="space-y-3" data-testid="concierge-results">
              <div className="rounded-xl border border-cyan-400/25 bg-[#0f1726] p-3.5 text-xs leading-relaxed text-slate-200">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-cyan-300">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    {result.source === 'gemini' ? 'Gemini AI Matchmaker' : 'Smart Matchmaker'}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">
                    {result.recommendations.length} picks
                  </span>
                </div>
                <p>{result.reply}</p>
              </div>

              {result.recommendations.map((rec, idx) => (
                <article
                  key={rec.id}
                  data-testid={`concierge-rec-${idx}`}
                  className="rounded-xl border border-white/12 bg-[#0d121d] p-4 space-y-2.5 transition-colors hover:border-cyan-400/45"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-sm font-bold text-white">
                        {rec.movieTitle}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1 text-amber-200">
                          <MapPin className="h-3 w-3 text-amber-400" aria-hidden="true" />
                          {rec.venueName}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-slate-200">
                          <Clock className="h-3 w-3 text-cyan-300" aria-hidden="true" />
                          {rec.showtime}
                        </span>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="block font-mono text-sm font-bold text-emerald-300 tabular-nums">
                        {formatCurrency(rec.estimatedTotal)}
                      </span>
                      <span className="block text-[10px] text-slate-400">est. incl. tax</span>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-300">{rec.reason}</p>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="rounded border border-cyan-400/35 bg-cyan-500/12 px-2 py-0.5 font-mono font-semibold text-cyan-200">
                      Seats: {rec.seatIds.join(', ')}
                    </span>
                    {rec.addonsLabel && (
                      <span className="inline-flex items-center gap-1 rounded border border-amber-400/35 bg-amber-500/12 px-2 py-0.5 text-amber-200">
                        <Utensils className="h-3 w-3" aria-hidden="true" />
                        {rec.addonsLabel}
                      </span>
                    )}
                    {rec.promoCode && (
                      <span className="rounded border border-emerald-400/35 bg-emerald-500/12 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-200">
                        {rec.promoCode}
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-400">{rec.sightlineTip}</p>

                  <button
                    type="button"
                    data-testid={`concierge-apply-${idx}`}
                    onClick={() => {
                      onApplyRecommendation(rec);
                      onClose();
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
                  >
                    <span>Select &amp; Highlight Seats in 3D</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </article>
              ))}
            </div>
          )}

          {!loading && !result && (
            <div className="rounded-xl border border-dashed border-white/12 bg-[#090d16] p-5 text-center text-xs text-slate-400">
              Ask about tonight’s movies, your ₹ budget, group size, snacks, or preferred seat view
              — I’ll match live seats and open them right inside the 3D auditorium.
            </div>
          )}
        </div>

        {/* Input Footer */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-white/10 bg-[#090d16] p-4"
        >
          <div className="flex items-center gap-2">
            <label htmlFor="concierge-query-input" className="sr-only">
              Ask CineVerse AI Concierge
            </label>
            <input
              id="concierge-query-input"
              data-testid="concierge-query-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. 2 tickets + popcorn under ₹1,500"
              className="flex-1 rounded-lg border border-white/15 bg-[#0d121d] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="submit"
              data-testid="concierge-submit-btn"
              disabled={loading || query.trim().length < 2}
              aria-label="Send message to AI Concierge"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cyan-500 text-slate-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
