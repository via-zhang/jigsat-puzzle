import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface CalendarPickerProps {
  year: number;
  month: number; // 1-12
  availableDates: string[]; // ['2023-10-01', '2023-10-05', ...]
  isLoading: boolean;
  onMonthChange: (year: number, month: number) => void;
  onDateSelect: (date: string) => void;
}

const FIRST_YEAR = 2015; // Sentinel-2 launch
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export const CalendarPicker: React.FC<CalendarPickerProps> = ({
  year, month, availableDates, isLoading, onMonthChange, onDateSelect
}) => {
  const [yearText, setYearText] = useState(String(year));
  useEffect(() => setYearText(String(year)), [year]);

  const today = new Date();
  const lastYear = today.getFullYear();
  const isFirst = year === FIRST_YEAR && month === 1;
  const isLast = year === lastYear && month === today.getMonth() + 1;

  const daysInMonth = new Date(year, month, 0).getDate();
  const firstWeekday = new Date(year, month - 1, 1).getDay(); // 0 = Sun

  const step = (delta: number) => {
    const index = year * 12 + (month - 1) + delta;
    onMonthChange(Math.floor(index / 12), (index % 12) + 1);
  };

  const commitYear = () => {
    const parsed = parseInt(yearText, 10);
    const next = clamp(Number.isNaN(parsed) ? year : parsed, FIRST_YEAR, lastYear);
    setYearText(String(next));
    if (next !== year) onMonthChange(next, month);
  };

  const arrow = 'flex h-11 w-11 shrink-0 items-center justify-center hover:bg-well disabled:opacity-30';

  return (
    <div>
      <div className="mb-3 flex items-center gap-1">
        <button type="button" onClick={() => step(-1)} disabled={isFirst} aria-label="Previous month" className={arrow}>
          <ChevronLeft className="h-5 w-5" />
        </button>
        <select aria-label="Month" value={month} onChange={(e) => onMonthChange(year, Number(e.target.value))} className="field min-w-0 flex-1">
          {MONTHS.map((name, i) => <option key={name} value={i + 1}>{name}</option>)}
        </select>
        <input
          aria-label="Year"
          type="number"
          inputMode="numeric"
          min={FIRST_YEAR}
          max={lastYear}
          value={yearText}
          onChange={(e) => setYearText(e.target.value)}
          onBlur={commitYear}
          onKeyDown={(e) => e.key === 'Enter' && commitYear()}
          className="field figures !w-20"
        />
        <button type="button" onClick={() => step(1)} disabled={isLast} aria-label="Next month" className={arrow}>
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <div className="figures grid grid-cols-7 text-center">
        {WEEKDAYS.map((day) => <div key={day} className="pb-1 text-xs text-muted">{day}</div>)}
        {Array.from({ length: firstWeekday }, (_, i) => <div key={`pad-${i}`} />)}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const day = i + 1;
          const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const isAvailable = !isLoading && availableDates.includes(date);
          return (
            <button
              key={day}
              type="button"
              disabled={!isAvailable}
              aria-label={`${MONTHS[month - 1]} ${day}, ${year}`}
              onClick={() => onDateSelect(date)}
              className={`h-10 text-sm ${isAvailable ? 'border border-accent font-bold text-accent hover:bg-accent hover:text-paper' : 'text-muted opacity-60'}`}
            >
              {day}
            </button>
          );
        })}
      </div>

      <p role="status" className="mt-3 text-sm text-muted">
        {isLoading
          ? 'Checking for clear images…'
          : availableDates.length > 0
            ? 'Outlined days have a mostly clear image.'
            : 'No clear images found this month. Try another.'}
      </p>
    </div>
  );
};
