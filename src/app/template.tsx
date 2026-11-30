'use client';

import { usePathname } from 'next/navigation';

// 주소가 바뀔 때마다 새로 붙어 들어오는 애니메이션을 다시 튼다(/stages/1 → /stages/2 처럼 같은 세그먼트 안에서도).
export default function Template({ children }: { children: React.ReactNode }) {
  return <div key={usePathname()} className="page flex flex-1 flex-col">{children}</div>;
}
