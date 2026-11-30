import type { Metadata, Viewport } from 'next';
import { Fraunces, Jua, Noto_Sans_KR } from 'next/font/google';
import { AccountProvider } from '@/components/account';
import { BattleWatch } from '@/components/battle-watch';
import { Splash } from '@/components/ui';
import './globals.css';

// 글꼴 역할: 숫자·로고 Fraunces / 한글 제목 Jua / 본문 Noto Sans KR (docs/design-system.md §3)
const fraunces = Fraunces({ subsets: ['latin'], axes: ['SOFT', 'WONK', 'opsz'], variable: '--font-fraunces', display: 'swap' });
const jua = Jua({ weight: '400', subsets: ['latin'], variable: '--font-jua', display: 'swap', preload: false });
const noto = Noto_Sans_KR({ weight: ['400', '500', '700'], subsets: ['latin'], variable: '--font-noto', display: 'swap', preload: false });

export const metadata: Metadata = {
  title: 'sudoku vs',
  description: '스도쿠를 푸는 방법을 알려주는 길잡이',
};
// meta 태그는 CSS 변수를 읽지 못해 값을 직접 쓴다. globals.css의 cream-50과 같아야 한다.
// viewportFit cover: 아이폰 홈 화면 앱에서 env(safe-area-inset-*)가 0이 아닌 실제 값이 되게 한다.
export const viewport: Viewport = { themeColor: '#fdfbe0', viewportFit: 'cover' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko" className={`${fraunces.variable} ${jua.variable} ${noto.variable}`}>
      <body className="font-sans antialiased">
        <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"><AccountProvider><BattleWatch>{children}</BattleWatch></AccountProvider></div>
        <Splash />
      </body>
    </html>
  );
}
