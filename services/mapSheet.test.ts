import { describe, expect, it } from 'vitest';
import { formatCoordinates, formatDegrees, getAxisLabels } from './graticule';
import { accentForTheme, contrastRatio, findPlaceHue, PAPER } from './placeAccent';

describe('graticule', () => {
  it('labels hemispheres', () => {
    expect(formatCoordinates(-13.1631, -72.545)).toBe('13.16°S, 72.55°W');
    expect(formatDegrees(36.05, 'lat', 1)).toMatch(/°N$/);
    expect(formatDegrees(0, 'lng', 1)).toBe('0.0°');
  });

  it('places labels at their true position', () => {
    const labels = getAxisLabels(35.8, 36.3, 'lat');
    const label = labels.find((l) => l.text === '36.0°N');
    expect(label?.pos).toBeCloseTo(40);
  });

  it.each([[0, 0.45], [-112.42, -111.86], [-0.2, 0.25], [20, 24.3]])('keeps labels clear of the corners for %f..%f', (min, max) => {
    const labels = getAxisLabels(min, max, 'lng');
    expect(labels.length).toBeGreaterThan(1);
    expect(labels.length).toBeLessThanOrEqual(6);
    for (const { pos } of labels) {
      expect(pos).toBeGreaterThanOrEqual(7);
      expect(pos).toBeLessThanOrEqual(93);
    }
  });
});

describe('place accent', () => {
  it('finds the dominant hue and ignores grey and transparent pixels', () => {
    const rust = [180, 90, 50, 255];
    const grey = [120, 120, 120, 255];
    const clear = [0, 0, 255, 0];
    const hue = findPlaceHue([...rust, ...rust, ...grey, ...clear]);
    expect(hue?.hue).toBeGreaterThan(10);
    expect(hue?.hue).toBeLessThan(30);
  });

  it('returns null for a grey image', () => {
    expect(findPlaceHue([90, 90, 90, 255, 200, 200, 200, 255])).toBeNull();
  });

  it('is readable on both papers for every hue', () => {
    for (let hue = 0; hue < 360; hue += 5) {
      for (const theme of ['light', 'dark'] as const) {
        const accent = accentForTheme({ hue, saturation: 0.6 }, theme);
        expect(contrastRatio(accent, PAPER[theme])).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
