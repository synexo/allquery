/**
 * Player settings for the web client: how the world is shown and heard.
 * Nothing here changes the world; it only changes this page. Saved in
 * localStorage so they last between visits.
 */

export interface Settings {
  /** Text size. */
  size: 'normal' | 'large' | 'larger';
  /** Colours: the default, high contrast, a palette safe for red-green colour blindness, or light. */
  palette: 'moss' | 'contrast' | 'blue-orange' | 'light';
  /** Pictures as pictures, or as words (for screen readers and text-only play). */
  pictures: 'show' | 'words';
  /** Short sounds for a new place, speech and world events. */
  sounds: boolean;
  /** Motion: follow the system setting, or always reduce it. */
  motion: 'system' | 'reduced';
  /** Tips from the guide: shown, quiet (smaller and dimmer) or hidden. */
  hints: 'show' | 'quiet' | 'hide';
}

export const DEFAULTS: Settings = { size: 'normal', palette: 'moss', pictures: 'show', sounds: false, motion: 'system', hints: 'show' };

const KEY = 'allquery:settings';

export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<Settings>;
    return { ...DEFAULTS, ...raw };
  } catch { return { ...DEFAULTS }; }
}

export function saveSettings(s: Settings): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage may be unavailable */ }
}

/** Apply settings to the page through classes on <html>, so the stylesheet does the work. */
export function applySettings(s: Settings): void {
  const c = document.documentElement.classList;
  for (const k of Array.from({ length: c.length }, (_, i) => c.item(i)!)) if (/^(size|palette|pictures|motion|hints)-/.test(k)) c.remove(k);
  c.add('size-' + s.size, 'palette-' + s.palette, 'pictures-' + s.pictures, 'motion-' + s.motion, 'hints-' + s.hints);
  document.documentElement.style.colorScheme = s.palette === 'light' ? 'light' : 'dark';
}

/** The choices shown in the settings dialog, in order. */
export const CHOICES: { key: keyof Settings; label: string; options: [string, string][] }[] = [
  { key: 'size', label: 'Text size', options: [['normal', 'Normal'], ['large', 'Large'], ['larger', 'Larger']] },
  { key: 'palette', label: 'Colours', options: [['moss', 'Moss'], ['contrast', 'High contrast'], ['blue-orange', 'Blue and orange'], ['light', 'Light']] },
  { key: 'pictures', label: 'Pictures', options: [['show', 'Show pictures'], ['words', 'Describe in words']] },
  { key: 'sounds', label: 'Sound cues', options: [['false', 'Off'], ['true', 'On']] },
  { key: 'motion', label: 'Motion', options: [['system', 'Follow my device'], ['reduced', 'Reduce']] },
  { key: 'hints', label: 'Tips', options: [['show', 'Show'], ['quiet', 'Quiet'], ['hide', 'Hide']] },
];

let audio: AudioContext | null = null;

/** A short tone: a rising pair for a new place, a soft blip for speech, a low note for a world event. */
export function cue(kind: 'place' | 'speech' | 'event', s: Settings): void {
  if (!s.sounds) return;
  try {
    audio ??= new AudioContext();
    const notes = kind === 'place' ? [440, 660] : kind === 'speech' ? [880] : [196, 147];
    notes.forEach((f, i) => {
      const o = audio!.createOscillator(), g = audio!.createGain(), t = audio!.currentTime + i * 0.09;
      o.frequency.value = f;
      o.type = kind === 'event' ? 'triangle' : 'sine';
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.08, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g).connect(audio!.destination);
      o.start(t);
      o.stop(t + 0.18);
    });
  } catch { /* no audio on this device */ }
}
