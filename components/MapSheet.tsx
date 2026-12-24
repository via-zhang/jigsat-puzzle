import React, { useMemo } from 'react';
import { getAxisLabels } from '../services/graticule';

interface MapSheetProps {
  /** [minLng, minLat, maxLng, maxLat] of the content; omit to leave out the coordinates. */
  bbox?: number[] | null;
  children: React.ReactNode;
}

/** Marks the true coordinates of the image along its top and left edges. */
export const MapSheet: React.FC<MapSheetProps> = ({ bbox, children }) => {
  const labels = useMemo(
    () => bbox && { lng: getAxisLabels(bbox[0], bbox[2], 'lng'), lat: getAxisLabels(bbox[1], bbox[3], 'lat') },
    [bbox]
  );

  return (
    <div className={`relative w-full ${labels ? 'pl-[22px] pt-[22px]' : ''}`}>
      {labels && (
        <div aria-hidden="true">
          <div className="absolute left-[22px] right-0 top-0 h-[22px]">
            {labels.lng.map((l) => (
              <React.Fragment key={l.text}>
                <span className="sheet-label top-[2px] -translate-x-1/2" style={{ left: `${l.pos}%` }}>{l.text}</span>
                <span className="absolute bottom-0 h-[5px] w-px bg-ink" style={{ left: `${l.pos}%` }} />
              </React.Fragment>
            ))}
          </div>
          {/* Latitude grows upwards, so positions are measured from the bottom. */}
          <div className="absolute bottom-0 left-0 top-[22px] w-[22px]">
            {labels.lat.map((l) => (
              <React.Fragment key={l.text}>
                <span className="sheet-label left-[8px] -translate-x-1/2 translate-y-1/2 -rotate-90" style={{ bottom: `${l.pos}%` }}>{l.text}</span>
                <span className="absolute right-0 h-px w-[5px] bg-ink" style={{ bottom: `${l.pos}%` }} />
              </React.Fragment>
            ))}
          </div>
        </div>
      )}
      {children}
    </div>
  );
};

/** `boardKm` is the ground distance across the board, so the bar is drawn to scale. */
export const ScaleBar: React.FC<{ boardKm: number }> = ({ boardKm }) => {
  const cells = [0, 5, 10, 15];
  return (
    <div role="img" aria-label={`Scale bar: 20 kilometers. The map is ${boardKm} kilometers across.`} className="w-full pl-[22px]">
      <div style={{ width: `${(20 / boardKm) * 100}%` }}>
        <div className="flex h-[7px] border border-ink">
          {cells.map((km, i) => <div key={km} className={`flex-1 ${i % 2 === 0 ? 'bg-ink' : ''}`} />)}
        </div>
        <div className="figures relative mt-1 h-4 text-xs text-muted">
          <span className="absolute left-0">0</span>
          <span className="absolute left-1/2 -translate-x-1/2">10</span>
          <span className="absolute left-full -translate-x-1/2 whitespace-nowrap">20 km</span>
        </div>
      </div>
    </div>
  );
};
