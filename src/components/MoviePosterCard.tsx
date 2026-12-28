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
  } else if (movie.posterCode === 'avatar3') {
    const aura = ctx.createRadialGradient(cx, cy - 8, 8, cx, cy - 8, 120);
    aura.addColorStop(0, 'rgba(249, 115, 22, 0.92)');
    aura.addColorStop(0.42, 'rgba(234, 88, 12, 0.42)');
    aura.addColorStop(0.75, 'rgba(56, 189, 248, 0.28)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    // Floating volcanic ember ring + bioluminescent Pandoran crest
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy - 8, 52, 0.25, Math.PI - 0.25);
    ctx.stroke();
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy - 8, 42, Math.PI + 0.3, Math.PI * 2 - 0.3);
    ctx.stroke();

    // Stylized rising phoenix flame & volcanic peak
    ctx.fillStyle = '#180804';
    ctx.beginPath();
    ctx.moveTo(cx - 64, cy + 56);
    ctx.lineTo(cx - 20, cy - 6);
    ctx.lineTo(cx, cy - 42);
    ctx.lineTo(cx + 22, cy - 2);
    ctx.lineTo(cx + 64, cy + 56);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Floating glowing ash embers
    for (let i = 0; i < 8; i++) {
      const ex = cx - 44 + i * 12;
      const ey = cy - 48 + (i % 3) * 18;
      ctx.fillStyle = i % 2 === 0 ? '#fdba74' : '#7dd3fc';
      ctx.beginPath();
      ctx.arc(ex, ey, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (movie.posterCode === 'fantastic4') {
    const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, 118);
    aura.addColorStop(0, 'rgba(56, 189, 248, 0.85)');
    aura.addColorStop(0.5, 'rgba(2, 132, 199, 0.36)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    // Retro-futuristic orbital rings
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.5)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 70, 24, -0.35, 0, Math.PI * 2);
    ctx.stroke();

    // Classic Fantastic Four circular emblem
    ctx.fillStyle = '#07223b';
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '900 50px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('4', cx - 1, cy + 3);
    ctx.textBaseline = 'alphabetic';
  } else if (movie.posterCode === 'thunderbolts') {
    const aura = ctx.createRadialGradient(cx, cy, 6, cx, cy, 115);
    aura.addColorStop(0, 'rgba(245, 158, 11, 0.72)');
    aura.addColorStop(0.45, 'rgba(100, 116, 139, 0.36)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    // Tactical crosshair / asterisk emblem
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * 14, cy + Math.sin(ang) * 14);
      ctx.lineTo(cx + Math.cos(ang) * 52, cy + Math.sin(ang) * 52);
      ctx.stroke();
    }
    ctx.fillStyle = '#0b1019';
    ctx.beginPath();
    ctx.arc(cx, cy, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (movie.posterCode === 'cap4') {
    const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, 118);
    aura.addColorStop(0, 'rgba(220, 38, 38, 0.78)');
    aura.addColorStop(0.5, 'rgba(37, 99, 235, 0.36)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    // Iconic concentric shield motif
    const rings: Array<[number, string]> = [
      [48, '#dc2626'],
      [38, '#e2e8f0'],
      [28, '#dc2626'],
      [19, '#1d4ed8'],
    ];
    for (const [r, color] of rings) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // 5-point center star
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? 12 : 5;
      const sx = cx + Math.cos(ang) * rad;
      const sy = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
  } else if (movie.posterCode === 'deadpool3') {
    const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, 118);
    aura.addColorStop(0, 'rgba(225, 29, 72, 0.85)');
    aura.addColorStop(0.48, 'rgba(250, 204, 21, 0.36)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    // Diagonal slash claws across split crimson/gold medallion
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    for (let s = -1; s <= 1; s++) {
      ctx.beginPath();
      ctx.moveTo(cx - 56 + s * 14, cy + 44);
      ctx.lineTo(cx + 34 + s * 14, cy - 48);
      ctx.stroke();
    }
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, 42, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(cx, cy, 42, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
  } else if (movie.posterCode === 'insideout2') {
    const aura = ctx.createRadialGradient(cx, cy, 6, cx, cy, 118);
    aura.addColorStop(0, 'rgba(249, 115, 22, 0.85)');
    aura.addColorStop(0.45, 'rgba(56, 189, 248, 0.36)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    // Radiant cluster of colorful glowing memory orbs
    const orbs: Array<[number, number, number, string]> = [
      [cx - 28, cy - 18, 20, '#facc15'], // Joy
      [cx + 26, cy - 22, 18, '#38bdf8'], // Sadness
      [cx + 30, cy + 16, 16, '#ef4444'], // Anger
      [cx - 32, cy + 18, 15, '#a855f7'], // Fear
      [cx, cy + 26, 14, '#22c55e'],      // Disgust
      [cx, cy - 4, 24, '#f97316'],       // Anxiety centerpiece
    ];
    for (const [ox, oy, r, col] of orbs) {
      const og = ctx.createRadialGradient(ox - 5, oy - 5, 2, ox, oy, r);
      og.addColorStop(0, '#ffffff');
      og.addColorStop(0.45, col);
      og.addColorStop(1, `${col}66`);
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (movie.posterCode === 'moana2') {
    const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, 120);
    aura.addColorStop(0, 'rgba(45, 212, 191, 0.88)');
    aura.addColorStop(0.5, 'rgba(14, 165, 233, 0.38)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    // Stylized Polynesian ocean spiral wave & golden sunrise
    ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.beginPath();
    ctx.arc(cx, cy - 28, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 34, 0.35, Math.PI * 1.78);
    ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 22, -0.4, Math.PI * 1.45);
    ctx.stroke();

    // Sweeping wayfinder wave crest
    ctx.fillStyle = '#082f49';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.64);
    ctx.quadraticCurveTo(w * 0.35, h * 0.52, w * 0.72, h * 0.62);
    ctx.quadraticCurveTo(w * 0.9, h * 0.66, w, h * 0.58);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
  } else {
    const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, 115);
    glow.addColorStop(0, `${movie.accentHex}cc`);
    glow.addColorStop(0.5, `${movie.secondaryHex}55`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = movie.secondaryHex;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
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
