"use client";

import { useEffect, useState } from "react";

type Summary = {
  status: string;
  activeUsers?: number;
  byService?: { serviceCode: string; activeUsers: number; timeZones: Record<string, number> }[];
};

export default function PresenceWidget({ connectionError }: { connectionError: boolean }) {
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
    <section>
      <h2>Mercury 사용자 활동 · 최근 5분</h2>
      {connectionError && <p role="status">Mercury 연결을 완료하지 못했습니다. 다시 연결해 주세요.</p>}
      {summary.status === "forbidden" && <p role="status">Mercury 관리자 권한이 필요합니다.</p>}
      {summary.status === "unavailable" && <p role="status">활동 집계를 불러오지 못했습니다.</p>}
      {summary.status === "loading" && <p>연결 상태 확인 중…</p>}
      {summary.status === "ready" && (
        <>
          <p>전체 활성 사용자 {summary.activeUsers}명</p>
          <ul>{summary.byService?.map((app) => (
            <li key={app.serviceCode}>
              {app.serviceCode} · {app.activeUsers}명
              <ul>{Object.entries(app.timeZones).map(([zone, count]) => <li key={zone}>{zone} · {count}명</li>)}</ul>
            </li>
          ))}</ul>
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
