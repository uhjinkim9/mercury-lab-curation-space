import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { z } from "zod";
import styles from "./monitoring.module.css";
import { requireAdmin } from "@/app/lib/admin-auth";
import IssueKey from "./issue-key";

export const metadata: Metadata = {
  title: "Mercury Lab 운영 통계",
  robots: { index: false, follow: false },
};

const apps = [
  {
    id: "poo-diary",
    name: "푸다이어리",
    activity:
      "배변·식단·운동·주기 기록의 마지막 저장일을 기준으로 집계한 통합 계정 수입니다.",
  },
  {
    id: "household-budget",
    name: "씀씀이표",
    activity:
      "거래, 결제수단, 일일 메모, 가계 공간이나 카테고리 등 집계 대상 데이터를 변경한 통합 계정 수입니다.",
  },
];
const metrics = [
  { id: "access", name: "사용자 접속 기록" },
  { id: "activity", name: "사용자 활성도" },
  { id: "accounts", name: "가입한 통합 계정" },
  { id: "key", name: "앱 API 키" },
];

const count = z.number().int().nonnegative();
const usageSchema = z.object({
  totals: z.object({ registeredUsers: count, activeUsers: count }),
  daily: z.array(
    z.object({ date: z.string(), newUsers: count, activeUsers: count }),
  ),
});
type Usage = z.infer<typeof usageSchema>;
const accountsSchema = z.object({
  ids: z.array(z.string()),
  nextCursor: z.string().nullable(),
  emails: z.array(z.object({ id: z.string(), email: z.string() })).default([]),
  emailLookupUnavailable: z.boolean().default(true),
});

