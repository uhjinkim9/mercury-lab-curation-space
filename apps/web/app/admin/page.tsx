import type { Metadata } from "next";
import {
  ArrowLeft,
  HardDrive,
  Search,
  ShieldCheck,
  BarChart3,
  FileText,
} from "lucide-react";
import { requireAdmin } from "@/app/lib/admin-auth";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};
const settings = {
  siteTitle: "Mercury Lab | 아이디어와 기술을 실험하는 개인 큐레이션 공간",
  description:
    "푸다이어리, 정교한 가계부 등 일상의 호기심을 직접 작동하는 기술로 실험하고 가치 있는 결과물을 모아 소개하는 머큐리랩입니다.",
  keywords: "머큐리랩, Mercury Lab, 개인 프로젝트, 푸다이어리, 가계부, Next.js",
  canonicalUrl: "https://curation.mercury-lab.uk/",
  ogTitle: "Mercury Lab — Curiosity, curated.",
  ogDescription:
    "상상은 가볍게, 실험은 집요하게. 아이디어와 기술을 실험하고 모아두는 개인 큐레이션 공간.",
};
export default async function AdminPage() {
  const admin = await requireAdmin();
  return (
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <a className="admin-brand" href="/">
          <span>◉</span>MERCURY LAB
        </a>
        <nav className="admin-nav">
          <a className="active" href="/admin">
            <Search size={17} />
            SEO SETTINGS
          </a>
          <a href="/admin/blog">
            <FileText size={17} />
            BLOG POSTS
          </a>
          <span>
            <BarChart3 size={17} />
            TRAFFIC <small>SOON</small>
          </span>
          <span>
            <HardDrive size={17} />
            R2 MEDIA <small>READY</small>
          </span>
        </nav>
        <a className="back-site" href="/">
          <ArrowLeft size={15} />
          사이트로 돌아가기
        </a>
      </aside>
      <section className="admin-content">
        <header className="admin-header">
          <div>
            <p>ADMIN CONSOLE / SEO</p>
            <h1>검색 노출 설정</h1>
          </div>
          <div className="private-badge">
            <ShieldCheck size={16} />
            {admin.email}
            <form action="/api/admin/logout" method="post">
              <button>로그아웃</button>
            </form>
          </div>
        </header>
        <div className="infra-strip">
          <span>
            <i />
            CUSTOM AUTH ACTIVE
          </span>
          <span>
            <i />
            R2 MEDIA READY
          </span>
          <span>
            <i />
            POSTGRESQL / TYPEORM READY
          </span>
        </div>
        <div className="seo-form">
          <div className="form-intro">
            <h2>기본 메타데이터</h2>
            <p>
              초기에는 TypeORM synchronize로 스키마를 맞추고, 운영 전환 시
              마이그레이션 기반으로 관리합니다.
            </p>
          </div>
          <label>
            <span>사이트 제목</span>
            <input value={settings.siteTitle} readOnly />
          </label>
          <label>
            <span>사이트 설명</span>
            <textarea rows={4} value={settings.description} readOnly />
          </label>
          <label>
            <span>키워드</span>
            <input value={settings.keywords} readOnly />
          </label>
          <label>
            <span>Canonical URL</span>
            <input value={settings.canonicalUrl} readOnly />
          </label>
          <div className="form-divider">
            <h2>공유 미리보기</h2>
          </div>
          <label>
            <span>OG 제목</span>
            <input value={settings.ogTitle} readOnly />
          </label>
          <label>
            <span>OG 설명</span>
            <textarea rows={3} value={settings.ogDescription} readOnly />
          </label>
        </div>
      </section>
    </main>
  );
}
