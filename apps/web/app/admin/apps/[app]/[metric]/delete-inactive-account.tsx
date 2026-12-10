"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function DeleteInactiveAccount({ id, email }: { id: string; email: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [message, setMessage] = useState("");

  async function remove() {
    if (pending || confirmationEmail !== email) return;
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/monitoring/household-budget/inactive/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Mercury-Admin-Action": "delete-inactive-account" },
        body: JSON.stringify({ id, email, confirmationEmail }),
      });
      if (response.status === 409) {
        setMessage("계정 상태가 바뀌었거나 소유한 가계가 있어 삭제할 수 없습니다.");
        return;
      }
      if (response.status === 503) {
        setMessage("서버에 계정 삭제 키를 설정해 주세요.");
        return;
      }
      if (!response.ok) throw new Error();
      setDeleted(true);
      router.refresh();
    } catch {
      setMessage("삭제 결과를 확인하지 못했습니다. 목록을 새로고침해 주세요.");
    } finally {
      setPending(false);
    }
  }

  if (deleted) return <span role="status">삭제 완료</span>;
  return confirming ? (
    <form onSubmit={(event) => { event.preventDefault(); void remove(); }}>
      <label>최종 확인 이메일 <input value={confirmationEmail} onChange={(event) => setConfirmationEmail(event.target.value)} disabled={pending} /></label>
      <button type="submit" disabled={pending || confirmationEmail !== email}>영구 삭제</button>
      <button type="button" disabled={pending} onClick={() => { setConfirming(false); setConfirmationEmail(""); setMessage(""); }}>취소</button>
      {message && <p role="status">{message}</p>}
    </form>
  ) : (
    <button type="button" onClick={() => {
      if (window.confirm(`${email}의 씀씀이표 계정을 영구 삭제할까요? Mercury 통합 계정은 유지됩니다.`)) setConfirming(true);
    }}>계정 삭제</button>
  );
}
