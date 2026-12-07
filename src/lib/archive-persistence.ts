import { publicPostClient } from './published-posts';
import type { ArchiveDocument } from './archive-catalog';
import { isJournalSlug, journalKind } from './journal';

const publishedFields = 'slug,document,updated_at';

export async function publishedArchiveDocuments(): Promise<ArchiveDocument[]> {
  const { data, error } = await publicPostClient().from('archive_documents')
    .select(publishedFields).eq('revision', 'published').not('slug', 'like', 'journal-%');
  if (error) throw new Error('수업 기록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
  return (data ?? []).map(row => ({ ...row.document, slug: row.slug, updatedAt: row.updated_at }));
}

async function getPublishedDocument(slug: string): Promise<ArchiveDocument | null> {
  const { data, error } = await publicPostClient().from('archive_documents')
    .select(publishedFields).eq('revision', 'published').eq('slug', slug).maybeSingle();
  if (error) throw new Error('공개 글을 불러오지 못했습니다.');
  return data ? { ...data.document, slug: data.slug, updatedAt: data.updated_at } : null;
}

export async function publishedArchiveDocument(slug: string) {
  return isJournalSlug(slug) ? null : getPublishedDocument(slug);
}

export async function publishedJournalDocument(slug: string) {
  if (!isJournalSlug(slug)) return null;
  const entry = await getPublishedDocument(slug);
  return entry?.kind === journalKind ? entry : null;
}

type JournalSummary = Pick<ArchiveDocument, 'slug' | 'title' | 'summary' | 'lessonDate' | 'year' | 'semester' | 'journalTopic' | 'updatedAt'>;

export async function getPublishedJournalSummaries() {
  const db = publicPostClient();
  const entries: JournalSummary[] = [];
  const pageSize = 200;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await db.from('archive_documents')
      .select('slug,title:document->>title,summary:document->>summary,lessonDate:document->>lessonDate,year:document->>year,semester:document->>semester,journalTopic:document->>journalTopic,updatedAt:updated_at')
      .eq('revision', 'published').eq('document->>kind', journalKind)
      .like('slug', 'journal-%').order('slug').range(offset, offset + pageSize - 1);
    if (error) throw new Error('교직 일지를 불러오지 못했습니다.');
    entries.push(...((data ?? []) as JournalSummary[]));
    if (!data || data.length < pageSize) break;
  }
  const sortDate = (entry: JournalSummary) => entry.lessonDate
    || (entry.year ? `${entry.year}-${entry.semester === '1' ? '03' : '09'}-01` : '');
  return entries.sort((a, b) => sortDate(b).localeCompare(sortDate(a))
    || (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
}
