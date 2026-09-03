import type { Metadata } from "next";
import { LockKeyhole, Orbit, UserPlus } from "lucide-react";
import { getAdmin, hasAdminAccount } from "@/app/lib/admin-auth";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Admin Login",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await getAdmin()) redirect("/admin");
  const { error } = await searchParams;
  let hasAdmin = true;
  try {
    hasAdmin = await hasAdminAccount();
  } catch {
    /* Login will display the DB connection error when submitted. */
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
          <p>PRIVATE ORBIT / ADMIN</p>
          <h1>관리자 로그인</h1>
          <span>Mercury Lab의 콘텐츠와 설정을 관리합니다.</span>
        </div>
        <form action="/api/admin/login" method="post" className="login-form">
          {error === "invalid" && (
            <p className="login-error">
              이메일 또는 비밀번호가 올바르지 않습니다.
            </p>
          )}
          {error === "setup-closed" && (
            <p className="login-error">관리자 계정이 이미 생성되어 있습니다.</p>
          )}
          <label>
            <span>관리자 이메일</span>
            <input
              name="email"
              type="email"
              autoComplete="username"
              placeholder="name@example.com"
              required
            />
          </label>
          <label>
            <span>비밀번호</span>
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••••••"
              minLength={12}
              required
            />
          </label>
          <button type="submit">
            <LockKeyhole size={15} /> 로그인
          </button>
          {!hasAdmin && (
            <a className="setup-link" href="/admin/setup">
              <UserPlus size={15} /> 최초 관리자 계정 생성
            </a>
          )}
        </form>
        <p className="login-foot">SECURED WITH DATABASE AUTH · 12H SESSION</p>
      </section>
      <aside className="login-visual">
        <img src="/og.png" alt="Mercury Lab의 수성" />
      </aside>
    </main>
  );
}
