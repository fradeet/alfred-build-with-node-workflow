import type { ScriptFilter } from 'alfred-types';
import type { ReviewWork } from '../api/schemas.ts';
import { emptyFeedback } from './feedback.ts';

export function favouriteFeedback(works: ReviewWork[], covers: Map<number, string>, frontendUrl: string): ScriptFilter {
  if (!works.length) return emptyFeedback();
  return {
    skipknowledge: true,
    cache: { seconds: 60 },
    items: works.map((work) => {
      const cover = covers.get(work.id);
      return {
        uid: `work-${work.id}`,
        title: work.title,
        subtitle: work.tags.map((tag) => tag.name).filter(Boolean).join(', '),
        arg: String(work.id),
        mods: {
          alt: {
            arg: ['work', 'dlsite-id', String(work.id)],
            subtitle: 'Open Work in DLsite',
          },
        },
        ...(cover ? { icon: { path: cover } } : {}),
        quicklookurl: `${frontendUrl}/work/${work.id}`,
      };
    }),
  };
}
