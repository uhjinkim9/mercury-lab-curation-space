import type { Metadata } from 'next';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { notFound } from 'next/navigation';
import PublicHeader from '@/app/public-header';
import { experiments, findExperiment } from '@/app/lib/experiments';

type Props = { params: Promise<{ slug: string }> };
export function generateStaticParams() { return experiments.map(({ slug }) => ({ slug })); }
export async function generateMetadata({ params }: Props): Promise<Metadata> { const experiment = findExperiment((await params).slug); if (!experiment) return {}; return { title: `${experiment.title} | Mercury Lab Experiments`, description: experiment.tagline, alternates: { canonical: `/experiments/${experiment.slug}` }, openGraph: { title: experiment.title, description: experiment.tagline, url: `/experiments/${experiment.slug}` } }; }

export default async function ExperimentPage({ params }: Props) {
  const experiment = findExperiment((await params).slug); if (!experiment) notFound();
  return <main className="experiment-detail-page"><PublicHeader/><article className="experiment-detail"><a className="detail-back" href="/experiments"><ArrowLeft size={15}/> ALL EXPERIMENTS</a><header><p className="section-label">EXPERIMENT / {experiment.number}</p><p className="detail-status"><span/> {experiment.status}</p><h1>{experiment.title}</h1><em>{experiment.english}</em><p className="detail-tagline">{experiment.tagline}</p><a className="service-cta" href={experiment.serviceUrl} target="_blank" rel="noreferrer">서비스 바로가기 <ArrowUpRight size={18}/></a></header><section className="detail-origin"><p className="section-label">WHY THIS EXPERIMENT</p><h2>질문에서 시작된<br/>작동하는 실험.</h2><p>{experiment.origin}</p></section><section className="feature-section"><div><p className="section-label">CORE FEATURES</p><h2>무엇을<br/>실험했나요?</h2></div><ol>{experiment.features.map((feature,index) => <li key={feature.title}><span>{String(index+1).padStart(2,'0')}</span><div><h3>{feature.title}</h3><p>{feature.description}</p></div></li>)}</ol></section><section className="detail-stack"><p className="section-label">BUILT WITH</p><div>{experiment.stack.map(item => <span key={item}>{item}</span>)}</div></section></article></main>;
}