async function loadMetrics<T>(
  app: string,
  metric: string,
  schema: z.ZodType<T>,
  query?: { after?: string; date?: string },
): Promise<{ status: string; metrics?: T }> {
  try {
    const base = process.env.INTERNAL_API_URL ?? "http://localhost:3001/api";
    const url = new URL(`${base}/admin/monitoring/${app}/${metric}`);
    if (query?.after) url.searchParams.set("after", query.after);
    if (query?.date) url.searchParams.set("date", query.date);
    const response = await fetch(url, {
      headers: { cookie: (await cookies()).toString() },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return { status: "unavailable" };
    const result = await response.json();
    if (result?.status === "unconfigured") return { status: "unconfigured" };
    const parsed = schema.safeParse(result?.metrics);
    return parsed.success
      ? { status: "ready", metrics: parsed.data }
      : { status: "unavailable" };
  } catch {
    return { status: "unavailable" };
  }
}

export default async function AppMetricsPage({
  params,
  searchParams,
}: {
  params: Promise<{ app: string; metric: string }>;
  searchParams: Promise<{
    after?: string | string[];
    date?: string | string[];
  }>;
}) {
  const { app, metric } = await params;
  const identityKeyPage = app === "identity" && metric === "key";
  const selectedApp = identityKeyPage
    ? { name: "Mercury Identity", activity: "" }
    : apps.find((entry) => entry.id === app);
  const selectedMetric = metrics.find((entry) => entry.id === metric);
  if (!selectedApp || !selectedMetric) notFound();
  const admin = await requireAdmin();
  const { after, date } = await searchParams;
  const activityDate =
    metric === "accounts" && app === "poo-diary" && typeof date === "string"
      ? date
      : undefined;
  const usage =
    metric === "activity"
      ? await loadMetrics<Usage>(app, metric, usageSchema)
      : null;
  const accounts =
    metric === "accounts"
      ? await loadMetrics(app, metric, accountsSchema, {
          after: typeof after === "string" ? after : undefined,
          date: activityDate,
        })
      : null;
  const data = usage?.status === "ready" ? usage.metrics : undefined;

  return (
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="admin-brand" href="/admin">
          MERCURY LAB 운영 통계
        </Link>
        <nav
          className={`admin-nav ${styles.navigation}`}
          aria-label="앱별 운영 통계"
        >
          <section>
            <p>Mercury Identity</p>
            <Link
              href="/admin/apps/identity/key"
              className={identityKeyPage ? "active" : undefined}
              aria-current={identityKeyPage ? "page" : undefined}
            >
              계정 조회 API 키
            </Link>
          </section>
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
          <div>
            <p>{selectedApp.name}</p>
            <h1>
              {identityKeyPage
                ? "계정 조회 API 키"
                : activityDate
                  ? "일별 활성 사용자 ID"
                  : selectedMetric.name}
            </h1>
          </div>
          <div className="private-badge">
            {admin.email}
            <form action="/api/admin/logout" method="post">
              <button>로그아웃</button>
            </form>
          </div>
        </header>
        {identityKeyPage ? (
          <div className={styles.metrics}>
            <p>
              활성 사용자 ID를 이메일에 매칭하는 Identity 조회 전용 키입니다.
            </p>
            <IssueKey
              app="identity"
              secretName="mercury-lab-identity-secret"
              secretKey="MERCURY_CURATION_IDENTITY_LOOKUP_API_KEY"
            />
          </div>
        ) : metric === "key" ? (
          <div className={styles.metrics}>
            <IssueKey app={app} secretName={`${app}-monitoring`} />
          </div>
        ) : data ? (
          <section className={styles.metrics}>
            <p>최근 30일 · 한국 시간(KST)</p>
            <p>
              {selectedApp.activity} 로그인이나 조회만 한 경우는 제외됩니다.
            </p>
            <dl>
              <dt>전체 통합 계정</dt>
              <dd>{data.totals.registeredUsers.toLocaleString("ko-KR")}</dd>
              <dt>기간 내 활성 사용자</dt>
              <dd>{data.totals.activeUsers.toLocaleString("ko-KR")}</dd>
            </dl>
            <table className={styles.table}>
              <caption>일별 사용자 지표</caption>
              <thead>
                <tr>
                  <th scope="col">날짜</th>
                  <th scope="col">신규 사용자</th>
                  <th scope="col">활성 사용자</th>
                </tr>
              </thead>
              <tbody>
                {data.daily
                  .toSorted((a, b) => b.date.localeCompare(a.date))
                  .map((day) => (
                    <tr key={day.date}>
                      <th scope="row">
                        {app === "poo-diary" ? (
                          <Link
                            href={{
                              pathname: `/admin/apps/${app}/accounts`,
                              query: { date: day.date },
                            }}
                            className="underline"
                            aria-label={`${day.date} 활성 사용자 ID 보기`}
                          >
                            {day.date}
                          </Link>
                        ) : (
                          day.date
                        )}
                      </th>
                      <td>{day.newUsers}</td>
                      <td>{day.activeUsers}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </section>
        ) : accounts?.metrics ? (
          <section className={styles.metrics}>
            {activityDate ? (
              <>
                <p>
                  {activityDate} (KST)에 활성으로 집계된 Mercury 통합 계정
                  ID입니다.
                </p>
                <Link href={`/admin/apps/${app}/activity`}>
                  사용자 활성도로 돌아가기
                </Link>
              </>
            ) : (
              <p>앱에 연결된 Mercury 통합 계정의 Keycloak ID입니다.</p>
            )}
            {accounts.metrics.ids.length ? (
              <>
                {accounts.metrics.emailLookupUnavailable && (
                  <p role="status">
                    Identity에서 이메일을 불러오지 못했습니다.
                  </p>
                )}
                <ul>
                  {accounts.metrics.ids.map((id) => (
                    <li key={id} style={{ overflowWrap: "anywhere" }}>
                      {accounts.metrics?.emails.find((entry) => entry.id === id)
                        ?.email ?? "이메일 미확인"}
                      {" · "}
                      <code>{id}</code>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p>이 페이지에 표시할 계정이 없습니다.</p>
            )}
            {typeof after === "string" && (
              <Link
                href={{
                  pathname: `/admin/apps/${app}/accounts`,
                  query: { date: activityDate },
                }}
              >
                첫 페이지{" "}
              </Link>
            )}
            {accounts.metrics.nextCursor && (
              <Link
                href={{
                  pathname: `/admin/apps/${app}/accounts`,
                  query: {
                    date: activityDate,
                    after: accounts.metrics.nextCursor,
                  },
                }}
              >
                다음 페이지 →
              </Link>
            )}
          </section>
        ) : (
          <p className={styles.metrics}>
            {(usage ?? accounts)?.status === "unconfigured"
              ? `${selectedApp.name} API 주소와 조회 키를 설정하면 데이터가 표시됩니다.`
              : usage || accounts
                ? `${selectedApp.name} 데이터를 불러오지 못했습니다. 서비스 상태와 연결 설정을 확인해 주세요.`
                : app === "poo-diary"
                  ? "푸다이어리는 현재 로그인·접속 이력 조회 API를 제공하지 않습니다. 세션에 저장된 마지막 사용 시각은 접속 이력으로 표시하지 않습니다."
                  : "접속 이력 API가 연결되면 여기에 표시됩니다."}
          </p>
        )}
      </section>
    </main>
  );
}
