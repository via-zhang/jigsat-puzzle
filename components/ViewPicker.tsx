import React from 'react';
import { VISUALIZATION_MODES, VisMode } from '../constants';

const SHORT_LABELS: Record<VisMode, string> = {
  VISUAL: 'True color',
  NDVI: 'Vegetation',
  NDWI: 'Water',
  NDBI: 'Built-up',
};

/** Satellite views: a column beside the board, or a row above it on phones. */
export const ViewPicker: React.FC<{ value: VisMode; onChange: (mode: VisMode) => void }> = ({ value, onChange }) => (
  <div role="group" aria-label="Satellite view" className="grid w-full shrink-0 grid-cols-4 self-start border border-ink md:mt-[22px] md:w-28 md:grid-cols-1">
    {Object.values(VISUALIZATION_MODES).map((config, i) => (
      <button
        key={config.id}
        type="button"
        aria-pressed={config.id === value}
        title={config.description}
        onClick={() => onChange(config.id)}
        className={`min-h-[44px] px-1 text-[13px] font-semibold md:px-3 md:text-left md:text-sm ${
          i > 0 ? 'border-l border-ink md:border-l-0 md:border-t' : ''
        } ${config.id === value ? 'bg-ink text-paper' : 'hover:bg-well'}`}
      >
        {SHORT_LABELS[config.id]}
      </button>
    ))}
  </div>
);
