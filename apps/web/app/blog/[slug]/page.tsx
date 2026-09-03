import type { Metadata } from "next";
import PublicHeader from "@/app/public-header";
import { notFound } from "next/navigation";
import { getPublishedPost } from "@/app/lib/blog";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublishedPost(slug).catch(() => undefined);
  if (!post)
    return {
      title: "글을 찾을 수 없습니다 | Mercury Lab",
      robots: { index: false },
    };
  return {
    title: `${post.title} | Mercury Lab`,
    description: post.excerpt,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      type: "article",
      title: post.title,
      description: post.excerpt,
      url: `/blog/${post.slug}`,
      publishedTime: post.publishedAt?.toISOString(),
    },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = await getPublishedPost(slug).catch(() => undefined);
  if (!post) notFound();
  const blocks = post.content.replace(/\r\n?/g, '\n').split(/\n{2,}/).filter(Boolean);
  const imagePattern = /^!\[([^\]]*)\]\((https:\/\/[^\s)]+)\)$/;
  return (
    <main className="article-page">
      <PublicHeader/>
      <article className="article">
        <header>
          <p className="section-label">MERCURY NOTE</p>
          <h1>{post.title}</h1>
          <p className="article-excerpt">{post.excerpt}</p>
          <time>
            {post.publishedAt
              ? new Intl.DateTimeFormat("ko-KR", { dateStyle: "long" }).format(
                  new Date(post.publishedAt),
                )
              : ""}
          </time>
        </header>
        <div className="article-body">
          {blocks.map((block, index) => {
            const image = block.trim().match(imagePattern);
            return image ? (
              <figure key={index}>
                <img src={image[2]} alt={image[1]} />
                {image[1] && <figcaption>{image[1]}</figcaption>}
              </figure>
            ) : (
              <p key={index}>{block}</p>
            );
          })}
        </div>
      </article>
    </main>
  );
}





