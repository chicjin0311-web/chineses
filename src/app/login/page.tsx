import { redirect } from 'next/navigation';
import { getEditorSession } from '@/lib/supabase-server';
import { TeacherLogin } from '@/components/teacher-login';
import '@/components/archive-records.css';
import {studioPath} from '@/lib/studio-path';
export const metadata = { title: '선생님 로그인', robots: { index: false, follow: false } };
export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string;next?:string }> }) {
  const [{ isEditor }, params] = await Promise.all([getEditorSession(), searchParams]);
  if (isEditor) redirect(studioPath(params.next));
  return <div className="page login-page"><header className="page-intro"><p className="eyebrow">차곡차곡 기록 작업실</p><h1>수업과 기록을 올리는 공간.</h1><p>로그인하면 교직 일지와 수업 자료를 작성하고, 임시저장하거나 공개할 수 있어요.</p></header><TeacherLogin expired={params.error === 'expired'} nextPath={studioPath(params.next)} /></div>;
}
