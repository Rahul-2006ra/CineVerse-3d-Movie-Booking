import { useEffect, useRef } from 'react';
import type { MovieOption } from '../data/movies';

interface MoviePosterCardProps {
  movie: MovieOption;
  onClick?: () => void;
  className?: string;
}

function drawPortraitPoster(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  movie: MovieOption,
) {
  ctx.clearRect(0, 0, w, h);

  // Rich layered cinema backdrop
  const bg = ctx.createLinearGradient(0, 0, w * 0.65, h);
  bg.addColorStop(0, '#070b14');
  bg.addColorStop(0.42, `${movie.accentHex}55`);
  bg.addColorStop(0.75, '#090d18');
  bg.addColorStop(1, `${movie.secondaryHex}44`);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle deterministic starfield / atmosphere specks
  let seed = 0;
  for (let i = 0; i < movie.id.length; i++) {
    seed = (seed * 31 + movie.id.charCodeAt(i)) >>> 0;
  }
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 42; i++) {
    const sx = rand() * w;
    const sy = rand() * (h * 0.72);
    const r = 0.5 + rand() * 1.4;
    ctx.fillStyle = `rgba(255,255,255,${0.12 + rand() * 0.35})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const cx = w * 0.5;
  const cy = h * 0.41;

  // Bespoke iconic motif matching the 3D curved cinema screen artwork
  if (movie.posterCode === 'doomsday') {
    const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, 110);
    glow.addColorStop(0, 'rgba(16, 185, 129, 0.8)');
    glow.addColorStop(0.45, 'rgba(6, 182, 212, 0.34)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    for (let r = 0; r < 4; r++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(r * 0.42);
      ctx.strokeStyle = r % 2 === 0 ? 'rgba(52,211,153,0.7)' : 'rgba(34,211,238,0.55)';
      ctx.lineWidth = r === 0 ? 3 : 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 52 + r * 14, 32 + r * 9, 0.2 * r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#06111a';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 52);
    ctx.lineTo(cx + 34, cy - 14);
    ctx.lineTo(cx + 22, cy + 44);
    ctx.lineTo(cx, cy + 58);
    ctx.lineTo(cx - 22, cy + 44);
    ctx.lineTo(cx - 34, cy - 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#6ee7b7';
    ctx.fillRect(cx - 18, cy - 10, 11, 4);
    ctx.fillRect(cx + 7, cy - 10, 11, 4);
  } else if (movie.posterCode === 'dune') {
    const sun = ctx.createRadialGradient(cx, cy - 10, 8, cx, cy - 10, 120);
    sun.addColorStop(0, 'rgba(251, 191, 36, 0.92)');
    sun.addColorStop(0.45, 'rgba(234, 88, 12, 0.45)');
    sun.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#0d0704';
    ctx.beginPath();
    ctx.arc(cx, cy - 8, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#170a05';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.68);
    ctx.quadraticCurveTo(w * 0.35, h * 0.54, w * 0.65, h * 0.64);
    ctx.quadraticCurveTo(w * 0.85, h * 0.7, w, h * 0.58);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
  } else if (movie.posterCode === 'mysaa') {
    const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, 115);
    aura.addColorStop(0, 'rgba(244, 63, 94, 0.85)');
    aura.addColorStop(0.55, 'rgba(190, 18, 60, 0.3)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(251, 113, 133, 0.85)';
    ctx.lineWidth = 3.5;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - 72 + i * 16, cy + 56);
      ctx.lineTo(cx + 56 + i * 16, cy - 60);
      ctx.stroke();
    }
    ctx.fillStyle = '#16060b';
    ctx.beginPath();
    ctx.arc(cx, cy, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fda4af';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (movie.posterCode === 'golmaal') {
    const pop = ctx.createRadialGradient(cx, cy, 8, cx, cy, 115);
    pop.addColorStop(0, 'rgba(250, 204, 21, 0.82)');
    pop.addColorStop(0.5, 'rgba(56, 189, 248, 0.35)');
    pop.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pop;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(250, 204, 21, 0.52)';
    ctx.lineWidth = 2.5;
    for (let a = 0; a < 10; a++) {
      const ang = (a / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * 38, cy + Math.sin(ang) * 38);
      ctx.lineTo(cx + Math.cos(ang) * 76, cy + Math.sin(ang) * 76);
      ctx.stroke();
    }
    ctx.fillStyle = '#0c182c';
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.font = '800 42px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('5', cx, cy + 2);
    ctx.textBaseline = 'alphabetic';
  } else if (movie.posterCode === 'mahakali') {
    const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, 115);
    aura.addColorStop(0, 'rgba(217, 70, 239, 0.85)');
    aura.addColorStop(0.45, 'rgba(245, 158, 11, 0.35)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 50, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 39, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#f0abfc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 52);
    ctx.lineTo(cx, cy + 50);
    ctx.moveTo(cx - 22, cy - 34);
    ctx.quadraticCurveTo(cx - 22, cy - 6, cx, cy - 6);
    ctx.quadraticCurveTo(cx + 22, cy - 6, cx + 22, cy - 34);
    ctx.stroke();
  } else if (movie.posterCode === 'lovewar') {
    const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, 115);
    glow.addColorStop(0, 'rgba(251, 113, 133, 0.82)');
    glow.addColorStop(0.5, 'rgba(245, 158, 11, 0.32)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.88)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx - 22, cy, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.92)';
    ctx.beginPath();
    ctx.arc(cx + 22, cy, 34, 0, Math.PI * 2);
    ctx.stroke();
  } else if (movie.posterCode === 'ramjanmabhoomi') {
    const sun = ctx.createRadialGradient(cx, cy - 8, 8, cx, cy - 8, 120);
    sun.addColorStop(0, 'rgba(251, 191, 36, 0.92)');
    sun.addColorStop(0.45, 'rgba(249, 115, 22, 0.45)');
    sun.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#1b0b04';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 64, cy + 44);
    ctx.lineTo(cx - 46, cy + 12);
    ctx.lineTo(cx - 20, cy + 12);
    ctx.lineTo(cx, cy - 52);
    ctx.lineTo(cx + 20, cy + 12);
    ctx.lineTo(cx + 46, cy + 12);
    ctx.lineTo(cx + 64, cy + 44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, 115);
    glow.addColorStop(0, `${movie.accentHex}cc`);
    glow.addColorStop(0.5, `${movie.secondaryHex}55`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#e0e7ff';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 46);
    ctx.lineTo(cx, cy + 42);
    ctx.moveTo(cx - 48, cy - 28);
    ctx.lineTo(cx + 48, cy - 18);
    ctx.stroke();

    ctx.strokeStyle = movie.secondaryHex;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx - 48, cy + 2, 18, 0, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 48, cy + 12, 18, 0, Math.PI);
    ctx.stroke();
  }

  // Dramatic bottom gradient scrim for legible title typography
  const scrim = ctx.createLinearGradient(0, h * 0.48, 0, h);
  scrim.addColorStop(0, 'rgba(5,8,16,0)');
  scrim.addColorStop(0.6, 'rgba(5,8,16,0.78)');
  scrim.addColorStop(1, 'rgba(4,6,12,0.98)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, h * 0.48, w, h * 0.52);

  // Subtle top film accent rule
  const topBar = ctx.createLinearGradient(0, 0, w, 0);
  topBar.addColorStop(0, movie.accentHex);
  topBar.addColorStop(1, movie.secondaryHex);
  ctx.fillStyle = topBar;
  ctx.fillRect(0, 0, w, 5);

  // Title words neatly wrapped onto max 2 lines
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  const title = movie.subtitle.toUpperCase();
  const words = title.split(/\s+/);
  let line1 = '';
  let line2 = '';
  for (const word of words) {
    if ((line1 + ' ' + word).trim().length <= 13 || line1 === '') {
      line1 = (line1 + ' ' + word).trim();
    } else {
      line2 = (line2 + ' ' + word).trim();
    }
  }
  ctx.font = line1.length > 12 || line2.length > 12 ? '800 18px "Outfit", sans-serif' : '800 21px "Outfit", sans-serif';
  if (line2) {
    ctx.fillText(line1, cx, h - 54);
    ctx.fillText(line2.slice(0, 15), cx, h - 32);
  } else {
    ctx.fillText(line1, cx, h - 38);
  }

  // Format line at footer
  ctx.fillStyle = movie.secondaryHex;
  ctx.font = '700 11px "JetBrains Mono", monospace';
  const formatLabel = movie.format.toUpperCase().slice(0, 20);
  ctx.fillText(formatLabel, cx, h - 13);
}

export function MoviePosterCard({ movie, onClick, className = '' }: MoviePosterCardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawPortraitPoster(ctx, canvas.width, canvas.height, movie);
  }, [movie]);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Select ${movie.subtitle}`}
      className={`group relative h-[138px] w-[100px] shrink-0 overflow-hidden rounded-xl border border-white/15 bg-[#090d16] shadow-lg transition-transform duration-200 hover:scale-[1.04] hover:border-cyan-400/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400 ${className}`}
    >
      <canvas
        ref={canvasRef}
        width={200}
        height={276}
        className="h-full w-full block"
        aria-hidden="true"
      />
      <span className="pointer-events-none absolute top-2 right-2 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[9px] font-bold text-amber-200 ring-1 ring-white/15">
        {movie.rating}
      </span>
      <span className="pointer-events-none absolute top-2 left-2 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[8px] font-semibold uppercase tracking-wide text-cyan-200 ring-1 ring-cyan-400/25">
        {movie.format.includes('IMAX') ? 'IMAX' : movie.format.includes('3D') ? '3D' : '2D'}
      </span>
    </button>
  );
}
