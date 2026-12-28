import { useState, type FormEvent } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Clapperboard,
  Clock,
  ExternalLink,
  Film,
  Globe,
  Loader2,
  Play,
  Star,
  Users,
  X,
} from 'lucide-react';
import type { MovieOption } from '../data/movies';
import { calculateReviewSummary, type MovieReview } from '../utils/operations';
import type { ConfirmedTicket } from '../utils/seating';

interface TrailerModalProps {
  movie: MovieOption | null;
  reviews: MovieReview[];
  isWatchlisted: boolean;
  bookings: ConfirmedTicket[];
  onClose: () => void;
  onWatchTrailerIn3D: (movieId: string) => void;
  onSelectAndBook: (movieId: string) => void;
  onToggleWatchlist: (movieId: string) => void;
  onSubmitReview: (params: {
    movieId: string;
    reviewerName: string;
    rating: number;
    comment: string;
    bookingCode?: string;
  }) => Promise<void>;
}

export function TrailerModal({
  movie,
  reviews,
  isWatchlisted,
  bookings,
  onClose,
  onWatchTrailerIn3D,
  onSelectAndBook,
  onToggleWatchlist,
  onSubmitReview,
}: TrailerModalProps) {
  const [reviewerName, setReviewerName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccess, setReviewSuccess] = useState(false);

  if (!movie) return null;

  const summary = calculateReviewSummary(reviews);
  const verifiedBooking = bookings.find(
    (b) => b.movieId === movie.id && b.status !== 'cancelled',
  );

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setReviewError(null);
    setReviewSuccess(false);
    try {
      await onSubmitReview({
        movieId: movie.id,
        reviewerName: (reviewerName.trim() || verifiedBooking?.guest.fullName || '').trim(),
        rating,
        comment: comment.trim(),
        bookingCode: verifiedBooking?.bookingCode,
      });
      setComment('');
      setReviewSuccess(true);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to post review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trailer-modal-title"
      data-testid="trailer-modal"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0c111d] shadow-2xl">
        {/* Cinematic Trailer Preview Banner */}
        <div
          className="relative flex min-h-[200px] flex-col justify-between overflow-hidden border-b border-white/10 p-6"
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
              {summary.count > 0 && (
                <span className="inline-flex items-center gap-1 rounded border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-200">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                  {summary.averageRating}/5 ({summary.count})
                </span>
              )}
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

          <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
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

        {/* Synopsis, Cast, Trailer Highlights & Verified Reviews */}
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

          {/* Verified Viewer Ratings & Reviews */}
          <section
            aria-label="Verified viewer ratings and reviews"
            className="border-t border-white/10 pt-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-white">
                  Verified Viewer Ratings &amp; Reviews
                </h3>
                <p className="text-[11px] text-slate-400">
                  {summary.count === 0
                    ? 'Be the first to rate this screening.'
                    : `${summary.averageRating} / 5 average across ${summary.count} ${summary.count === 1 ? 'review' : 'reviews'} (${summary.verifiedCount} verified ticket ${summary.verifiedCount === 1 ? 'buyer' : 'buyers'})`}
                </p>
              </div>
              {verifiedBooking && (
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-1 text-[10px] font-bold text-emerald-200">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  Verified Buyer ({verifiedBooking.bookingCode})
                </span>
              )}
            </div>

            {/* Review Form */}
            <form
              onSubmit={handleReviewSubmit}
              className="rounded-xl border border-white/10 bg-[#090d16] p-3.5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1" role="radiogroup" aria-label="Star rating">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      data-testid={`review-star-${star}`}
                      aria-checked={rating === star}
                      role="radio"
                      onClick={() => setRating(star)}
                      className="rounded p-0.5 transition-transform hover:scale-110"
                      aria-label={`Rate ${star} stars`}
                    >
                      <Star
                        className={`h-5 w-5 ${
                          star <= rating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-600'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                  <span className="ml-1.5 font-mono text-xs font-bold text-amber-300">
                    {rating}/5
                  </span>
                </div>

                <input
                  type="text"
                  data-testid="review-name-input"
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder={verifiedBooking?.guest.fullName || 'Your name'}
                  className="w-full sm:w-44 rounded-lg border border-white/15 bg-[#0d121d] px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  data-testid="review-comment-input"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share sound, screen quality, or seat view thoughts..."
                  className="flex-1 rounded-lg border border-white/15 bg-[#0d121d] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="submit"
                  data-testid="submit-review-btn"
                  disabled={submitting}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                  <span>Post Review</span>
                </button>
              </div>

              {reviewError && (
                <p role="alert" className="text-[11px] text-rose-400">
                  {reviewError}
                </p>
              )}
              {reviewSuccess && (
                <p className="text-[11px] font-medium text-emerald-300">
                  Review published!{verifiedBooking ? ' Tagged as Verified Ticket Buyer.' : ''}
                </p>
              )}
            </form>

            {/* Existing Reviews */}
            {reviews.length > 0 && (
              <div className="space-y-2" data-testid="reviews-list">
                {reviews.map((rev) => (
                  <article
                    key={rev.id}
                    className="rounded-lg border border-white/8 bg-[#090d16] p-3 text-xs space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-white">{rev.reviewerName}</span>
                        {rev.isVerifiedBuyer && (
                          <span
                            data-testid="verified-buyer-badge"
                            className="inline-flex items-center gap-1 rounded border border-emerald-400/40 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200"
                          >
                            <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />
                            Verified Ticket Buyer
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-amber-300">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                        {rev.rating}/5
                      </span>
                    </div>
                    <p className="text-slate-300 leading-relaxed">{rev.comment}</p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#080c15] px-6 py-3.5">
          <button
            type="button"
            data-testid="modal-watchlist-btn"
            onClick={() => onToggleWatchlist(movie.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
              isWatchlisted
                ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                : 'border-white/15 bg-[#0d121d] text-slate-200 hover:bg-white/10'
            }`}
          >
            {isWatchlisted ? (
              <BookmarkCheck className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            ) : (
              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isWatchlisted ? 'Saved to Watchlist' : 'Watchlist / Remind Me'}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {movie.trailer?.watchUrl && (
              <a
                href={movie.trailer.watchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#121929] px-3 py-2 text-xs font-semibold text-rose-200 hover:border-rose-400/50 hover:bg-rose-500/15"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>YouTube</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                onWatchTrailerIn3D(movie.id);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/50 bg-rose-500/20 px-3.5 py-2 text-xs font-semibold text-rose-100 transition-colors hover:bg-rose-500/35"
            >
              <Play className="h-3.5 w-3.5 fill-rose-300 text-rose-300" aria-hidden="true" />
              <span>Watch on 3D Screen</span>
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
    </div>
  );
}
