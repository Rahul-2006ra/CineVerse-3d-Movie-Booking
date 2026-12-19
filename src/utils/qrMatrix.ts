/**
 * Deterministic high-contrast QR-style SVG matrix builder used for both the
 * dynamic server-signed UPI payment sheet and the issued Digital Cinema Pass.
 */
export function buildQrMatrix(seedText: string, size: number = 21): boolean[][] {
  const safeSize = Math.max(17, Math.min(29, size));
  const grid: boolean[][] = Array.from({ length: safeSize }, () =>
    Array.from({ length: safeSize }, () => false),
  );

  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const border = r === 0 || r === 4 || c === 0 || c === 4;
        const center = r === 2 && c === 2;
        grid[r0 + r][c0 + c] = border || center;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, safeSize - 5);
  drawFinder(safeSize - 5, 0);

  // Subtle timing tracks between finder patterns
  for (let i = 6; i < safeSize - 6; i++) {
    grid[4][i] = i % 2 === 0;
    grid[i][4] = i % 2 === 0;
  }

  let seed = 0x811c9dc5;
  for (let i = 0; i < seedText.length; i++) {
    seed ^= seedText.charCodeAt(i);
    seed = Math.imul(seed, 0x01000193);
  }

  const nextBit = (r: number, c: number): boolean => {
    let x = (seed ^ Math.imul(r + 1, 0x9e3779b1) ^ Math.imul(c + 1, 0x85ebca77)) >>> 0;
    x ^= x >>> 16;
    x = Math.imul(x, 0x7feb352d) >>> 0;
    x ^= x >>> 15;
    x = Math.imul(x, 0x846ca68b) >>> 0;
    x ^= x >>> 16;
    return (x & 1) === 1;
  };

  for (let r = 0; r < safeSize; r++) {
    for (let c = 0; c < safeSize; c++) {
      const inTopLeft = r < 6 && c < 6;
      const inTopRight = r < 6 && c >= safeSize - 6;
      const inBottomLeft = r >= safeSize - 6 && c < 6;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      if (r === 4 || c === 4) continue;

      grid[r][c] = nextBit(r, c);
    }
  }

  return grid;
}
