import QRCode from 'qrcode';

export type QrErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';

/** ISO/IEC 18004 standard minimum quiet zone width around a QR symbol. */
export const QR_QUIET_ZONE_MODULES = 4;

/**
 * Generates a genuine ISO/IEC 18004 standards-compliant QR module matrix
 * (scannable by Google Lens, Google Scanner, iOS Camera, and standard readers).
 */
export function buildQrMatrix(
  payload: string,
  errorCorrectionLevel: QrErrorCorrectionLevel = 'M',
): boolean[][] {
  const safeText = payload.trim();
  if (!safeText) return [];

  const qr = QRCode.create(safeText, { errorCorrectionLevel });
  const size = qr.modules.size;
  const data = qr.modules.data;

  const grid: boolean[][] = [];
  for (let r = 0; r < size; r += 1) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c += 1) {
      row.push(Boolean(data[r * size + c]));
    }
    grid.push(row);
  }
  return grid;
}

/**
 * Renders a QR boolean matrix (plus quiet zone) to raw RGBA pixel buffer.
 * Used by automated tests to verify real pixel-level QR decoding with jsQR.
 */
export function renderQrMatrixToRgba(
  matrix: boolean[][],
  scale: number = 6,
  quietZone: number = QR_QUIET_ZONE_MODULES,
): { data: Uint8ClampedArray; width: number; height: number } {
  const moduleCount = matrix.length;
  const totalModules = moduleCount + quietZone * 2;
  const width = totalModules * scale;
  const height = totalModules * scale;
  const data = new Uint8ClampedArray(width * height * 4);

  // Fill white background
  data.fill(255);

  for (let r = 0; r < moduleCount; r += 1) {
    const row = matrix[r];
    for (let c = 0; c < row.length; c += 1) {
      if (!row[c]) continue;
      const startX = (c + quietZone) * scale;
      const startY = (r + quietZone) * scale;
      for (let py = 0; py < scale; py += 1) {
        for (let px = 0; px < scale; px += 1) {
          const idx = ((startY + py) * width + (startX + px)) * 4;
          data[idx] = 9;
          data[idx + 1] = 13;
          data[idx + 2] = 22;
          data[idx + 3] = 255;
        }
      }
    }
  }

  return { data, width, height };
}
