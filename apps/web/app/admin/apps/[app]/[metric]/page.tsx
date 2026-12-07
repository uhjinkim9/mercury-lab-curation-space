import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { z } from "zod";
import styles from "./monitoring.module.css";
import { requireAdmin } from "@/app/lib/admin-auth";

export const metadata: Metadata = {
  title: "Mercury Lab 운영 통계",
  robots: { index: false, follow: false },
};

const apps = [
  { id: "poo-diary", name: "푸다이어리" },
  { id: "household-budget", name: "공유 가계부" },
];
const metrics = [
  { id: "access", name: "사용자 접속 기록" },
  { id: "activity", name: "사용자 활성도" },
];

const count = z.number().int().nonnegative();
const usageSchema = z.object({
  totals: z.object({ registeredUsers: count, activeUsers: count }),
  daily: z.array(z.object({ date: z.string(), newUsers: count, activeUsers: count })),
});
type Usage = z.infer<typeof usageSchema>;

async function loadUsage(): Promise<{ status: string; metrics?: Usage }> {
  try {
    const base = process.env.INTERNAL_API_URL ?? "http://localhost:3001/api";
    const response = await fetch(`${base}/admin/monitoring/poo-diary/activity`, {
      headers: { cookie: (await cookies()).toString() },
      cache: "no-store",
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) return { status: "unavailable" };
    const result = await response.json();
    if (result?.status === "unconfigured") return { status: "unconfigured" };
    const parsed = usageSchema.safeParse(result?.metrics);
    return parsed.success
      ? { status: "ready", metrics: parsed.data }
      : { status: "unavailable" };
  } catch {
    return { status: "unavailable" };
  }
}

export default async function AppMetricsPage({
  params,
}: {
  params: Promise<{ app: string; metric: string }>;
}) {
  const { app, metric } = await params;
  const selectedApp = apps.find((entry) => entry.id === app);
  const selectedMetric = metrics.find((entry) => entry.id === metric);
  if (!selectedApp || !selectedMetric) notFound();
  const admin = await requireAdmin();
  const usage = app === "poo-diary" && metric === "activity" ? await loadUsage() : null;
  const data = usage?.status === "ready" ? usage.metrics : undefined;

  return (
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="admin-brand" href="/admin">MERCURY LAB 운영 통계</Link>
        <nav className={`admin-nav ${styles.navigation}`} aria-label="앱별 운영 통계">
          {apps.map((entry) => (
            <section key={entry.id}>
              <p>{entry.name}</p>
              {metrics.map((item) => {
                const active = entry.id === app && item.id === metric;
                return (
                  <Link
                    key={item.id}
                    href={`/admin/apps/${entry.id}/${item.id}`}
                    className={active ? "active" : undefined}
                    aria-current={active ? "page" : undefined}
                  >
                    {item.name}
                  </Link>
                );
              })}
            </section>
          ))}
        </nav>
      </aside>
      <section className="admin-content">
        <header className="admin-header">
          <div><p>{selectedApp.name}</p><h1>{selectedMetric.name}</h1></div>
          <div className="private-badge">
            {admin.email}
            <form action="/api/admin/logout" method="post"><button>로그아웃</button></form>
          </div>
        </header>
        {data ? (
          <section className={styles.metrics}>
            <p>최근 30일 · 한국 시간(KST)</p>
            <p>활성 사용자는 해당 날짜에 배변·식단·운동·주기 기록을 생성하거나 수정한 통합 계정입니다.</p>
            <dl>
              <dt>전체 통합 계정</dt><dd>{data.totals.registeredUsers.toLocaleString("ko-KR")}</dd>
              <dt>기간 내 활성 사용자</dt><dd>{data.totals.activeUsers.toLocaleString("ko-KR")}</dd>
            </dl>
            <table className={styles.table}>
              <caption>일별 사용자 지표</caption>
              <thead><tr><th scope="col">날짜</th><th scope="col">신규 사용자</th><th scope="col">활성 사용자</th></tr></thead>
              <tbody>
                {data.daily.map((day) => (
                  <tr key={day.date}><th scope="row">{day.date}</th><td>{day.newUsers}</td><td>{day.activeUsers}</td></tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : (
          <p className={styles.metrics}>{usage?.status === "unconfigured"
            ? "푸다이어리 통계 API 주소와 공유 키를 설정하면 지표가 표시됩니다."
            : usage
              ? "푸다이어리 활성도 지표를 불러오지 못했습니다. 서비스 상태와 연결 설정을 확인해 주세요."
              : "이 지표를 제공하는 앱 API가 연결되면 여기에 표시됩니다."}</p>
        )}
      </section>
    </main>
  );
}
