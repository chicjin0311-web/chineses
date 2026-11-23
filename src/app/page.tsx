import type { Metadata } from 'next';
import Link from 'next/link';
import { ExchangeGuideShortcut } from '@/components/exchange-guide-shortcut';
import { ArrowRight, ArrowUpRight, AudioLines, BookOpen, BookMarked, FileText, FolderOpen, Globe2, Layers, LibraryBig, NotebookPen, Shuffle, Timer, Mic } from 'lucide-react';
import { FolderCard } from '@/components/folder-card';
import { getResources } from '@/lib/catalog';
import { classroomTools } from '@/lib/tools';
import { homeFolders, site } from '@/lib/site';
import './lessons/classics/style.css';

export const metadata: Metadata = {
  title: { absolute: '차곡차곡 중국어 교실 | 중국어 수업 자료와 학교 국제교류' },
  description: '중국어 회화·문화 수업 자료와 학생 활동, 중국·대만 학교와 함께한 온라인 교류와 상호 방문 기록을 만나 보세요.',
  alternates: { canonical: 'https://chineses.vercel.app/' },
};

export const revalidate = 60;
const toolIcons = [Mic, Layers, AudioLines, Timer, Shuffle];
const folderIcons = { lessons: BookOpen, activities: FolderOpen, exchange: Globe2, reading: BookMarked, diary: NotebookPen, research: LibraryBig };

export default async function Home() {
  const resources = await getResources();
  return (
    <div className="page home-page">
      <header className="workspace-heading">
        <div>
          <p className="workspace-caption">{site.name}</p>
          <h1>수업도, 기록도. 차곡차곡.</h1>
          <p>중국어 회화와 문화 수업 자료, 중국·대만 학교와 함께한 국제교류 기록을 나눕니다.</p>
        </div>
        <Link href="/write" className="button primary">새 초안 쓰기 <ArrowUpRight size={17} aria-hidden="true" /></Link>
      </header>

      <ExchangeGuideShortcut />
      <section className="workspace-folders" aria-labelledby="folders-heading">
        <div className="section-heading"><h2 id="folders-heading">배움과 기록의 폴더</h2><span className="section-hint">차곡차곡 쌓아 가는 배움의 공간</span></div>
        <div className="home-folder-grid">
          {homeFolders.map(folder => { const Icon = folderIcons[folder.icon]; return <FolderCard key={folder.href} {...folder} icon={<Icon size={25} strokeWidth={1.6} />} />; })}
        </div>
      </section>

      <Link href="/lessons/classics" className="classic-home-link"><div><strong>고전 한 문장 · 논어와 채근담</strong><p>귀여운 친구들의 이야기로 배우는 배움과 배려</p></div><ArrowRight size={20} aria-hidden="true" /></Link>
      <Link href="/lessons/overview" className="classic-home-link"><div><strong>언어·문화 1~20차시 전체 구성표</strong><p>두 트랙의 주제와 핵심 활동을 한눈에 보고 수업자료로 이동해요.</p></div><ArrowRight size={20} aria-hidden="true" /></Link>
      <div className="home-content-grid">
        <section aria-labelledby="materials-heading">
          <div className="section-heading"><h2 id="materials-heading">수업 자료 둘러보기</h2><Link href="/lessons">언어 · 문화 <ArrowRight size={15} aria-hidden="true" /></Link></div>
          <div className="document-list">
            {resources.slice(0, 4).map(resource => (
              <Link href={`/resources/${resource.slug}`} className="document-row" key={resource.slug}>
                <span className="document-icon" aria-hidden="true"><FileText size={21} strokeWidth={1.5} /></span>
                <div className="document-copy"><h3>{resource.title}</h3><p>{resource.category} · {resource.level}</p></div>
                <span className="document-duration">{resource.minutes}분</span><ArrowUpRight size={17} aria-hidden="true" />
              </Link>
            ))}
            {!resources.length && <p className="list-empty">새로운 학습 자료를 준비하고 있어요.</p>}
          </div>
        </section>
        <section aria-labelledby="tools-heading">
          <div className="section-heading"><h2 id="tools-heading">바로 쓰는 수업 도구</h2><Link href="/tools">전체 보기 <ArrowRight size={15} aria-hidden="true" /></Link></div>
          <div className="shortcut-list">
            {classroomTools.map((tool, index) => {
              const Icon = toolIcons[index];
              return <Link href={`/tools/${tool.slug}`} className="shortcut-row" key={tool.slug}><span className="shortcut-icon" aria-hidden="true"><Icon size={20} strokeWidth={1.6} /></span><span>{tool.title}</span><ArrowUpRight size={16} aria-hidden="true" /></Link>;
            })}
          </div>
        </section>
      </div>

      <Link href="/research" className="research-strip"><LibraryBig size={25} strokeWidth={1.5} aria-hidden="true" /><div><h2>지난 수업에서, 다음 수업으로.</h2><p>기존 자료 정리 <span aria-hidden="true">→</span> 수업 성찰 <span aria-hidden="true">→</span> 새 수업안</p></div><ArrowUpRight size={20} aria-hidden="true" /></Link>
    </div>
  );
}
