/** Latitude/longitude labels for the edges of the map sheet. */

export interface AxisLabel {
  /** Position in % along the axis, from its minimum. */
  pos: number;
  text: string;
}

const STEPS = [0.1, 0.2, 0.5, 1, 2, 5];
const MAX_LABELS = 5;
/** Labels this close to a corner (%) would collide with the other axis. */
const CORNER_CLEARANCE = 7;

export const formatDegrees = (value: number, axis: 'lat' | 'lng', decimals: number): string => {
  const text = Math.abs(value).toFixed(decimals);
  if (Number(text) === 0) return `${text}°`;
  const hemisphere = axis === 'lat' ? (value > 0 ? 'N' : 'S') : value > 0 ? 'E' : 'W';
  return `${text}°${hemisphere}`;
};

export const formatCoordinates = (lat: number, lng: number): string =>
  `${formatDegrees(lat, 'lat', 2)}, ${formatDegrees(lng, 'lng', 2)}`;

/** Round-numbered coordinates between `min` (0%) and `max` (100%). */
export const getAxisLabels = (min: number, max: number, axis: 'lat' | 'lng'): AxisLabel[] => {
  const span = max - min;
  const step = STEPS.find((s) => span / s <= MAX_LABELS) ?? STEPS[STEPS.length - 1];
  const labels: AxisLabel[] = [];
  for (let i = Math.ceil(min / step); i * step <= max; i++) {
    const pos = ((i * step - min) / span) * 100;
    if (pos < CORNER_CLEARANCE || pos > 100 - CORNER_CLEARANCE) continue;
    labels.push({ pos, text: formatDegrees(i * step, axis, step < 1 ? 1 : 0) });
  }
  return labels;
};
