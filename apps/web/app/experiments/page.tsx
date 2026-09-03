import type { Metadata } from 'next';
import { ArrowUpRight } from 'lucide-react';
import PublicHeader from '@/app/public-header';
import { experiments } from '@/app/lib/experiments';

export const metadata: Metadata = { title: 'Experiments | Mercury Lab', description: 'Mercury Lab에서 직접 만들고 사용하며 다듬고 있는 프로젝트를 소개합니다.', alternates: { canonical: '/experiments' } };

export default function ExperimentsPage() {
  return <main className="experiments-page"><PublicHeader/><section className="experiment-hero"><p className="section-label">PROJECTS IN ORBIT / 01—{String(experiments.length).padStart(2, '0')}</p><h1>Experiments<br/><em>in orbit.</em></h1><p>작은 호기심에서 출발해 직접 만들고,<br/>사용하며 정밀도를 높여가는 프로젝트들입니다.</p></section><section className="experiment-catalog">{experiments.map(experiment => <a className="catalog-card" href={`/experiments/${experiment.slug}`} key={experiment.slug}><span className="catalog-index">EXP. {experiment.number}</span><div><p className="status"><span/> {experiment.status}</p><h2>{experiment.title}</h2><em>{experiment.english}</em><p>{experiment.tagline}</p><div className="tech-list light-tags">{experiment.stack.slice(0,4).map(item => <span key={item}>{item}</span>)}</div></div><ArrowUpRight size={25}/></a>)}</section></main>;
}
