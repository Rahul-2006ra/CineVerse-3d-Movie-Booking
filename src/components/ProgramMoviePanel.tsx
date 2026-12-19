import { useState, type FormEvent } from 'react';
import { CheckCircle2, Film, Loader2, PlusCircle, Sparkles } from 'lucide-react';
import { SHOWTIMES, type MovieOption, type VenueTierBadge } from '../data/movies';
import type { CustomMovieInput } from '../utils/operations';

interface ProgramMoviePanelProps {
  customMovies: MovieOption[];
  onPublishMovie: (input: CustomMovieInput) => Promise<MovieOption>;
  onJumpToMovie: (movieId: string) => void;
}

const LANGUAGES = ['Hindi', 'Kannada', 'Telugu', 'Tamil', 'English', 'Malayalam'];
const FORMATS = ['IMAX 3D', 'Dolby Atmos', '4DX / Laser', '2D'];
const RATINGS = ['U', 'UA 13+', 'UA 16+', 'A'];
const VENUE_TIERS: (VenueTierBadge | 'All Tiers')[] = [
  'All Tiers',
  'Local Multiplex',
  'Premium Recliner',
  'Luxury Mall Lounge',
];

export function ProgramMoviePanel({
  customMovies,
  onPublishMovie,
  onJumpToMovie,
}: ProgramMoviePanelProps) {
  const [form, setForm] = useState<CustomMovieInput>({
    title: '',
    language: 'Kannada',
    format: 'IMAX 3D',
    rating: 'UA 13+',
    venueTier: 'Luxury Mall Lounge',
    showtime: '06:30 PM',
    runtime: '2h 25m',
    genre: 'Special Screening',
    synopsis: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [published, setPublished] = useState<MovieOption | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    setPublished(null);
    try {
      const movie = await onPublishMovie(form);
      setPublished(movie);
      setForm((prev) => ({ ...prev, title: '', synopsis: '' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish screening.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12" data-testid="program-movie-panel">
      {/* Publish Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-white/10 bg-[#0d121d] p-5 lg:col-span-7"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-400/35 bg-amber-500/15 text-amber-300">
            <PlusCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Program Show / Movie
            </h2>
            <p className="text-xs text-slate-400">
              Publish a new feature or special screening straight into live customer inventory
            </p>
          </div>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="prog-title"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Movie / Screening Title
            </label>
            <input
              id="prog-title"
              data-testid="program-movie-title"
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g., Kantara Chapter 2 — Fan Premiere"
              className="w-full rounded-lg border border-white/15 bg-[#090d16] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="prog-language"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Primary Language
            </label>
            <select
              id="prog-language"
              data-testid="program-movie-language"
              value={form.language}
              onChange={(e) => setForm((f) => ({ ...f, language: e.target.value }))}
              className="w-full rounded-lg border border-white/15 bg-[#090d16] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="prog-format"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Screening Format
            </label>
            <select
              id="prog-format"
              data-testid="program-movie-format"
              value={form.format}
              onChange={(e) => setForm((f) => ({ ...f, format: e.target.value }))}
              className="w-full rounded-lg border border-white/15 bg-[#090d16] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
            >
              {FORMATS.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {fmt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="prog-rating"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Censor Rating
            </label>
            <select
              id="prog-rating"
              data-testid="program-movie-rating"
              value={form.rating}
              onChange={(e) => setForm((f) => ({ ...f, rating: e.target.value }))}
              className="w-full rounded-lg border border-white/15 bg-[#090d16] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
            >
              {RATINGS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="prog-tier"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Target Venue Tier
            </label>
            <select
              id="prog-tier"
              data-testid="program-movie-tier"
              value={form.venueTier}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  venueTier: e.target.value as VenueTierBadge | 'All Tiers',
                }))
              }
              className="w-full rounded-lg border border-white/15 bg-[#090d16] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
            >
              {VENUE_TIERS.map((tier) => (
                <option key={tier} value={tier}>
                  {tier}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="prog-showtime"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Featured Showtime Slot
            </label>
            <select
              id="prog-showtime"
              data-testid="program-movie-showtime"
              value={form.showtime}
              onChange={(e) => setForm((f) => ({ ...f, showtime: e.target.value }))}
              className="w-full rounded-lg border border-white/15 bg-[#090d16] px-3 py-2 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
            >
              {SHOWTIMES.map((time) => (
                <option key={time} value={time}>
                  {time}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="prog-runtime"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Runtime
            </label>
            <input
              id="prog-runtime"
              type="text"
              value={form.runtime || ''}
              onChange={(e) => setForm((f) => ({ ...f, runtime: e.target.value }))}
              placeholder="2h 25m"
              className="w-full rounded-lg border border-white/15 bg-[#090d16] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="prog-synopsis"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Short Synopsis (optional)
            </label>
            <textarea
              id="prog-synopsis"
              rows={2}
              value={form.synopsis || ''}
              onChange={(e) => setForm((f) => ({ ...f, synopsis: e.target.value }))}
              placeholder="Exclusive premiere screening with reserved 3D seat selection."
              className="w-full rounded-lg border border-white/15 bg-[#090d16] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="text-xs text-rose-400">
            {error}
          </p>
        )}

        {published && (
          <div
            data-testid="program-movie-success"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-400/40 bg-emerald-500/12 px-3.5 py-2.5 text-xs text-emerald-200"
          >
            <span className="flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" aria-hidden="true" />
              Published &ldquo;{published.subtitle}&rdquo; live!
            </span>
            <button
              type="button"
              onClick={() => onJumpToMovie(published.id)}
              className="rounded bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-emerald-400"
            >
              Open in Customer View
            </button>
          </div>
        )}

        <button
          type="submit"
          data-testid="publish-movie-btn"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300 disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Publishing Screening...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Publish Live to Booking Screen</span>
            </>
          )}
        </button>
      </form>

      {/* Live Partner Screenings List */}
      <section className="space-y-3 rounded-xl border border-white/10 bg-[#0d121d] p-5 lg:col-span-5">
        <div className="flex items-center gap-2">
          <Film className="h-4 w-4 text-cyan-300" aria-hidden="true" />
          <h3 className="font-display text-sm font-semibold text-white">
            Partner-Programmed Screenings ({customMovies.length})
          </h3>
        </div>

        {customMovies.length === 0 ? (
          <div className="rounded-lg border border-dashed border-white/12 bg-[#090d16] p-6 text-center text-xs text-slate-400">
            No custom screenings published yet. Use the form on the left to add a live premiere or
            special event showtime.
          </div>
        ) : (
          <div className="space-y-2.5">
            {customMovies.map((m) => (
              <div
                key={m.id}
                className="rounded-lg border border-white/10 bg-[#090d16] p-3.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-display text-sm font-bold text-white">{m.subtitle}</p>
                    <p className="text-[11px] text-slate-400">
                      {m.format} · {m.rating} · {m.languages.join(', ')}
                    </p>
                  </div>
                  <span className="shrink-0 rounded border border-amber-400/35 bg-amber-500/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
                    {m.preferredShowtime || 'All Slots'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">{m.venueTierLabel || 'All Tiers'}</span>
                  <button
                    type="button"
                    onClick={() => onJumpToMovie(m.id)}
                    className="font-semibold text-cyan-300 hover:text-cyan-200"
                  >
                    Preview &amp; Book →
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
