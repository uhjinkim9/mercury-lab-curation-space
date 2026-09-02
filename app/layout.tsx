import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geist = Geist({ variable: '--font-geist', subsets: ['latin'] });
const mono = Geist_Mono({ variable: '--font-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  metadataBase: new URL('https://mercurylab.dev'),
  title: { default: 'Mercury Lab | 아이디어와 기술을 실험하는 개인 큐레이션 공간', template: '%s | Mercury Lab' },
  description: '푸다이어리, 정교한 가계부 등 일상의 호기심을 직접 작동하는 기술로 실험하고 가치 있는 결과물을 모아 소개하는 머큐리랩입니다.',
  keywords: ['머큐리랩', 'Mercury Lab', '개인 프로젝트', '푸다이어리', '가계부', 'Next.js', '개발 포트폴리오'],
  authors: [{ name: 'Mercury Lab' }], creator: 'Mercury Lab', alternates: { canonical: '/' },
  openGraph: { type: 'website', locale: 'ko_KR', url: '/', siteName: 'Mercury Lab', title: 'Mercury Lab — Curiosity, curated.', description: '상상은 가볍게, 실험은 집요하게. 아이디어와 기술을 실험하고 모아두는 개인 큐레이션 공간.', images: [{ url: '/og.png', width: 1536, height: 864, alt: 'Mercury Lab — Curiosity, curated.' }] },
  twitter: { card: 'summary_large_image', title: 'Mercury Lab — Curiosity, curated.', description: '아이디어와 기술을 실험하고 모아두는 개인 큐레이션 공간.', images: ['/og.png'] },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko"><body className={`${geist.variable} ${mono.variable}`}>{children}</body></html>;
}
