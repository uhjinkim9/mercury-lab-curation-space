import {
  ArrowDown,
  ArrowUpRight,
  FlaskConical,
  Orbit,
  Sparkles,
} from "lucide-react";

const experiments = [
  {
    number: "01",
    status: "LIVE · 기록하며 개선 중",
    title: "푸다이어리",
    english: "Poo Diary",
    description:
      "매일의 배변과 생활 습관을 기록하고, 나만의 장 건강 패턴을 발견하는 건강 다이어리.",
    tags: ["Health Data", "Pattern Analysis", "Next.js"],
    accent: "blue",
  },
  {
    number: "02",
    status: "BUILDING · 핵심 엔진 완성",
    title: "머큐리랩 가계부",
    english: "Household Budget",
    description:
      "카드 결제일의 현금 흐름부터 가족 공동 관리, 식재료 유통기한까지 다루는 정교한 가계부.",
    tags: ["Cash Flow", "Household", "NestJS"],
    accent: "gray",
  },
];

export default function Home() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Mercury Lab",
    alternateName: "머큐리랩",
    description:
      "아이디어와 기술을 직접 실험하고, 가치 있는 결과물을 정성껏 모아 선보이는 개인 큐레이션 공간",
    inLanguage: "ko-KR",
  };
  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Mercury Lab 홈">
          <span className="brand-mark">
            <Orbit size={19} strokeWidth={1.7} />
          </span>
          <span>MERCURY LAB</span>
        </a>
        <nav aria-label="주요 메뉴">
          <a href="#experiments">EXPERIMENTS</a>
          <a href="#playground">PLAYGROUND</a>
          <a href="#about">ABOUT</a>
        </nav>
        <a className="contact-link" href="mailto:hello@mercurylab.dev">
          CONTACT <ArrowUpRight size={14} />
        </a>
      </header>
      <section className="hero" id="top">
        <div className="hero-grid" aria-hidden="true" />
        <div className="hero-copy">
          <p className="eyebrow">
            <span /> PERSONAL CURATION SPACE · EST. 6
          </p>
          <h1>
            Curiosity,
            <br />
            <em>curated.</em>
          </h1>
          <p className="hero-korean">
            상상은 가볍게,
            <br />
            실험은 집요하게.
          </p>
          <p className="hero-description">
            떠오르는 아이디어와 직접 써보고 싶은 기술을 마음껏 실험하고, 그중
            가치 있는 결과물을 정성껏 모아 선보입니다.
          </p>
          <a className="scroll-link" href="#experiments">
            <span>
              <ArrowDown size={18} />
            </span>{" "}
            실험 둘러보기
          </a>
        </div>
        <div
          className="mercury-stage"
          aria-label="수성의 궤도를 추상화한 그래픽"
        >
          <div className="orbit-line orbit-one" />
          <div className="orbit-line orbit-two" />
          <img
            className="planet-image"
            src="/og.png"
            alt="회백색과 낮은 채도의 푸른빛으로 표현한 수성"
          />
          <p className="coordinate coordinate-top">
            58.646 DAYS
            <br />
            <span>ORBITAL PERIOD</span>
          </p>
          <p className="coordinate coordinate-bottom">
            MERCURY / 01
            <br />
            <span>THE CLOSEST PLANET</span>
          </p>
        </div>
      </section>
      <section className="manifesto" id="about">
        <p className="section-label">01 — THE LAB</p>
        <div>
          <h2>
            거창한 해답보다,
            <br />
            재미있는 질문에서 시작합니다.
          </h2>
          <p>
            “이런 게 있으면 재미있겠는데?”라는 작은 호기심을 실제로 작동하는
            코드로 옮깁니다. Mercury Lab은 자유롭게 만들고, 써보고, 다듬어가는
            개인 실험실이자 결과의 아카이브입니다.
          </p>
        </div>
      </section>
      <section className="experiments" id="experiments">
        <div className="section-heading">
          <div>
            <p className="section-label">02 — EXPERIMENTS</p>
            <h2>Experiments in orbit.</h2>
          </div>
          <p>
            지금 궤도를 돌고 있는
            <br />
            머큐리랩의 실험들
          </p>
        </div>
        <div className="experiment-list">
          {experiments.map((item) => (
            <article
              className={`experiment-card ${item.accent}`}
              key={item.number}
            >
              <div className="card-index">
                EXP.<strong>{item.number}</strong>
              </div>
              <div className="card-main">
                <p className="status">
                  <span /> {item.status}
                </p>
                <h3>{item.title}</h3>
                <p className="english">{item.english}</p>
                <p className="description">{item.description}</p>
                <ul>
                  {item.tags.map((tag) => (
                    <li key={tag}>{tag}</li>
                  ))}
                </ul>
              </div>
              <div className="card-icon" aria-hidden="true">
                {item.number === "01" ? "◌" : "⌁"}
              </div>
              <span className="card-arrow">
                <ArrowUpRight size={21} />
              </span>
            </article>
          ))}
        </div>
      </section>
      <section className="playground" id="playground">
        <div>
          <p className="section-label light">03 — TECH PLAYGROUND</p>
          <h2>
            기술은 도구이자,
            <br />
            <em>또 하나의 놀이터.</em>
          </h2>
        </div>
        <div className="tech-copy">
          <FlaskConical size={28} strokeWidth={1.4} />
          <p>
            미세한 제어감과 기술적 완성도를 즐기며, 모노레포 위에서
            프론트엔드부터 백엔드까지 자유롭게 구현합니다.
          </p>
          <div className="tech-list">
            <span>Next.js</span>
            <span>React</span>
            <span>NestJS</span>
            <span>PostgreSQL</span>
            <span>TypeORM</span>
            <span>TanStack Query</span>
          </div>
        </div>
      </section>
      <footer>
        <div className="footer-brand">
          <Sparkles size={18} /> MERCURY LAB
        </div>
        <p>
          다음 호기심이
          <br />
          새로운 궤도를 만듭니다.
        </p>
        <span>© 2025 MERCURY LAB. CURATED WITH CURIOSITY.</span>
      </footer>
    </main>
  );
}
