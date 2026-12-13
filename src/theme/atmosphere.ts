import type { ArtworkColors } from '@/types';

import { palette } from './colors';

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (channels: number[]) =>
  '#' + channels.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

export function mix(a: string, b: string, t: number): string {
  const x = rgb(a);
  const y = rgb(b);
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
}

export function withAlpha(hex: string, alpha: number): string {
  return (
    hex.slice(0, 7) +
    Math.round(alpha * 255)
      .toString(16)
      .padStart(2, '0')
  );
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Pulled toward the background until `text` on it keeps at least 7:1.
function keepDark(hex: string): string {
  let color = hex;
  for (let i = 0; i < 8 && luminance(color) > 0.06; i++) {
    color = mix(color, palette.background, 0.25);
  }
  return color;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function toHsl(hex: string): [number, number, number] {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h =
    max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

function fromHsl(h: number, s: number, l: number): string {
  const channel = (n: number) => {
    const k = (n + h * 12) % 12;
    return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return toHex([channel(0), channel(8), channel(4)]);
}

// Lightened (keeping its hue and saturation) until it reads at least 4.5:1 on `against`.
function keepLight(hex: string, against: string): string {
  const [h, s, start] = toHsl(hex);
  let color = hex;
  for (let l = start, i = 0; i < 12 && contrast(color, against) < 4.5; i++) {
    l = Math.min(0.92, l + 0.05);
    color = fromHsl(h, s, l);
  }
  return color;
}

export type PlayerTones = {
  base: string;
  mini: string;
  line: string;
  secondaryText: string;
  blobs: readonly [string, string, string] | null;
};

const NEUTRAL_TONES: PlayerTones = {
  base: palette.surface,
  mini: palette.surfaceHigh,
  line: palette.accent,
  secondaryText: palette.textSecondary,
  blobs: null,
};

/** The player, mini bar and backdrop tones for a cover's palette (neutral without one). */
export function playerTones(artwork: ArtworkColors | null, atmosphere: boolean): PlayerTones {
  if (!artwork || !atmosphere) return NEUTRAL_TONES;
  const mini = keepDark(mix(artwork.primary, palette.background, 0.72));
  return {
    base: keepDark(mix(artwork.detail, palette.background, 0.6)),
    mini,
    line: keepLight(artwork.primary, mini),
    secondaryText: mix(artwork.primary, palette.text, 0.75),
    blobs: [
      withAlpha(artwork.primary, 0.42),
      withAlpha(artwork.secondary, 0.5),
      withAlpha(palette.accent, 0.2),
    ],
  };
}

/** The two blobs behind a page header: Home follows the playing song, Album/Artist their art. */
export function glowTones(artwork: ArtworkColors | null): readonly [string, string] | null {
  return artwork ? [withAlpha(artwork.primary, 0.28), withAlpha(palette.accent, 0.14)] : null;
}
