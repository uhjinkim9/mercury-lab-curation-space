import { ArrowUpRight, Orbit } from 'lucide-react';

export default function PublicHeader() {
  return <header className="site-header"><a className="brand" href="/" aria-label="Mercury Lab 홈"><span className="brand-mark"><Orbit size={19} strokeWidth={1.7}/></span><span>MERCURY LAB</span></a><nav aria-label="주요 메뉴"><a href="/">ABOUT</a><a href="/experiments">EXPERIMENTS</a><a href="/blog">BLOG</a></nav><a className="contact-link" href="mailto:hello@mercurylab.dev">CONTACT <ArrowUpRight size={14}/></a></header>;
}

