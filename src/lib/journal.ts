import type { ArchiveDocument } from './archive-catalog';

export const journalKind = '교직 일지';
export const journalTopics = ['학교', '업무', '수업'] as const;
export type JournalTopic = typeof journalTopics[number];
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

export function journalDateLabel(document: Pick<ArchiveDocument, 'lessonDate' | 'year' | 'semester'>) {
  if (document.lessonDate) {
    const [year, month, day] = document.lessonDate.split('-').map(Number);
    return `${year}년 ${month}월 ${day}일`;
  }
  if (document.year) {
    return `${document.year}학년도${document.semester ? ` ${document.semester}학기` : ''}`;
  }
  return '';
}
