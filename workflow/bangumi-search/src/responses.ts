import type { JSONActions } from 'alfred-ui-types/schema';
import type { Subject } from './api/schemas.ts';
import { detailPanel } from './components/detail-panel.ts';

const SUBJECT_URL_BASE = 'https://bangumi.tv/subject/';
const BROWSER_OPEN_FAILED = 'Unable to search Bangumi. Check your network and try again.';

function displayTitle(subject: Subject): string {
  return subject.name_cn || subject.name;
}

function displaySubtitle(subject: Subject): string {
  const parts = [
    subject.name !== displayTitle(subject) ? subject.name : '',
    subject.date ?? '',
    typeof subject.rating?.score === 'number' ? `★ ${subject.rating.score}` : '',
  ];
  return parts.filter(Boolean).join(' · ');
}

function toRow(subject: Subject) {
  return {
    uid: String(subject.id),
    'resultTitle.text': displayTitle(subject),
    'resultSubtitle.text': displaySubtitle(subject),
  };
}

function controlsReady() {
  return {
    searchButton: { text: 'Search', enabled: true },
    searchField: { enabled: true, focus: true },
  };
}

function noticeState(icon: string, text: string) {
  return {
    ...controlsReady(),
    noticeView: { hidden: false },
    noticeIcon: { text: icon },
    noticeText: { text },
    resultsList: { hidden: true, data: { src: [] }, select: '' },
  };
}

export function emptyKeyword(): JSONActions {
  return { sound: { src: 'Basso' }, update: { ids: controlsReady() } };
}

export function searchSucceeded(subjects: Subject[]): JSONActions {
  return {
    update: {
      ids: {
        ...controlsReady(),
        noticeView: { hidden: true },
        // select: '' clears the previous selection so opening a page still
        // requires an explicit click.
        resultsList: { hidden: false, data: { src: subjects.map(toRow) }, select: '' },
      },
    },
  };
}

export function noResults(keyword: string): JSONActions {
  return { update: { ids: noticeState('🔍', `No results for “${keyword}”`) } };
}

export function searchFailed(message: string = BROWSER_OPEN_FAILED): JSONActions {
  return { update: { ids: noticeState('⚠️', message) } };
}

export function openDetail(uid: string): JSONActions {
  return { replace: { ids: { detailSlot: detailPanel(`${SUBJECT_URL_BASE}${uid}`) } } };
}
