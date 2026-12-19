import { Clapperboard, Clock, Film, Globe, Play, Users, X } from 'lucide-react';
import type { MovieOption } from '../data/movies';

interface TrailerModalProps {
  movie: MovieOption | null;
  onClose: () => void;
  onSelectAndBook: (movieId: string) => void;
}

export function TrailerModal({ movie, onClose, onSelectAndBook }: TrailerModalProps) {
  if (!movie) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trailer-modal-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0c111d] shadow-2xl">
        {/* Cinematic Trailer Preview Banner */}
        <div
          className="relative flex min-h-[210px] flex-col justify-between overflow-hidden border-b border-white/10 p-6"
          style={{
            background: `radial-gradient(circle at 75% 25%, ${movie.accentHex}44 0%, #090d16 58%, ${movie.secondaryHex}28 100%)`,
          }}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded border border-white/20 bg-black/50 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-300">
                {movie.rating}
              </span>
              <span className="rounded border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-cyan-200">
                {movie.format}
              </span>
              <span className="rounded bg-white/10 px-2 py-0.5 text-[11px] font-medium text-slate-200">
                {movie.origin}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close trailer preview"
              className="rounded-lg bg-black/40 p-1.5 text-slate-300 transition-colors hover:bg-white/15 hover:text-white"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] font-semibold tracking-wider text-amber-300">
                {movie.tagline}
              </p>
              <h2
                id="trailer-modal-title"
                className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl"
              >
                {movie.subtitle}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                  {movie.runtime}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Film className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  {movie.genre}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Globe className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                  {movie.languages.join(', ')}
                </span>
              </div>
            </div>

            <div className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-black/55 px-3 py-1.5 font-mono text-xs text-white">
              <Play className="h-3.5 w-3.5 fill-cyan-400 text-cyan-400" aria-hidden="true" />
              <span>Official Preview · {movie.trailerDuration}</span>
            </div>
          </div>
        </div>

        {/* Synopsis, Cast & Trailer Scene Highlights */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Synopsis
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-200">{movie.synopsis}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-[#090d16] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <Clapperboard className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                <span>Director</span>
              </div>
              <p className="mt-1 text-sm font-medium text-white">{movie.director}</p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#090d16] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <Users className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                <span>Featured Cast</span>
              </div>
              <p className="mt-1 text-sm font-medium text-white">{movie.cast.join(', ')}</p>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Theatrical Trailer Highlights
            </h3>
            <ul className="mt-2 space-y-2">
              {movie.trailerBeats.map((beat, idx) => (
                <li
                  key={beat}
                  className="flex items-start gap-2.5 rounded-lg border border-white/8 bg-[#090d16] px-3 py-2 text-xs text-slate-300"
                >
                  <span className="font-mono font-bold text-cyan-300 tabular-nums">
                    0{idx + 1}
                  </span>
                  <span>{beat}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 border-t border-white/10 bg-[#080c15] px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onSelectAndBook(movie.id);
              onClose();
            }}
            className="rounded-lg bg-cyan-500 px-5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
          >
            Book Seats in 3D
          </button>
        </div>
      </div>
    </div>
  );
}
