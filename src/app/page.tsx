import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import GradeSelector from '@/components/GradeSelector';
import Link from 'next/link';

export default async function HomePage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect('/auth/signin');

  return (
    <main className="flex-grow w-full max-w-lg mx-auto pb-10">
      <header className="stadium-hero px-5 pt-8 pb-7">
        <div className="relative z-10 flex items-end justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-white/90">向原シャークス</p>
            <h1 className="font-bebas mt-1 text-5xl leading-none text-white">SHARKS SCORE</h1>
          </div>
          <Link href="/manual" className="flex min-h-12 items-center rounded-xl border border-white/40 bg-black/30 px-3 text-sm font-bold text-white">使い方</Link>
        </div>
      </header>
      <div className="app-surface px-4 pt-5">
        <GradeSelector />
      </div>
    </main>
  );
}
