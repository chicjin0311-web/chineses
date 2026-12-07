'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { archiveKinds, type ArchiveDocument, type ArchiveKind } from '@/lib/archive-catalog';
import { journalDateLabel, journalKind, journalPath, journalTopics, newJournalDocument, type JournalTopic } from '@/lib/journal';
import { getBrowserSupabase } from '@/lib/supabase-browser';
import { ArchiveBody } from './archive-document';
import { ArchiveUploader } from './archive-uploader';
import { ArchiveAttachments } from './archive-attachments';

export type StudioRecord = { document: ArchiveDocument; updatedAt: string | null; published: boolean };

export function ArchiveStudio({ records, initialSlug }: { records: StudioRecord[]; initialSlug?: string }) {
  const [items, setItems] = useState(records);
  const [current, setCurrent] = useState(records.find(record => record.document.slug === initialSlug) ?? records[0]);
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const d = current.document;
  const isJournal = d.kind === journalKind;
  const needsStandards = isJournal && d.journalTopic === '수업';
  const canSave = !!(d.title.trim() && d.body.trim());
  const canPublish = canSave && (!needsStandards || !!d.standards?.trim());

  useEffect(() => {
    if (!dirty) return;
    const stop = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', stop);
    return () => window.removeEventListener('beforeunload', stop);
  }, [dirty]);

  function edit(fields: Partial<ArchiveDocument>) {
    setCurrent(record => ({ ...record, document: { ...record.document, ...fields } }));
    setDirty(true);
    setMessage('');
  }

  function select(next: StudioRecord) {
    setCurrent(next);
    setDirty(false);
    setPreview(false);
    setMessage('');
  }

  function change(slug: string) {
    if (dirty && !window.confirm('저장하지 않은 내용이 있습니다. 다른 글로 이동할까요?')) return;
    const next = items.find(record => record.document.slug === slug);
    if (next) select(next);
  }

  function create(journal: boolean) {
    if (dirty && !window.confirm('저장하지 않은 내용이 있습니다. 새 글을 시작할까요?')) return;
    const id = crypto.randomUUID();
    const slug = `lesson-${id}`;
    const document: ArchiveDocument = journal ? newJournalDocument(id) : {
      slug, title: '', summary: '', subject: '', target: '', year: '', semester: '', lessonDate: '',
      kind: '차시·주제 수업', tags: [], body: '', href: `/research/entries/${slug}`, attachment: '',
    };
    const next = { document, updatedAt: null, published: false };
    setItems(list => [next, ...list]);
    select(next);
  }

  async function save(publish: boolean) {
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/archive-editor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document: d, expectedUpdatedAt: current.updatedAt, publish }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? '저장하지 못했습니다.');
      const next: StudioRecord = { document: result.document, updatedAt: result.updatedAt, published: publish || current.published };
      setCurrent(next);
      setItems(list => list.map(record => record.document.slug === d.slug ? next : record));
      setDirty(false);
      if (isJournal) window.history.replaceState(null, '', `/studio?slug=${d.slug}`);
      setMessage(publish ? '공개 게시했습니다. 아래 링크에서 확인할 수 있습니다.' : '임시저장했습니다. 공개 글에는 게시한 내용이 표시됩니다.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '저장하지 못했습니다. 입력 내용을 복사해 보관해 주세요.');
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    if (dirty && !window.confirm('저장하지 않은 내용이 있습니다. 로그아웃할까요?')) return;
    await getBrowserSupabase().auth.signOut();
    window.location.assign('/login');
  }

  return (
    <div className="page archive-studio">
      <header className="page-intro">
        <p className="eyebrow">선생님 전용</p>
        <h1>수업 기록 작업실</h1>
        <p>교직 일지와 수업 자료를 작성하고 공개합니다.</p>
      </header>
      <div className="studio-actions">
        <Link className="button soft" href={journalPath}>{journalKind}</Link>
        <Link className="button soft" href="/research/archive">자료 목록</Link>
        <button className="button soft" onClick={logout} disabled={busy}>로그아웃</button>
      </div>
      <div className="studio-picker">
        <label>
          수정할 글
          <select value={d.slug} onChange={event => change(event.target.value)} disabled={busy}>
            {items.map(record => (
              <option key={record.document.slug} value={record.document.slug}>
                {record.document.kind === journalKind && '교직 일지 · '}
                {record.document.title || '새 글'}{record.updatedAt && ' · 저장본'}
              </option>
            ))}
          </select>
        </label>
        <button className="button primary" onClick={() => create(true)} disabled={busy}>새 교직 일지</button>
        <button className="button soft" onClick={() => create(false)} disabled={busy}>새 수업 자료</button>
      </div>
      <p className="archive-scope">
        {current.published ? '공개 글이 있습니다. 임시저장은 비공개로 보관하고, 공개 게시를 누르면 반영됩니다.' : '아직 공개되지 않은 글입니다.'}
        {current.updatedAt && ` 마지막 저장 ${new Date(current.updatedAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}`}
      </p>
      <div className="studio-actions">
        <button className="button soft" disabled={busy} aria-pressed={!preview} onClick={() => setPreview(false)}>내용 편집</button>
        <button className="button soft" disabled={busy} aria-pressed={preview} onClick={() => setPreview(true)}>미리보기</button>
      </div>
      {!preview ? (
        <div className="studio-form">
          <label>제목<input value={d.title} maxLength={160} onChange={event => edit({ title: event.target.value })} disabled={busy} /></label>
          <label>짧은 소개<textarea rows={3} maxLength={600} value={d.summary} onChange={event => edit({ summary: event.target.value })} disabled={busy} /></label>
          <div className="studio-fields">
            {isJournal ? (
              <label>
                분류
                <select value={d.journalTopic} onChange={event => edit({ journalTopic: event.target.value as JournalTopic })} disabled={busy}>
                  {journalTopics.map(topic => <option key={topic}>{topic}</option>)}
                </select>
              </label>
            ) : (
              <label>
                수업 유형
                <select value={d.kind} onChange={event => edit({ kind: event.target.value as ArchiveKind })} disabled={busy}>
                  {archiveKinds.map(kind => <option key={kind}>{kind}</option>)}
                </select>
              </label>
            )}
            {(!isJournal || needsStandards) && <label>교과<input value={d.subject} maxLength={120} onChange={event => edit({ subject: event.target.value })} disabled={busy} /></label>}
            {!isJournal && <label>대상<input value={d.target} maxLength={120} onChange={event => edit({ target: event.target.value })} disabled={busy} /></label>}
            <label>
              {isJournal ? '활동일 (선택)' : '수업일 (선택)'}
              <input type="date" value={d.lessonDate} onChange={event => {
                const lessonDate = event.target.value;
                edit(lessonDate ? { lessonDate, year: lessonDate.slice(0, 4), period: undefined } : { lessonDate });
              }} disabled={busy} />
            </label>
            <label>
              {isJournal ? '활동 연도' : '수업 연도'}
              <input inputMode="numeric" placeholder="미확인 시 빈칸" maxLength={4} value={d.year} onChange={event => {
                const year = event.target.value;
                edit(year ? { year } : { year, semester: '', lessonDate: '', period: undefined });
              }} disabled={busy} />
            </label>
            {isJournal && (
              <>
                <label>
                  기간 시작 (선택)
                  <input value={d.period?.start ?? ''} maxLength={10} placeholder="2026-08 또는 2026-08-10" disabled={busy} onChange={event => {
                    const start = event.target.value;
                    edit({ period: start ? { start, end: d.period?.end } : undefined, ...(start ? { lessonDate: '' } : {}), ...(/^20\d{2}-/.test(start) ? { year: start.slice(0, 4) } : {}) });
                  }} />
                </label>
                <label>
                  기간 끝 (선택)
                  <input value={d.period?.end ?? ''} maxLength={10} placeholder="시작과 같은 형식" disabled={busy || !d.period?.start}
                    onChange={event => edit({ period: { start: d.period?.start ?? '', end: event.target.value } })} />
                </label>
              </>
            )}
            <label>
              학기
              <select value={d.semester} onChange={event => edit({ semester: event.target.value })} disabled={busy || !d.year}>
                <option value="">선택 안 함</option><option value="1">1학기</option><option value="2">2학기</option>
              </select>
            </label>
          </div>
          {!isJournal && <label>분야 (쉼표로 구분)<input defaultValue={d.tags.join(', ')} key={d.slug} onBlur={event => edit({ tags: event.target.value.split(',').map(tag => tag.trim()).filter(Boolean) })} disabled={busy} /></label>}
          <label>
            본문
            <textarea className="studio-body-input" rows={isJournal ? 12 : 24} value={d.body} maxLength={80000}
              placeholder={isJournal ? '기록할 활동과 기억하고 싶은 장면을 적어 보세요.' : undefined}
              onChange={event => edit({ body: event.target.value })} disabled={busy} />
          </label>
          {needsStandards && (
            <label>
              성취기준과의 연결
              <textarea rows={5} value={d.standards ?? ''} maxLength={6000}
                placeholder="성취기준과 연결되는 학생 활동을 구체적으로 적어 보세요."
                aria-describedby="journal-standard-help" onChange={event => edit({ standards: event.target.value })} disabled={busy} />
              <small id="journal-standard-help">수업 글을 공개할 때 입력해 주세요.</small>
            </label>
          )}
          <p className="expression-origin">소제목은 ## 제목, 목록은 - 항목으로 입력합니다. 문단은 빈 줄로 구분합니다.</p>
        </div>
      ) : (
        <article className="archive-detail studio-preview">
          <p className="eyebrow">미리보기 · {isJournal ? [journalKind, d.journalTopic, journalDateLabel(d)].filter(Boolean).join(' · ') : d.kind}</p>
          <h2>{d.title || '제목 없음'}</h2>
          {d.summary && <p>{d.summary}</p>}
          {(d.subject || d.target) && (!isJournal || needsStandards) && <p>{[d.subject, d.target].filter(Boolean).join(' · ')}</p>}
          <ArchiveBody body={d.body} />
          {needsStandards && d.standards && <section><h3>성취기준과의 연결</h3><ArchiveBody body={d.standards} /></section>}
          {d.attachment && <p>기존 PDF 첨부가 유지됩니다.</p>}
        </article>
      )}
      <ArchiveAttachments ids={d.assetIds ?? []} disabled={busy}
        onRemove={preview ? undefined : id => edit({ assetIds: (d.assetIds ?? []).filter(assetId => assetId !== id) })} />
      {!preview && <ArchiveUploader key={d.slug} slug={d.slug} disabled={busy || (d.assetIds?.length ?? 0) >= 30}
        onBusyChange={setBusy} onAdded={id => edit({ assetIds: [...(d.assetIds ?? []), id] })} />}
      <div className="studio-save">
        <p>{isJournal
          ? '학생 사진은 얼굴을 가리고, 사진·작품·본문의 이름과 학번을 지운 뒤 공개해 주세요.'
          : '공개 전에 이름·학생 식별정보·사진·연락처와 자료의 출처·공유 권한을 확인해 주세요. 첨부를 뺀 경우에도 공개 게시를 눌러야 공개 글에 반영됩니다.'}</p>
        {preview && needsStandards && !d.standards?.trim() && <p>수업 글을 공개하려면 성취기준과의 연결을 입력해 주세요.</p>}
        <div className="studio-actions">
          <button className="button soft" disabled={busy || !canSave} onClick={() => save(false)}>{busy ? '처리 중…' : '임시저장'}</button>
          {preview
            ? <button className="button primary" disabled={busy || !canPublish} onClick={() => save(true)}>공개 게시</button>
            : <button className="button primary" disabled={busy} onClick={() => setPreview(true)}>미리보기로 확인</button>}
        </div>
        <p role="status" aria-live="polite">{message}{dirty && ' · 저장하지 않은 변경사항이 있습니다.'}</p>
        {current.published && <Link className="back-link" href={d.href} target="_blank" rel="noopener">공개 글 확인 ↗</Link>}
      </div>
    </div>
  );
}
