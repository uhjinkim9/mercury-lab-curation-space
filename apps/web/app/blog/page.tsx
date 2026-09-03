import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { getPublishedPosts, type BlogPostRecord } from "@/app/lib/blog";
import PublicHeader from "@/app/public-header";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Blog | Mercury Lab",
  description:
    "Mercury Lab의 실험 과정, 기술 기록과 발견을 모아둔 블로그입니다.",
  alternates: { canonical: "/blog" },
  openGraph: {
    title: "Mercury Lab Blog",
    description: "실험 과정과 기술적 발견의 기록.",
    url: "/blog",
  },
};

export default async function BlogPage() {
  let posts: BlogPostRecord[] = [];
  let databaseError = false;
  try {
    posts = await getPublishedPosts();
  } catch {
    databaseError = true;
  }

  return (
    <main className="blog-page">
      <PublicHeader/>
      <section className="blog-hero">
        <p className="section-label">MERCURY NOTES / ARCHIVE</p>
        <h1>
          Notes from
          <br />
          <em>the orbit.</em>
        </h1>
        <p>
          아이디어를 코드로 옮기며 마주친 문제와 해결 과정,
          <br />
          그리고 오래 남겨두고 싶은 기술적 발견을 기록합니다.
        </p>
      </section>
      <section className="blog-index">
        <div className="blog-index-head">
          <span>ALL NOTES</span>
          <span>{posts.length.toString().padStart(2, "0")} ARTICLES</span>
        </div>
        {databaseError ? (
          <div className="blog-empty">
            <strong>데이터베이스 연결을 확인해주세요.</strong>
            <p>PostgreSQL이 실행 중인지 확인한 뒤 다시 시도해주세요.</p>
          </div>
        ) : posts.length === 0 ? (
          <div className="blog-empty">
            <strong>첫 번째 기록을 준비하고 있습니다.</strong>
            <p>관리자 화면에서 글을 발행하면 이곳에 표시됩니다.</p>
          </div>
        ) : (
          <div className="blog-list">
            {posts.map((post, index) => (
              <a className="blog-row" href={`/blog/${post.slug}`} key={post.id}>
                <span className="blog-number">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <time>
                    {post.publishedAt
                      ? new Intl.DateTimeFormat("ko-KR", {
                          dateStyle: "long",
                        }).format(new Date(post.publishedAt))
                      : ""}
                  </time>
                  <h2>{post.title}</h2>
                  <p>{post.excerpt}</p>
                </div>
                <ArrowUpRight size={22} />
              </a>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}



