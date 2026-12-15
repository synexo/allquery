/**
 * Version 19: the sky follows the hour, not just the four phases. Keyframes over the minute of
 * the day give the sky's top and bottom colours and the light on the land, blended between
 * them; the sun and the moon cross the sky on an arc. Plain arithmetic only (no trig), so every
 * browser draws the same picture.
 */

export type RGB = [number, number, number];

/** [minute of the day, sky top, sky bottom, light on the land] */
const KEYS: [number, string, string, RGB][] = [
  [0, '#060a1c', '#18214a', [0.36, 0.42, 0.62]],
  [270, '#0a1030', '#222c58', [0.4, 0.45, 0.64]],
  [330, '#2e3a78', '#d88a6a', [0.7, 0.62, 0.74]],
  [390, '#4a64a8', '#f4b27a', [0.9, 0.8, 0.82]],
  [480, '#4f94d0', '#e8e0c0', [0.98, 0.95, 0.92]],
  [600, '#4a9ad8', '#c4e4f0', [1, 1, 1]],
  [780, '#3f8ed6', '#b4dcf2', [1, 1, 1]],
  [930, '#4c96d2', '#c8e2ea', [1, 0.99, 0.96]],
  [1050, '#5a78b8', '#f0c08a', [0.96, 0.86, 0.8]],
  [1140, '#34336a', '#e8775a', [0.84, 0.68, 0.72]],
  [1230, '#141838', '#40305e', [0.5, 0.5, 0.68]],
  [1320, '#060a1c', '#18214a', [0.36, 0.42, 0.62]],
  [1440, '#060a1c', '#18214a', [0.36, 0.42, 0.62]],
];

const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** Sun from 5:30 to 19:00, moon from 19:30 to 5:00 (minutes of the day). */
const SUNRISE = 330, SUNSET = 1140, MOONRISE = 1170, MOONSET = 300;

export interface Daylight {
  top: RGB; bottom: RGB; light: RGB;
  /** Where the sun or moon is across the sky (0 east, 1 west) and how high (0 horizon, 1 overhead). */
  sun: { across: number; high: number } | null;
  moon: { across: number; high: number } | null;
  /** How many stars show (0 to 60). */
  stars: number;
}

/** Version 24: nights you can see by. The land is lit at least by the moon, and the night sky is a deep blue, not black. */
export const NIGHT_V = 24;
const MOONLIGHT: RGB = [0.68, 0.72, 0.9];
const NIGHT_SKY: RGB = [28, 40, 86], NIGHT_HAZE: RGB = [52, 64, 112];

export function daylight(minute: number, v = 0): Daylight {
  const m = ((Math.floor(minute) % 1440) + 1440) % 1440;
  let i = 0;
  while (KEYS[i + 1]![0] <= m) i++;
  const a = KEYS[i]!, b = KEYS[i + 1]!, k = (m - a[0]) / (b[0] - a[0]);
  const light = mix(a[3], b[3], k);
  const arc = (t: number) => ({ across: t, high: 4 * t * (1 - t) });
  const sun = m >= SUNRISE && m <= SUNSET ? arc((m - SUNRISE) / (SUNSET - SUNRISE)) : null;
  const moonSpan = 1440 - MOONRISE + MOONSET;
  const moon = m >= MOONRISE || m <= MOONSET ? arc((((m - MOONRISE) % 1440) + 1440) % 1440 / moonSpan) : null;
  const stars = Math.max(0, Math.min(60, Math.round(((0.62 - light[0]) / 0.26) * 60)));
  const top = mix(hex(a[1]), hex(b[1]), k), bottom = mix(hex(a[2]), hex(b[2]), k);
  if (v >= NIGHT_V) {
    // how far into the night it is (0 by day, 1 at the darkest), from the light itself
    const n = Math.max(0, Math.min(1, (0.98 - light[0]) / 0.62));
    const lift = (c: RGB, to: RGB): RGB => [Math.max(c[0], to[0] * n), Math.max(c[1], to[1] * n), Math.max(c[2], to[2] * n)];
    return { top: lift(top, NIGHT_SKY), bottom: lift(bottom, NIGHT_HAZE), light: [Math.max(light[0], MOONLIGHT[0]), Math.max(light[1], MOONLIGHT[1]), Math.max(light[2], MOONLIGHT[2])], sun, moon, stars };
  }
  return { top, bottom, light, sun, moon, stars };
}
