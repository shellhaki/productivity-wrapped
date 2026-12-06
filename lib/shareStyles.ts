/** Share-card system: 6 styles × 6 palettes for the summary share picker. Text is always ink on its field. */

export type ShareStyleId = 'poster' | 'giant' | 'grid' | 'minimal' | 'languages' | 'rhythm';
export type SharePaletteId = 'bubblegum' | 'lime' | 'cyan' | 'butter' | 'tangerine' | 'midnight';

export const SHARE_STYLES: Array<{ id: ShareStyleId; label: string; blurb: string }> = [
  { id: 'poster', label: 'Poster', blurb: 'Stat rows, languages and peak moments' },
  { id: 'giant', label: 'Giant', blurb: 'One huge number and the score' },
  { id: 'grid', label: 'Grid', blurb: 'The year as contribution blocks' },
  { id: 'minimal', label: 'Minimal', blurb: 'Name, archetype and score only' },
  { id: 'languages', label: 'Languages', blurb: 'Top languages as bars' },
  { id: 'rhythm', label: 'Rhythm', blurb: 'Best month, best day and streak' },
];

export type SharePalette = { id: SharePaletteId; label: string; bg: string; ink: string; accent: string };

export const SHARE_PALETTES: SharePalette[] = [
  { id: 'bubblegum', label: 'Bubblegum', bg: '#f53fd6', ink: '#17040e', accent: '#ffd7ef' },
  { id: 'lime', label: 'Lime', bg: '#d9f74f', ink: '#101500', accent: '#2c5c00' },
  { id: 'cyan', label: 'Cyan', bg: '#a4f6f8', ink: '#062a2e', accent: '#0b6e75' },
  { id: 'butter', label: 'Butter', bg: '#ffd249', ink: '#241a02', accent: '#8a5200' },
  { id: 'tangerine', label: 'Tangerine', bg: '#f9a21f', ink: '#221000', accent: '#7c2d12' },
  { id: 'midnight', label: 'Midnight', bg: '#0a0a0a', ink: '#ffffff', accent: '#39d353' },
];

export function shareStyle(id: string | null): (typeof SHARE_STYLES)[number] {
  return SHARE_STYLES.find((s) => s.id === id) ?? SHARE_STYLES[0];
}

export function sharePalette(id: string | null): SharePalette {
  return SHARE_PALETTES.find((p) => p.id === id) ?? SHARE_PALETTES[0];
}

/** OG image URL for a share card. `format` is wide (1200×630 preview/save) or story (1080×1920). */
export function shareCardSrc(wrapId: string, styleId: ShareStyleId, paletteId: SharePaletteId, format: 'wide' | 'story' = 'wide'): string {
  return `/api/og/${encodeURIComponent(wrapId)}?style=${styleId}&palette=${paletteId}&format=${format}`;
}

/** Step through style indexes with wrap-around. `dir` is +1 (next) or -1 (previous). */
export function stepStyleIndex(current: number, dir: 1 | -1): number {
  return (current + dir + SHARE_STYLES.length) % SHARE_STYLES.length;
}
