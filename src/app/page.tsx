import Link from 'next/link';

const card = 'block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';

export default function Home() {
  return (
    <>
      <header className="py-6">
        <h1 className="text-3xl font-bold text-indigo-900">스도쿠 길잡이</h1>
        <p className="mt-2 text-slate-600">정답 대신, 푸는 방법을 알려드려요.</p>
      </header>
      <Link href="/learn" className={`${card} active:bg-slate-50`}>
        <h2 className="text-xl font-bold">배우기</h2>
        <p className="mt-1 text-sm text-slate-600">기법 6가지를 하나씩 익혀요.</p>
      </Link>
      <Link href="/stages" className={`${card} active:bg-slate-50`}>
        <h2 className="text-xl font-bold">스테이지</h2>
        <p className="mt-1 text-sm text-slate-600">LV.1부터 LV.100까지 차례로 깨요.</p>
      </Link>
      <div className={`${card} opacity-50`} aria-disabled>
        <h2 className="text-xl font-bold">친구 대결</h2>
        <p className="mt-1 text-sm text-slate-600">준비 중이에요.</p>
      </div>
    </>
  );
}
