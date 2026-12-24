import React from 'react';
import { CLOUD_MASK_COLOR, VisConfig, WATER_MASK_COLOR } from '../constants';
import { stopsToCssGradient } from '../services/spectralIndices';

const formatValue = (v: number) => (v > 0 ? `+${v.toFixed(1)}` : v.toFixed(1).replace('-', '−'));

const Swatch: React.FC<{ color: string; label: string }> = ({ color, label }) => (
  <span className="flex items-center gap-1.5">
    <span className="inline-block h-3 w-3 border border-ink" style={{ background: color }} />
    {label}
  </span>
);

/** Colour legend for an index view; its gradient uses the same stops as the image. */
export const IndexLegend: React.FC<{ config: VisConfig }> = ({ config }) => {
  if (config.stops.length === 0) return null;
  const min = config.stops[0].pos;
  const max = config.stops[config.stops.length - 1].pos;
  const zeroPct = ((0 - min) / (max - min)) * 100;

  return (
    <div className="w-full pl-[22px] text-sm">
      <div className="h-3 w-full border border-ink" style={{ background: stopsToCssGradient(config.stops) }} />
      <div className="figures relative mt-1 h-4 text-xs text-muted">
        <span className="absolute left-0">≤{formatValue(min)}</span>
        {zeroPct > 15 && zeroPct < 85 && (
          <span className="absolute -translate-x-1/2" style={{ left: `${zeroPct}%` }}>0</span>
        )}
        <span className="absolute right-0">≥{formatValue(max)}</span>
      </div>
      <div className="flex justify-between">
        <span>{config.legendLabels[0]}</span>
        <span>{config.legendLabels[1]}</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-muted">
        <Swatch color={CLOUD_MASK_COLOR} label="Cloud or shadow" />
        {config.maskWater && <Swatch color={WATER_MASK_COLOR} label="Water" />}
        <Swatch color="#000000" label="No data" />
      </div>
      <p className="mt-3 max-w-[60ch]">{config.description}</p>
      <p className="figures mt-1 text-muted">{config.formula}</p>
    </div>
  );
};
