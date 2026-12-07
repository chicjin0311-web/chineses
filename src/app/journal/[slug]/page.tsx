import { cache } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArchiveAttachments } from '@/components/archive-attachments';
import { ArchiveBody } from '@/components/archive-document';
import { publishedJournalDocument } from '@/lib/archive-persistence';
import { journalDateLabel, journalKind, journalPath } from '@/lib/journal';

export const dynamic = 'force-dynamic';

const getEntry = cache(publishedJournalDocument);
type EntryProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: EntryProps) {
  const { slug } = await params;
  const entry = await getEntry(slug);
  return { title: entry?.title ?? journalKind, description: entry?.summary || undefined };
}

export default async function JournalEntry({ params }: EntryProps) {
  const { slug } = await params;
  const entry = await getEntry(slug);
  if (!entry) notFound();
  const date = journalDateLabel(entry);
  const subtitle = [date, entry.journalTopic, entry.subject].filter(Boolean).join(' · ');
  return (
    <article className="page archive-detail">
      <Link className="back-link" href={journalPath}>← {journalKind}</Link>
      <header className="page-intro">
        {subtitle && <p className="eyebrow">{subtitle}</p>}
        <h1>{entry.title}</h1>
      </header>
      <ArchiveBody body={entry.body} />
      {entry.standards && (
        <section aria-labelledby="journal-standards">
          <h2 id="journal-standards">성취기준과의 연결</h2>
          <ArchiveBody body={entry.standards} />
        </section>
      )}
      <ArchiveAttachments ids={entry.assetIds ?? []} />
      <Link className="back-link" href={`/studio?slug=${entry.slug}`}>이 글 수정</Link>
    </article>
  );
}
