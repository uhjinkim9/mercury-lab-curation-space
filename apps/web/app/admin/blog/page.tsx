import type { Metadata } from "next";
import {
  ArrowLeft,
  BarChart3,
  FileText,
  HardDrive,
  Plus,
  Search,
  ShieldCheck,
} from "lucide-react";
import { requireAdmin } from "@/app/lib/admin-auth";
import { getAllPosts, type BlogPostRecord } from "@/app/lib/blog";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Blog Admin",
  robots: { index: false, follow: false },
};

export default async function AdminBlogPage() {
  const admin = await requireAdmin();
  let posts: BlogPostRecord[] = [];
  let databaseError = false;
  try {
    posts = await getAllPosts();
  } catch {
    databaseError = true;
  }
  return (
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <a className="admin-brand" href="/">
          <span>◉</span>MERCURY LAB
        </a>
        <nav className="admin-nav">
          <a href="/admin">
            <Search size={17} />
            SEO SETTINGS
          </a>
          <a className="active" href="/admin/blog">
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
        <a className="back-site" href="/blog">
          <ArrowLeft size={15} />
          블로그로 돌아가기
        </a>
      </aside>
      <section className="admin-content">
        <header className="admin-header">
          <div>
            <p>ADMIN CONSOLE / BLOG</p>
            <h1>블로그 글 관리</h1>
          </div>
          <div className="private-badge">
            <ShieldCheck size={16} />
            {admin.email}
            <form action="/api/admin/logout" method="post">
              <button>로그아웃</button>
            </form>
          </div>
        </header>
        <div className="admin-toolbar">
          <p>초안과 발행된 글을 관리합니다.</p>
          <a href="/admin/blog/new">
            <Plus size={15} />새 글 작성
          </a>
        </div>
        {databaseError ? (
          <div className="admin-empty">데이터베이스 연결을 확인해주세요.</div>
        ) : posts.length === 0 ? (
          <div className="admin-empty">아직 작성된 글이 없습니다.</div>
        ) : (
          <div className="admin-post-list">
            {posts.map((post) => (
              <div className="admin-post-row" key={post.id}>
                <div>
                  <span className={`post-status ${post.status}`}>
                    {post.status.toUpperCase()}
                  </span>
                  <h2>{post.title}</h2>
                  <p>/blog/{post.slug}</p>
                </div>
                <time>
                  {new Intl.DateTimeFormat("ko-KR").format(
                    new Date(post.updatedAt),
                  )}
                </time>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
