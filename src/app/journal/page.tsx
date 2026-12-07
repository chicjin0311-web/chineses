import Link from 'next/link';
import { getPublishedJournalSummaries } from '@/lib/archive-persistence';
import { journalDateLabel, journalKind, journalPath, newJournalPath } from '@/lib/journal';
import './journal.css';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: journalKind,
  description: '학교생활과 교내 업무, 학생들과 함께한 수업을 기록합니다.',
};

export default async function JournalPage() {
  const entries = await getPublishedJournalSummaries();
  return (
    <div className="page journal-page">
      <header className="page-intro journal-intro">
        <div>
          <h1>{journalKind}</h1>
          <p>{metadata.description}</p>
        </div>
        <Link className="button soft" href={newJournalPath}>교직 일지 쓰기</Link>
      </header>
      {entries.length ? (
        <ul className="journal-list">
          {entries.map(entry => (
            <li key={entry.slug}>
              <article>
                <p className="eyebrow">{[entry.journalTopic, journalDateLabel(entry)].filter(Boolean).join(' · ')}</p>
                <h2><Link href={`${journalPath}/${entry.slug}`}>{entry.title}</Link></h2>
                {entry.summary && <p>{entry.summary}</p>}
              </article>
            </li>
          ))}
        </ul>
      ) : <p className="list-empty">아직 공개된 교직 일지가 없습니다.</p>}
    </div>
  );
}
