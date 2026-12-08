import React from 'react';
import { useLanguage } from '../services/i18n';
import type { FishDetection } from '../types';

interface BoundingBoxOverlayProps {
  detections: FishDetection[];
  selectedId?: string | null;
  onSelect?: (det: FishDetection) => void;
  showBoxes?: boolean;
}

export const BoundingBoxOverlay: React.FC<BoundingBoxOverlayProps> = ({
  detections,
  selectedId,
  onSelect,
  showBoxes = true,
}) => {
  const { t, tSpecies, tDisease, fmtPct } = useLanguage();

  if (!showBoxes || detections.length === 0) return null;

  return (
    <svg
      viewBox="0 0 1000 1000"
      preserveAspectRatio="none"
      className="absolute inset-0 w-full h-full pointer-events-none select-none"
      aria-label={t('Tespit edilen balık kutucuk katmanı', 'Detected fish bounding box overlay')}
    >
      {detections.map((det) => {
        const { xmin, ymin, xmax, ymax } = det.bbox;
        const w = Math.max(12, xmax - xmin);
        const h = Math.max(12, ymax - ymin);
        const isSelected = selectedId === det.id;

        const isSuspect = det.healthStatus === 'Hastalık Şüphesi';
        const isUncertain = det.healthStatus === 'Belirsiz';
        const strokeColor = isSuspect
          ? det.riskLevel === 'Kritik' || det.riskLevel === 'Yüksek'
            ? '#DC2626'
            : '#D97706'
          : isUncertain
            ? '#D97706'
            : 'var(--av-bbox-healthy)';

        const fillOpacity = isSelected ? 0.18 : 0.06;
        const trackPrefix = det.trackId !== undefined ? `#T${det.trackId} ` : '';
        const label = `${trackPrefix}${tSpecies(det.species)} ${fmtPct(det.confidence)}`;
        const labelWidth = Math.min(360, Math.max(115, label.length * 8.4 + 16));
        const labelY = ymin > 36 ? ymin - 28 : ymin + 4;

        return (
          <g
            key={det.id}
            className="pointer-events-auto cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              onSelect?.(det);
            }}
          >
            <rect
              x={xmin}
              y={ymin}
              width={w}
              height={h}
              fill={strokeColor}
              fillOpacity={fillOpacity}
              stroke={strokeColor}
              strokeWidth={isSelected ? 4 : 2.5}
              vectorEffect="non-scaling-stroke"
            />
            {/* Label background */}
            <rect
              x={xmin}
              y={labelY}
              width={labelWidth}
              height={24}
              rx={3}
              fill={strokeColor}
              fillOpacity={0.92}
            />
            <text
              x={xmin + 7}
              y={labelY + 16}
              fill="#FFFFFF"
              fontSize={13}
              fontFamily="JetBrains Mono, monospace"
              fontWeight={600}
            >
              {label}
            </text>
            {isSuspect && (
              <text
                x={xmin + 6}
                y={Math.min(990, ymax - 8)}
                fill="#FFFFFF"
                stroke="var(--av-primary)"
                strokeWidth={2.5}
                paintOrder="stroke"
                fontSize={12}
                fontFamily="DM Sans, sans-serif"
                fontWeight={700}
              >
                {det.suspectedDisease !== 'Yok'
                  ? `${t('Şüphe', 'Suspected')}: ${tDisease(det.suspectedDisease)}`
                  : t('Hastalık Şüphesi', 'Suspected Disease')}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
};
