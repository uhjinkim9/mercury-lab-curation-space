import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { z } from "zod";
import styles from "./monitoring.module.css";
import { requireAdmin } from "@/app/lib/admin-auth";
import IssueKey from "./issue-key";
import PresenceWidget from "./presence-widget";
import DeleteInactiveAccount from "./delete-inactive-account";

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
  { id: "inactive", name: "30일 이상 미접속" },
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
  emails: z.array(z.object({
    id: z.string(),
    email: z.string(),
    createdAt: z.iso.datetime().optional().catch(undefined),
  })).default([]),
  emailLookupUnavailable: z.boolean().default(true),
});
const accessSchema = z.object({
  emails: accountsSchema.shape.emails,
  emailLookupUnavailable: accountsSchema.shape.emailLookupUnavailable,
  logs: z.array(
    z.object({
      id: z.string(),
      mercuryUserId: z.string().nullable(),
      eventType: z.enum(["login", "access", "LOGIN", "APP_OPEN"]),
      createdAt: z.iso.datetime(),
    }),
  ),
  nextCursor: z.string().nullable(),
});
const inactiveSchema = z.object({
  emails: accountsSchema.shape.emails,
  emailLookupUnavailable: z.boolean().default(false),
  accounts: z.array(z.object({
    id: z.string().optional(),
    inactiveForDays: z.number().int().min(30).optional(),
    email: z.string().optional(),
    status: z.enum(["ACTIVE", "DORMANT"]).optional(),
    lastAccessedAt: z.iso.datetime().nullable(),
  })),
  cutoff: z.iso.datetime(),
  nextCursor: z.string().nullable(),
});
const signupDate = new Intl.DateTimeFormat("ko-KR", {
  dateStyle: "medium",
  timeZone: "Asia/Seoul",
});
const accessTime = new Intl.DateTimeFormat("ko-KR", {
  dateStyle: "medium",
  timeStyle: "medium",
  timeZone: "Asia/Seoul",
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
    presence?: string | string[];
    date?: string | string[];
  }>;
}) {
  const { app, metric } = await params;
  const identityKeyPage = app === "identity" && metric === "key";
  const presencePage = app === "identity" && metric === "presence";
  const selectedApp = identityKeyPage || presencePage
    ? { name: "Mercury Identity", activity: "" }
    : apps.find((entry) => entry.id === app);
  const selectedMetric = presencePage ? { name: "관리자 대시보드" } : metrics.find((entry) => entry.id === metric);
  if (!selectedApp || !selectedMetric) notFound();
  const admin = await requireAdmin();
  const { after, date, presence } = await searchParams;
  const inactive = metric === "inactive"
    ? await loadMetrics(app, metric, inactiveSchema, {
        after: typeof after === "string" ? after : undefined,
      })
    : null;
  const activityDate =
    metric === "accounts" && typeof date === "string" ? date : undefined;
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
  const access =
    metric === "access"
      ? await loadMetrics(app, metric, accessSchema, {
          after: typeof after === "string" ? after : undefined,
        })
      : null;
  const accessEmails = new Map(
    access?.metrics?.emails.map(({ id, email }) => [id, email]),
  );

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
            <Link href="/admin" className={presencePage ? "active" : undefined}
              aria-current={presencePage ? "page" : undefined}>Mercury 사용자 활동</Link>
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
        {presencePage && (
          <div className={styles.metrics}><PresenceWidget accountMismatch={presence === "account_mismatch"} connectionError={presence === "failed" || presence === "unavailable"} /></div>
        )}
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
                        {day.activeUsers > 0 ? (
                          <Link
                            href={{
                              pathname: `/admin/apps/${app}/accounts`,
                              query: { date: day.date },
                            }}
                            className="underline"
                            aria-label={`${day.date} 활성 사용자 이메일 보기`}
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
        ) : inactive?.metrics ? (
          <section className={styles.metrics}>
            <p>기준 시각 {accessTime.format(new Date(inactive.metrics.cutoff))} (KST). {app === "poo-diary"
              ? "실제 접속 기록이 있는 계정을 집계합니다."
              : "접속 기록이 없는 계정은 통합 계정 연결일을 기준으로 집계합니다."}</p>
            {inactive.metrics.emailLookupUnavailable && <p role="status">Identity에서 이메일을 불러오지 못했습니다.</p>}
            {inactive.metrics.accounts.length ? (
              <table className={styles.table}>
                <caption>30일 이상 미접속 계정</caption>
                <thead><tr><th scope="col">이메일</th><th scope="col">마지막 접속 (KST)</th><th scope="col">미접속 기간</th><th scope="col">{app === "poo-diary" ? "상태" : "관리"}</th></tr></thead>
                <tbody>
                  {inactive.metrics.accounts.map(({ id, email, lastAccessedAt, inactiveForDays, status }) => (
                    <tr key={id ?? email}>
                      <td style={{ overflowWrap: "anywhere" }}>{email ?? inactive.metrics?.emails.find((entry) => entry.id === id)?.email ?? "이메일 미확인"}</td>
                      <td>{lastAccessedAt ? accessTime.format(new Date(lastAccessedAt)) : "접속 기록 없음"}</td>
                      <td>{inactiveForDays === undefined ? "30일 이상" : `${inactiveForDays}일`}</td>
                      <td>{app === "poo-diary"
                        ? status === "DORMANT" ? "휴면" : status === "ACTIVE" ? "활성" : "미확인"
                        : id && email && inactiveForDays !== undefined ? <DeleteInactiveAccount id={id} email={email} /> : "API 업데이트 필요"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p>표시할 미접속 계정이 없습니다.</p>}
            {typeof after === "string" && <Link href={`/admin/apps/${app}/inactive`}>첫 페이지 </Link>}
            {inactive.metrics.nextCursor && (
              <Link href={{ pathname: `/admin/apps/${app}/inactive`, query: { after: inactive.metrics.nextCursor } }}>
                다음 페이지 →
              </Link>
            )}
          </section>
        ) : access?.metrics ? (
          <section className={styles.metrics}>
            {access.metrics.emailLookupUnavailable &&
              access.metrics.logs.some((log) => log.mercuryUserId) && (
                <p role="status">Identity에서 이메일을 불러오지 못했습니다.</p>
              )}
            {access.metrics.logs.length ? (
              <table className={styles.table}>
                <caption>최근 접속 기록 · 한국 시간(KST)</caption>
                <thead>
                  <tr>
                    <th scope="col">시각</th>
                    <th scope="col">이벤트</th>
                    <th scope="col">통합 계정 이메일</th>
                  </tr>
                </thead>
                <tbody>
                  {access.metrics.logs.map((log) => (
                    <tr key={log.id}>
                      <td>{accessTime.format(new Date(log.createdAt))}</td>
                      <td>
                        {log.eventType.toLowerCase() === "login"
                          ? "로그인"
                          : "앱 접속"}
                      </td>
                      <td style={{ overflowWrap: "anywhere" }}>
                        {log.mercuryUserId
                          ? (accessEmails.get(log.mercuryUserId) ??
                            "이메일 미확인")
                          : "연결된 계정 없음"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p>표시할 접속 기록이 없습니다.</p>
            )}
            {typeof after === "string" && (
              <Link href={`/admin/apps/${app}/access`}>첫 페이지 </Link>
            )}
            {access.metrics.nextCursor && (
              <Link
                href={{
                  pathname: `/admin/apps/${app}/access`,
                  query: { after: access.metrics.nextCursor },
                }}
              >
                다음 페이지 →
              </Link>
            )}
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
              <p>가입일은 Identity에 통합 계정이 처음 등록된 날짜입니다 (한국 시간).</p>
            )}
            {accounts.metrics.ids.length ? (
              <>
                {accounts.metrics.emailLookupUnavailable && (
                  <p role="status">
                    Identity에서 이메일을 불러오지 못했습니다.
                  </p>
                )}
                <ul>
                  {accounts.metrics.ids.map((id) => {
                    const account = accounts.metrics?.emails.find((entry) => entry.id === id);
                    return (
                    <li key={id} style={{ overflowWrap: "anywhere" }}>
                      {account?.email ?? "이메일 미확인"}
                      {" · "}
                      <code>{id}</code>
                      {!activityDate && (
                        <> · 가입일 {account?.createdAt ? signupDate.format(new Date(account.createdAt)) : "미확인"}</>
                      )}
                    </li>
                    );
                  })}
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
            {(usage ?? accounts ?? access ?? inactive)?.status === "unconfigured"
              ? `${selectedApp.name} API 주소와 조회 키를 설정하면 데이터가 표시됩니다.`
              : usage || accounts || access || inactive
                ? `${selectedApp.name} 데이터를 불러오지 못했습니다. 서비스 상태와 연결 설정을 확인해 주세요.`
                : null}
          </p>
        )}
      </section>
    </main>
  );
}
