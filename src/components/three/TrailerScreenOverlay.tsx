import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Hand,
  Loader2,
  MousePointerClick,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { MovieOption } from '../../data/movies';
import {
  buildYouTubeEmbedUrl,
  buildYouTubeWatchUrl,
  describeYouTubeError,
  isValidYouTubeVideoId,
} from '../../utils/screenProjection';
import { TRAILER_PLANE_HEIGHT, TRAILER_PLANE_WIDTH } from './ScreenProjectionBridge';

interface TrailerScreenOverlayProps {
  movie: MovieOption;
  allMovies: MovieOption[];
  overlayRef: RefObject<HTMLDivElement | null>;
  isSeatViewStep: boolean;
  onSelectMovie: (movieId: string) => void;
  onExitTrailer: () => void;
}

type PlayerStatus = 'loading' | 'ready' | 'playing' | 'paused' | 'ended' | 'error' | 'unavailable';

export function TrailerScreenOverlay({
  movie,
  allMovies,
  overlayRef,
  isSeatViewStep,
  onSelectMovie,
  onExitTrailer,
}: TrailerScreenOverlayProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const isIframeLoadedRef = useRef(false);
  const userMutedRef = useRef(false);
  const [status, setStatus] = useState<PlayerStatus>('loading');
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [errorCode, setErrorCode] = useState<number | null>(null);
  const [interactWithPlayer, setInteractWithPlayer] = useState(false);

  const trailer = movie.trailer;
  const videoId = trailer?.youtubeId ?? null;
  const hasValidEmbed = Boolean(trailer?.embedAllowed && isValidYouTubeVideoId(videoId));
  const watchUrl = useMemo(() => {
    if (trailer?.watchUrl) return trailer.watchUrl;
    if (isValidYouTubeVideoId(videoId)) return buildYouTubeWatchUrl(videoId);
    return null;
  }, [trailer?.watchUrl, videoId]);

  const embedUrl = useMemo(() => {
    if (!hasValidEmbed || !videoId) return null;
    const origin = typeof window !== 'undefined' ? window.location.origin : undefined;
    return buildYouTubeEmbedUrl(videoId, {
      autoplay: true,
      muted: false,
      controls: true,
      origin,
    });
  }, [hasValidEmbed, videoId]);

  // Reset player UI state cleanly whenever active movie changes
  useEffect(() => {
    isIframeLoadedRef.current = false;
    userMutedRef.current = false;
    setErrorCode(null);
    setInteractWithPlayer(false);
    setIsMuted(false);
    if (!hasValidEmbed || !videoId) {
      setStatus('unavailable');
      setIsPlaying(false);
    } else {
      setStatus('loading');
      setIsPlaying(true);
    }
  }, [movie.id, videoId, hasValidEmbed]);

  const sendYouTubeCommand = useCallback(
    (func: 'playVideo' | 'pauseVideo' | 'mute' | 'unMute' | 'stopVideo') => {
      if (!isIframeLoadedRef.current) return;
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      try {
        win.postMessage(
          JSON.stringify({
            event: 'command',
            func,
            args: [],
          }),
          'https://www.youtube.com',
        );
      } catch {
        // Ignore cross-origin postMessage failure while frame transitions
      }
    },
    [],
  );

  // Register YouTube IFrame API postMessage listener for real playback & error state
  useEffect(() => {
    if (!hasValidEmbed) return;

    const handleMessage = (event: MessageEvent) => {
      if (
        event.origin !== 'https://www.youtube.com' &&
        event.origin !== 'https://www.youtube-nocookie.com'
      ) {
        return;
      }
      if (typeof event.data !== 'string') return;
      let payload: Record<string, unknown>;
      try {
        payload = JSON.parse(event.data) as Record<string, unknown>;
      } catch {
        return;
      }

      if (payload.event === 'onReady') {
        setStatus((curr) => (curr === 'error' ? curr : 'ready'));
        if (!userMutedRef.current) {
          sendYouTubeCommand('unMute');
        }
        sendYouTubeCommand('playVideo');
      } else if (payload.event === 'onStateChange') {
        const code = Number(payload.info);
        if (code === 1) {
          setStatus('playing');
          setIsPlaying(true);
        } else if (code === 2) {
          setStatus('paused');
          setIsPlaying(false);
        } else if (code === 0) {
          setStatus('ended');
          setIsPlaying(false);
        } else if (code === 3) {
          setStatus('loading');
        } else if (code === -1 || code === 5) {
          setStatus('ready');
          setIsPlaying(false);
        }
      } else if (payload.event === 'onError') {
        const code = Number(payload.info);
        setErrorCode(Number.isFinite(code) ? code : null);
        setStatus('error');
        setIsPlaying(false);
      } else if (payload.event === 'infoDelivery' && payload.info && typeof payload.info === 'object') {
        const info = payload.info as Record<string, unknown>;
        if (typeof info.playerState === 'number') {
          if (info.playerState === 1) {
            setStatus('playing');
            setIsPlaying(true);
          } else if (info.playerState === 2) {
            setStatus('paused');
            setIsPlaying(false);
          } else if (info.playerState === 0) {
            setStatus('ended');
            setIsPlaying(false);
          } else if (info.playerState === -1 || info.playerState === 5) {
            setIsPlaying(false);
          }
        }
        if (typeof info.muted === 'boolean') {
          setIsMuted(info.muted);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, [hasValidEmbed, sendYouTubeCommand]);

  // Subscribe to YouTube API events once iframe loads
  const handleIframeLoad = useCallback(() => {
    isIframeLoadedRef.current = true;
    setStatus((curr) => (curr === 'loading' ? 'ready' : curr));
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        JSON.stringify({ event: 'listening', id: movie.id }),
        'https://www.youtube.com',
      );
      win.postMessage(
        JSON.stringify({
          event: 'command',
          func: 'addEventListener',
          args: ['onStateChange'],
        }),
        'https://www.youtube.com',
      );
      win.postMessage(
        JSON.stringify({
          event: 'command',
          func: 'addEventListener',
          args: ['onError'],
        }),
        'https://www.youtube.com',
      );
    } catch {
      // Cross-origin postMessage ignored safely
    }
  }, [movie.id]);

  const handleTogglePlay = () => {
    if (!hasValidEmbed || status === 'error') return;
    if (isPlaying) {
      sendYouTubeCommand('pauseVideo');
      setIsPlaying(false);
      setStatus('paused');
    } else {
      sendYouTubeCommand('playVideo');
      setIsPlaying(true);
      setStatus('playing');
    }
  };

  const handleToggleMute = () => {
    if (!hasValidEmbed || status === 'error') return;
    if (isMuted) {
      userMutedRef.current = false;
      sendYouTubeCommand('unMute');
      setIsMuted(false);
    } else {
      userMutedRef.current = true;
      sendYouTubeCommand('mute');
      setIsMuted(true);
    }
  };

  return (
    <>
      {/* 3D Perspective-Aligned Cinema Screen Plane */}
      <div
        ref={overlayRef}
        data-testid="trailer-screen-plane"
        data-movie-id={movie.id}
        data-youtube-id={videoId ?? ''}
        aria-label={`Official trailer screen for ${movie.subtitle}`}
        className={`absolute top-0 left-0 z-[5] origin-top-left overflow-hidden bg-black will-change-transform ${
          interactWithPlayer ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
        style={{
          width: `${TRAILER_PLANE_WIDTH}px`,
          height: `${TRAILER_PLANE_HEIGHT}px`,
          visibility: 'hidden',
          opacity: 0,
          boxShadow: `0 0 42px ${movie.secondaryHex}55, inset 0 0 0 4px #05070b`,
        }}
      >
        {hasValidEmbed && embedUrl && status !== 'error' ? (
          <div className="relative h-full w-full bg-black">
            <iframe
              key={`${movie.id}-${videoId}`}
              ref={iframeRef}
              src={embedUrl}
              title={`${movie.subtitle} — Official Trailer`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
              onLoad={handleIframeLoad}
              className="h-full w-full border-0 bg-black"
            />
            {status === 'loading' && (
              <div
                data-testid="trailer-loading-indicator"
                className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#05070c]/90 text-slate-200"
              >
                <Loader2 className="h-9 w-9 animate-spin text-cyan-400" aria-hidden="true" />
                <p className="font-mono text-sm font-semibold tracking-wider uppercase text-cyan-200">
                  Loading Official Trailer · {movie.subtitle}
                </p>
              </div>
            )}
          </div>
        ) : (
          <div
            data-testid="trailer-fallback-card"
            className="pointer-events-auto flex h-full w-full flex-col items-center justify-center gap-4 px-12 text-center"
            style={{
              background: `radial-gradient(circle at 50% 35%, ${movie.accentHex}38 0%, #060912 68%)`,
            }}
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-full border border-amber-400/40 bg-amber-500/15 text-amber-300">
              <AlertTriangle className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <p className="font-mono text-sm font-semibold uppercase tracking-widest text-amber-300">
                {status === 'error' ? 'Playback Restricted in Embed' : 'Trailer Unavailable In-Theatre'}
              </p>
              <h3 className="font-display text-3xl font-bold text-white">{movie.subtitle}</h3>
              <p className="mx-auto max-w-xl text-base text-slate-300">
                {status === 'error'
                  ? describeYouTubeError(errorCode)
                  : 'An embeddable official studio trailer is not currently available for this title.'}
              </p>
            </div>
            {watchUrl && (
              <a
                href={watchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-5 py-2.5 text-base font-semibold text-white transition-colors hover:bg-rose-500"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                <span>Open Official Trailer on YouTube</span>
              </a>
            )}
          </div>
        )}
      </div>

      {/* Floating Compact Trailer Controls Bar (single-row, never overlaps 3D screen or Seat POV HUD) */}
      <div
        data-testid="trailer-controls-bar"
        className={`pointer-events-auto absolute left-1/2 z-20 flex max-w-[calc(100%-1.25rem)] -translate-x-1/2 flex-nowrap items-center gap-1.5 overflow-x-auto rounded-xl border border-cyan-400/35 bg-[#0b101b]/95 px-2 py-1.5 shadow-2xl sm:gap-2.5 sm:px-3.5 ${
          isSeatViewStep ? 'top-12 sm:top-14' : 'top-2.5 sm:top-3'
        }`}
        role="region"
        aria-label="In-theatre trailer controls"
      >
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full bg-rose-500" aria-hidden="true" />
          <label htmlFor="trailer-movie-switcher" className="sr-only">
            Switch trailer movie
          </label>
          <select
            id="trailer-movie-switcher"
            data-testid="trailer-movie-switcher"
            value={movie.id}
            onChange={(e) => onSelectMovie(e.target.value)}
            className="w-[120px] shrink-0 truncate rounded-md border border-white/15 bg-[#121a2b] px-1.5 py-1 text-xs font-semibold text-white focus:border-cyan-400 focus:outline-none sm:w-auto sm:max-w-[180px] sm:px-2"
          >
            {allMovies.map((m) => (
              <option key={m.id} value={m.id} className="bg-[#0d121d] text-slate-100">
                {m.subtitle}
              </option>
            ))}
          </select>
          {trailer?.officialChannel && (
            <span className="hidden xl:inline whitespace-nowrap text-[11px] text-slate-400">
              {trailer.officialChannel}
            </span>
          )}
        </div>

        <div className="flex shrink-0 flex-nowrap items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            data-testid="trailer-play-pause-btn"
            disabled={!hasValidEmbed || status === 'error'}
            onClick={handleTogglePlay}
            aria-label={isPlaying ? 'Pause trailer' : 'Play trailer'}
            className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#141d2e] px-2 py-1 text-[11px] font-semibold text-slate-100 transition-colors hover:border-cyan-400/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            data-testid="trailer-mute-btn"
            disabled={!hasValidEmbed || status === 'error'}
            onClick={handleToggleMute}
            aria-label={isMuted ? 'Unmute trailer' : 'Mute trailer'}
            className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#141d2e] px-2 py-1 text-[11px] font-semibold text-slate-100 transition-colors hover:border-cyan-400/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isMuted ? (
              <VolumeX className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{isMuted ? 'Unmute' : 'Mute'}</span>
          </button>

          <button
            type="button"
            data-testid="trailer-interact-toggle"
            aria-pressed={interactWithPlayer}
            onClick={() => setInteractWithPlayer((v) => !v)}
            title={
              interactWithPlayer
                ? 'Switch back to dragging 3D camera over the screen'
                : 'Click directly inside the YouTube player controls'
            }
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
              interactWithPlayer
                ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                : 'border-white/15 bg-[#141d2e] text-slate-300 hover:border-cyan-400/50 hover:text-white'
            }`}
          >
            {interactWithPlayer ? (
              <MousePointerClick className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Hand className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden md:inline">
              {interactWithPlayer ? 'Player Active' : 'Drag 3D'}
            </span>
          </button>

          {watchUrl && (
            <a
              href={watchUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="trailer-youtube-link"
              title="Open official trailer on YouTube"
              className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#141d2e] px-2 py-1 text-[11px] font-semibold text-rose-200 whitespace-nowrap transition-colors hover:border-rose-400/50 hover:bg-rose-500/15"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden lg:inline">YouTube</span>
            </a>
          )}

          <button
            type="button"
            data-testid="exit-trailer-btn"
            onClick={onExitTrailer}
            className="inline-flex items-center gap-1 rounded-md bg-cyan-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 whitespace-nowrap transition-colors hover:bg-cyan-400"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sm:hidden">Exit</span>
            <span className="hidden sm:inline">Exit Trailer</span>
          </button>
        </div>
      </div>
    </>
  );
}
