import React from 'react';

interface SegmentedProps<T extends string | number> {
  label: string;
  hideLabel?: boolean;
  options: { value: T; label: string }[];
  value: T;
  disabled?: boolean;
  onChange: (value: T) => void;
}

/** A row of joined cells where exactly one is chosen. */
export const Segmented = <T extends string | number>({
  label, hideLabel = false, options, value, disabled = false, onChange,
}: SegmentedProps<T>) => (
  <div role="group" aria-label={label}>
    {!hideLabel && <p className="mb-1.5 text-sm text-muted">{label}</p>}
    <div className="flex border border-ink">
      {options.map((option, i) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          disabled={disabled}
          onClick={() => onChange(option.value)}
          className={`min-h-[44px] flex-1 whitespace-nowrap px-3 text-sm font-semibold disabled:opacity-50 ${i > 0 ? 'border-l border-ink' : ''} ${
            option.value === value ? 'bg-ink text-paper' : 'hover:bg-well'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  </div>
);
