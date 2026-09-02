import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { getDb } from '@/db';
import { seoSettings } from '@/db/schema';
import './globals.css';

const geist = Geist({ variable: '--font-geist', subsets: ['latin'] });
const mono = Geist_Mono({ variable: '--font-mono', subsets: ['latin'] });
const origin = 'https://mercury-lab-curation.ucubegpt06.chatgpt.site';
const defaults = { siteTitle:'Mercury Lab | 아이디어와 기술을 실험하는 개인 큐레이션 공간', description:'푸다이어리, 정교한 가계부 등 일상의 호기심을 직접 작동하는 기술로 실험하고 가치 있는 결과물을 모아 소개하는 머큐리랩입니다.', keywords:'머큐리랩, Mercury Lab, 개인 프로젝트, 푸다이어리, 가계부, Next.js, 개발 포트폴리오', canonicalUrl:`${origin}/`, ogTitle:'Mercury Lab — Curiosity, curated.', ogDescription:'상상은 가볍게, 실험은 집요하게. 아이디어와 기술을 실험하고 모아두는 개인 큐레이션 공간.' };

export async function generateMetadata(): Promise<Metadata> {
  let seo = defaults;
  try { const [saved] = await getDb().select().from(seoSettings).limit(1); if (saved) seo = saved; } catch {}
  return { metadataBase:new URL(origin), title:seo.siteTitle, description:seo.description, keywords:seo.keywords.split(',').map(v=>v.trim()).filter(Boolean), authors:[{name:'Mercury Lab'}], creator:'Mercury Lab', alternates:{canonical:seo.canonicalUrl}, openGraph:{type:'website',locale:'ko_KR',url:seo.canonicalUrl,siteName:'Mercury Lab',title:seo.ogTitle,description:seo.ogDescription,images:[{url:'/og.png',width:1536,height:864,alt:seo.ogTitle}]}, twitter:{card:'summary_large_image',title:seo.ogTitle,description:seo.ogDescription,images:['/og.png']}, robots:{index:true,follow:true,googleBot:{index:true,follow:true,'max-image-preview':'large','max-snippet':-1}} };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="ko"><body className={`${geist.variable} ${mono.variable}`}>{children}</body></html>; }
