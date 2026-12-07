import type { ArchiveDocument } from './archive-catalog';

export const journalKind = '교직 일지';
export const journalTopics = ['학교', '업무', '수업'] as const;
export type JournalTopic = typeof journalTopics[number];
export type JournalPeriod = { start: string; end?: string };
type JournalTiming = Pick<ArchiveDocument, 'lessonDate' | 'year' | 'semester' | 'period'>;
export const journalPath = '/journal';
export const newJournalPath = '/studio?new=journal';
export const firstJournalSlug = 'journal-taiwan-bookshelf';

export function isJournalSlug(slug: string) {
  return slug === firstJournalSlug || /^journal-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(slug);
}

export function isJournalTopic(topic: unknown): topic is JournalTopic {
  return journalTopics.some(value => value === topic);
}

export function newJournalDocument(id: string): ArchiveDocument {
  const date = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format();
  const slug = `journal-${id}`;
  return {
    slug, title: '', summary: '', body: '', subject: '', target: '',
    year: date.slice(0, 4), semester: '', lessonDate: date,
    kind: journalKind, journalTopic: '학교', standards: '', tags: [],
    href: `${journalPath}/${slug}`, attachment: '',
  };
}

function formatDate(value: string, base?: string) {
  const [year, month, day] = value.split('-').map(Number);
  const [baseYear, baseMonth] = base?.split('-').map(Number) ?? [];
  const showYear = year !== baseYear;
  const showMonth = showYear || month !== baseMonth || !day;
  return [showYear && `${year}년`, showMonth && `${month}월`, day && `${day}일`].filter(Boolean).join(' ');
}

export function isJournalPeriodDate(value: string) {
  if (!/^20\d{2}-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?$/.test(value)) return false;
  if (value.length === 7) return true;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function journalSortDate(document: JournalTiming) {
  const date = document.lessonDate || document.period?.start;
  if (date) return date.padEnd(10, '-01');
  if (document.year) return `${document.year}-${document.semester === '2' ? '09' : document.semester === '1' ? '03' : '01'}-01`;
  return '';
}

export function journalDateLabel(document: JournalTiming) {
  if (document.lessonDate) return formatDate(document.lessonDate);
  if (document.period?.start) {
    const { start, end } = document.period;
    return end && end !== start ? `${formatDate(start)}~${formatDate(end, start)}` : formatDate(start);
  }
  if (document.year) {
    return `${document.year}학년도${document.semester ? ` ${document.semester}학기` : ''}`;
  }
  return '';
}
