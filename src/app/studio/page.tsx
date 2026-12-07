import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { getEditorSession } from '@/lib/supabase-server';
import { editableArchiveDocuments } from '@/lib/archive-editing';
import { ArchiveStudio, type StudioRecord } from '@/components/archive-studio';
import { newJournalDocument, newJournalPath } from '@/lib/journal';
import { studioPath } from '@/lib/studio-path';
import '@/components/archive-records.css';

export const metadata = { title: '수업 기록 작업실', robots: { index: false, follow: false } };

export default async function Studio({ searchParams }: { searchParams: Promise<{ slug?: string; new?: string }> }) {
  const [params, session] = await Promise.all([searchParams, getEditorSession()]);
  const query = new URLSearchParams();
  if (typeof params.slug === 'string') query.set('slug', params.slug);
  if (params.new === 'journal') query.set('new', 'journal');
  const next = studioPath(`/studio?${query}`);
  if (!session.user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (!session.isEditor) return <div className="page"><h1>선생님 전용 작업실</h1><p>등록된 작성 권한이 필요합니다.</p></div>;

  const entries = new Map<string, StudioRecord>(editableArchiveDocuments()
    .map(document => [document.slug, { document, updatedAt: null, published: true }]));
  const pageSize = 200;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await session.db.from('archive_documents').select('slug,revision,document,updated_at')
      .order('slug').order('revision', { ascending: false }).range(offset, offset + pageSize - 1);
    if (error) throw new Error('저장한 글을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
    for (const row of data ?? []) {
      const isPublished = row.revision === 'published';
      entries.set(row.slug, {
        document: row.document, updatedAt: isPublished ? null : row.updated_at,
        published: isPublished || !!entries.get(row.slug)?.published,
      });
    }
    if (!data || data.length < pageSize) break;
  }

  let initialSlug = params.slug;
  if (next === newJournalPath) {
    const document = newJournalDocument(randomUUID());
    initialSlug = document.slug;
    entries.set(document.slug, { document, updatedAt: null, published: false });
  }
  return <ArchiveStudio key={initialSlug} records={[...entries.values()]} initialSlug={initialSlug} />;
}
