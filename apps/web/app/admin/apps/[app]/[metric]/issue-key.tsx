"use client";

import { useState } from "react";

export default function IssueKey({
  app,
  secretName,
  secretKey = "MERCURY_CURATION_MONITORING_API_KEY",
}: {
  app: string;
  secretName: string;
  secretKey?: string;
}) {
  const [key, setKey] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function issue() {
    if (
      !window.confirm(
        "새 키를 발급하면 기존 키가 교체됩니다. 앱 Secret을 갱신할 때까지 조회가 중단될 수 있습니다.",
      )
    )
      return;
    setPending(true);
    setKey("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/monitoring/${app}/key`, {
        method: "POST",
        headers: { "X-Mercury-Admin-Action": "issue-monitoring-key" },
      });
      if (!response.ok) throw new Error();
      const result = await response.json();
      setKey(result.key);
    } catch {
      setMessage(
        "키를 발급하지 못했습니다. 서버의 암호화 키 설정을 확인해 주세요.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <section>
      <p>
        <code>{secretName}</code> Secret의 <code>{secretKey}</code>에 발급한
        키를 등록하세요.
      </p>
      <button type="button" disabled={pending} onClick={issue}>
        {pending ? "발급 중…" : "앱 API 키 발급 / 교체"}
      </button>
      {key && (
        <p>
          <textarea
            aria-label="발급된 API 키"
            readOnly
            value={key}
            rows={4}
            style={{ width: "100%" }}
          />
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(key);
                setMessage("복사했습니다.");
              } catch {
                setMessage("텍스트 영역에서 키를 직접 복사해 주세요.");
              }
            }}
          >
            키 복사
          </button>
        </p>
      )}
      <p role="status">{message}</p>
    </section>
  );
}
