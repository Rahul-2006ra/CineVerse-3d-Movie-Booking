import { useMemo } from 'react';
import { QR_QUIET_ZONE_MODULES, buildQrMatrix } from '../utils/qrMatrix';

interface BookingQrCodeProps {
  value: string;
  label: string;
  sizeClassName?: string;
  testId?: string;
}

/**
 * Renders a crisp, ISO/IEC 18004 scannable QR code with a full 4-module white
 * quiet zone for reliable scanning with Google Lens, Google Scanner, and mobile cameras.
 */
export function BookingQrCode({
  value,
  label,
  sizeClassName = 'h-40 w-40',
  testId = 'booking-qr-svg',
}: BookingQrCodeProps) {
  const qrGrid = useMemo(() => (value ? buildQrMatrix(value, 'M') : []), [value]);
  const moduleCount = qrGrid.length;
  const totalModules = moduleCount + QR_QUIET_ZONE_MODULES * 2;

  if (moduleCount === 0) return null;

  return (
    <svg
      viewBox={`0 0 ${totalModules} ${totalModules}`}
      className={sizeClassName}
      shapeRendering="crispEdges"
      role="img"
      aria-label={label}
      data-testid={testId}
      data-qr-value={value}
      data-qr-modules={moduleCount}
    >
      <rect width={totalModules} height={totalModules} fill="#ffffff" />
      {qrGrid.map((row, rIdx) =>
        row.map((filled, cIdx) =>
          filled ? (
            <rect
              key={`${rIdx}-${cIdx}`}
              x={cIdx + QR_QUIET_ZONE_MODULES}
              y={rIdx + QR_QUIET_ZONE_MODULES}
              width={1}
              height={1}
              fill="#090d16"
            />
          ) : null,
        ),
      )}
    </svg>
  );
}
