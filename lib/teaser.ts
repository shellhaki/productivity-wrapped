import type { Slide } from './story';

/** Synthetic story-teaser content for the homepage. Every figure is
 *  illustrative, never a claim — the frame labels it as a demo. */
export function teaserSlides(): Slide[] {
  const accent = '#0a0a0a';
  return [
    { accent, kind: 'intro', name: 'demo', sources: ['GitHub', 'DEV', 'npm'], archetype: 'Night Owl' },
    {
      accent, kind: 'total', total: 1482, activeDays: 128,
      bySource: [{ label: 'GitHub', count: 1400 }, { label: 'DEV', count: 82 }],
      partial: false, restricted: 0,
    },
    {
      accent, kind: 'bestMonth', month: 2, count: 214, share: 0.31,
    },
    {
      accent, kind: 'languages',
      languages: [
        { name: 'TypeScript', share: 0.52, isNew: false },
        // isNew badge omitted on purpose: the badge row wraps in the 400px teaser frame.
        { name: 'Python', share: 0.31, isNew: false },
        { name: 'Go', share: 0.17, isNew: false },
      ],
      proven: true,
    },
  ];
}
