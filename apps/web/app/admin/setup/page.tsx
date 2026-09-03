import type { Metadata } from "next";
import { Orbit, UserPlus } from "lucide-react";
import { getAdmin, hasAdminAccount } from "@/app/lib/admin-auth";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Create Admin",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function AdminSetupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await getAdmin()) redirect("/admin");
  const { error } = await searchParams;
  let unavailable = false;
  let databaseError = false;
  try {
    unavailable = await hasAdminAccount();
  } catch {
    databaseError = true;
  }

  return (
    <main className="login-page">
      <section className="login-panel">
        <a className="login-brand" href="/">
          <span>
            <Orbit size={20} />
          </span>
          MERCURY LAB
        </a>
        <div className="login-copy">
          <p>PRIVATE ORBIT / BOOTSTRAP</p>
          <h1>관리자 계정 생성</h1>
          <span>최초 관리자 계정은 한 번만 생성할 수 있습니다.</span>
        </div>
        {databaseError ? (
          <div className="setup-notice">
            <strong>데이터베이스에 연결할 수 없습니다.</strong>
            <span>PostgreSQL과 DATABASE_URL 설정을 확인해주세요.</span>
            <a href="/admin/setup">다시 확인</a>
          </div>
        ) : unavailable ? (
          <div className="setup-notice">
            <strong>초기 설정이 완료되었습니다.</strong>
            <span>관리자 계정이 이미 존재해 생성 기능이 잠겼습니다.</span>
            <a href="/admin/login">로그인으로 이동</a>
          </div>
        ) : (
          <form action="/api/admin/setup" method="post" className="login-form">
            {error === "invalid" && (
              <p className="login-error">
                이메일 형식과 비밀번호를 확인해주세요. 비밀번호는 12자
                이상이어야 합니다.
              </p>
            )}
            {error === "server" && (
              <p className="login-error">
                계정을 생성하지 못했습니다. 환경 설정과 서버 로그를
                확인해주세요.
              </p>
            )}
            <label>
              <span>관리자 이메일</span>
              <input
                name="email"
                type="email"
                autoComplete="username"
                defaultValue="uhjinkim9@gmail.com"
                required
              />
            </label>
            <label>
              <span>비밀번호</span>
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder="12자 이상"
                minLength={12}
                required
              />
            </label>
            <label>
              <span>비밀번호 확인</span>
              <input
                name="passwordConfirm"
                type="password"
                autoComplete="new-password"
                placeholder="비밀번호 재입력"
                minLength={12}
                required
              />
            </label>
            <button type="submit">
              <UserPlus size={15} /> 관리자 계정 생성
            </button>
            <a className="setup-link" href="/admin/login">
              로그인으로 돌아가기
            </a>
          </form>
        )}
        <p className="login-foot">ONE-TIME ADMIN BOOTSTRAP · PBKDF2-SHA256</p>
      </section>
      <aside className="login-visual">
        <img src="/og.png" alt="Mercury Lab의 수성" />
      </aside>
    </main>
  );
}
