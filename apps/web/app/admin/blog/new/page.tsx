import type { Metadata } from "next";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { requireAdmin } from "@/app/lib/admin-auth";
import PostEditor from "./post-editor";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "New Blog Post",
  robots: { index: false, follow: false },
};

export default async function NewBlogPostPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const admin = await requireAdmin();
  const { error } = await searchParams;
  return (
    <main className="admin-editor-page">
      <header className="admin-editor-header">
        <a href="/admin/blog">
          <ArrowLeft size={16} />글 목록
        </a>
        <span>
          <ShieldCheck size={15} />
          {admin.email}
        </span>
      </header>
      <section className="editor-wrap">
        <div className="form-intro">
          <p className="section-label">ADMIN / NEW NOTE</p>
          <h1>새 기록 작성</h1>
          <p>
            본문에서 이미지를 붙여넣거나 이미지 삽입 버튼을 사용할 수 있습니다.
          </p>
        </div>
        {error && (
          <p className="login-error editor-error">
            글을 저장하지 못했습니다. 입력값과 중복 슬러그를 확인해주세요.
          </p>
        )}
        <PostEditor />
      </section>
    </main>
  );
}
