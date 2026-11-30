'use client';

import NextLink from 'next/link';
import { useRouter } from 'next/navigation';
import type { ComponentProps } from 'react';

export const LEAVE_MS = 140; // 나갈 때는 들어올 때(200ms)의 2/3 (docs/design-system.md §9)

// next/link 그대로 + 다른 페이지로 갈 때 지금 페이지가 먼저 사라진 뒤 이동한다.
// ponytail: router.replace·브라우저 뒤로 가기는 나가는 애니메이션 없이 바로 바뀐다.
export default function Link(props: ComponentProps<typeof NextLink>) {
  const router = useRouter();
  return (
    <NextLink
      {...props}
      onNavigate={(e) => {
        const url = new URL(String(props.href), location.href);
        const page = document.querySelector('.page');
        if (!page || url.pathname === location.pathname || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        e.preventDefault();
        page.classList.add('leaving');
        setTimeout(() => (props.replace ? router.replace : router.push)(url.pathname + url.search + url.hash, { scroll: props.scroll }), LEAVE_MS);
      }}
    />
  );
}
