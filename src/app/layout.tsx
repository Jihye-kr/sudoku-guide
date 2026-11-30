import type { Metadata } from 'next';
import { Noto_Sans_KR } from 'next/font/google';
import './globals.css';

const noto = Noto_Sans_KR({ weight: ['400', '500', '700'], subsets: ['latin'], display: 'swap' });

export const metadata: Metadata = {
  title: '스도쿠 길잡이',
  description: '스도쿠를 푸는 방법을 알려주는 길잡이',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body className={`${noto.className} antialiased`}>
        <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-4 px-4 py-4">{children}</main>
      </body>
    </html>
  );
}
