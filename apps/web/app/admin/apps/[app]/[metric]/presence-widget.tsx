"use client";

import { useEffect, useState } from "react";

type Summary = {
  status: string;
  maskedEmail?: string;
  activeUsers?: number;
  refreshedAt?: string;
  byService?: { serviceCode: string; activeUsers: number; timeZones: Record<string, number> }[];
};

const failureMessages = new Map([
  ["failed", "연결이 만료되었거나 인증을 완료하지 못했습니다. 다시 시도해 주세요."],
  ["unavailable", "Mercury 인증 설정을 확인해 주세요."],
  ["account_mismatch", "Curation 관리자 계정과 같은 Mercury 계정으로 로그인해 주세요."],
  ["email_unverified", "Mercury 계정의 이메일을 먼저 인증해 주세요."],
  ["userinfo_claims_missing", "Keycloak이 이메일 확인 정보를 제공하지 않았습니다. curation-web의 UserInfo 설정을 확인해 주세요."],
  ["userinfo_failed", "Mercury 계정 정보를 조회하지 못했습니다. 잠시 후 다시 시도해 주세요."],
]);

export default function PresenceWidget({ failure }: { failure?: string }) {
  const failureMessage = failureMessages.get(failure ?? "");
  const [summary, setSummary] = useState<Summary>({ status: "loading" });
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const response = await fetch("/api/admin/presence/summary", { cache: "no-store", signal: controller.signal });
        const next = response.ok ? await response.json() : { status: "unavailable" };
        if (!controller.signal.aborted) setSummary(next);
      } catch {
        if (!controller.signal.aborted) setSummary({ status: "unavailable" });
      }
      if (!controller.signal.aborted) timer = setTimeout(poll, 60_000);
    }
    void poll();
    return () => { controller.abort(); clearTimeout(timer); };
  }, []);

  return (
    <section style={{ background: "white", padding: "1.25rem", border: "1px solid #ccd4d7", borderRadius: "8px" }}>
      <h2>Mercury 사용자 활동</h2>
      {["disconnected", "unavailable"].includes(summary.status) && (
        <p>통합 계정 기준 최근 활동 사용자와 시간대 분포를 확인합니다.</p>
      )}
      {failureMessage && <p role="status">{failureMessage}</p>}
      {summary.maskedEmail && <p>연결 계정 {summary.maskedEmail}</p>}
      {summary.maskedEmail && (
        <form method="post" action="/api/admin/presence/connect"><button>다른 Mercury 계정으로 다시 연결</button></form>
      )}
      {summary.status === "forbidden" && <p role="status">Mercury 관리자 권한이 필요합니다.</p>}
      {summary.status === "unavailable" && <p role="status">활동 집계를 불러오지 못했습니다.</p>}
      {summary.status === "loading" && <p>연결 상태 확인 중…</p>}
      {summary.status === "ready" && (
        <>
          <p>최근 5분 전체 활성 사용자 <strong>{summary.activeUsers}명</strong></p>
          <h3>앱별 활성 사용자 및 시간대 분포</h3>
          {summary.byService?.length === 0 && <p>최근 5분간 활동이 없습니다.</p>}
          <ul>{summary.byService?.map((app) => (
            <li key={app.serviceCode}>
              {app.serviceCode} · {app.activeUsers}명
              <ul>{Object.entries(app.timeZones).map(([zone, count]) => <li key={zone}>{zone} · {count}명</li>)}</ul>
            </li>
          ))}</ul>
          {summary.refreshedAt && <p>마지막 갱신 <time dateTime={summary.refreshedAt}>
            {new Date(summary.refreshedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })} (KST)
          </time></p>}
        </>
      )}
      {["ready", "forbidden", "unavailable"].includes(summary.status) && (
        <button type="button" onClick={async () => {
          try {
            const response = await fetch("/api/admin/presence/disconnect", { method: "POST" });
            if (!response.ok) throw new Error();
            setSummary({ status: "disconnected" });
          } catch { setSummary({ status: "unavailable" }); }
        }}>Mercury 연결 해제</button>
      )}
      {["disconnected", "unavailable"].includes(summary.status) && (
        <form method="post" action="/api/admin/presence/connect"><button>Mercury 계정 연결</button></form>
      )}
    </section>
  );
}
