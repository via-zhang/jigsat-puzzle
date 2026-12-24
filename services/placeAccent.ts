/** Picks the interface accent from the satellite image, keeping it readable. */
import type { RGB } from './spectralIndices';

export type Theme = 'light' | 'dark';

/** Must match --paper in index.css. */
export const PAPER: Record<Theme, RGB> = { light: [238, 242, 239], dark: [20, 32, 29] };

export interface PlaceHue {
  hue: number; // 0-360
  saturation: number; // 0-1
}

const MIN_CONTRAST = 4.5; // WCAG AA for normal text
const HUE_BINS = 24;

const luminance = (rgb: RGB): number => {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrastRatio = (a: RGB, b: RGB): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const rgbToHue = (r: number, g: number, b: number): number => {
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  if (delta === 0) return 0;
  const sector = max === r ? ((g - b) / delta + 6) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  return sector * 60;
};

const hslToRgb = (h: number, s: number, l: number): RGB => {
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [channel(0), channel(8), channel(4)];
};

/**
 * Finds the most characteristic hue in RGBA pixels. Colourful pixels count for more
 * than greyish ones. Returns null when the image is essentially grey.
 */
export const findPlaceHue = (pixels: ArrayLike<number>): PlaceHue | null => {
  const bins = Array.from({ length: HUE_BINS }, () => ({ weight: 0, x: 0, y: 0 }));
  let counted = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] === 0) continue;
    counted++;
    const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
    const chroma = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
    if (chroma < 0.04) continue;
    const hue = rgbToHue(r, g, b);
    const rad = (hue * Math.PI) / 180;
    const bin = bins[Math.floor((hue / 360) * HUE_BINS) % HUE_BINS];
    bin.weight += chroma;
    bin.x += Math.cos(rad) * chroma;
    bin.y += Math.sin(rad) * chroma;
  }
  const best = bins.reduce((a, b) => (b.weight > a.weight ? b : a));
  if (counted === 0 || best.weight / counted < 0.005) return null;
  const hue = ((Math.atan2(best.y, best.x) * 180) / Math.PI + 360) % 360;
  return { hue, saturation: 0.6 };
};

/** Darkens (or lightens) the hue until text in it is readable on the paper colour. */
export const accentForTheme = ({ hue, saturation }: PlaceHue, theme: Theme): RGB => {
  const direction = theme === 'light' ? -0.01 : 0.01;
  let lightness = 0.5;
  let rgb = hslToRgb(hue, saturation, lightness);
  while (contrastRatio(rgb, PAPER[theme]) < MIN_CONTRAST && lightness > 0 && lightness < 1) {
    lightness += direction;
    rgb = hslToRgb(hue, saturation, lightness);
  }
  return rgb;
};

export const samplePlaceHue = (source: HTMLCanvasElement): PlaceHue | null => {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(source, 0, 0, size, size);
  return findPlaceHue(ctx.getImageData(0, 0, size, size).data);
};
