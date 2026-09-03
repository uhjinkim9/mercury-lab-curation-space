"use client";

import { ClipboardPaste, ImagePlus, LoaderCircle, PenLine } from "lucide-react";
import { useRef, useState, type ChangeEvent, type ClipboardEvent } from "react";

type UploadedImage = { url: string; key: string };

export default function PostEditor() {
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadedRef = useRef<Map<string, UploadedImage>>(new Map());
  const deleteTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  async function remove(image: UploadedImage) {
    try {
      const response = await fetch("/api/admin/media", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: image.key }),
      });
      if (!response.ok) throw new Error("이미지 원본을 삭제하지 못했습니다.");
      uploadedRef.current.delete(image.url);
    } catch (error) {
      setUploadError(
        error instanceof Error
          ? error.message
          : "이미지 원본을 삭제하지 못했습니다.",
      );
    }
  }

  function trackRemovedImages(content: string) {
    for (const image of uploadedRef.current.values()) {
      const timers = deleteTimersRef.current;
      if (content.includes(image.url)) {
        const timer = timers.get(image.url);
        if (timer) clearTimeout(timer);
        timers.delete(image.url);
        continue;
      }
      if (!timers.has(image.url))
        timers.set(
          image.url,
          setTimeout(() => {
            timers.delete(image.url);
            void remove(image);
          }, 1500),
        );
    }
  }

  async function upload(file: File) {
    setUploading(true);
    setUploadError("");
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/admin/media", {
        method: "POST",
        body: form,
      });
      const result = (await response.json()) as {
        url?: string;
        key?: string;
        error?: string;
      };
      if (!response.ok || !result.url || !result.key)
        throw new Error(result.error || "이미지 업로드에 실패했습니다.");
      const textarea = contentRef.current;
      if (!textarea) return;
      const image = { url: result.url, key: result.key };
      uploadedRef.current.set(image.url, image);
      const markdown = `\n\n![${file.name.replace(/\.[^.]+$/, "") || "이미지"}](${image.url})\n\n`;
      textarea.setRangeText(
        markdown,
        textarea.selectionStart,
        textarea.selectionEnd,
        "end",
      );
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
      textarea.focus();
    } catch (error) {
      setUploadError(
        error instanceof Error
          ? error.message
          : "이미지 업로드에 실패했습니다.",
      );
    } finally {
      setUploading(false);
    }
  }

  async function handlePaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const image = Array.from(event.clipboardData.items)
      .find((item) => item.type.startsWith("image/"))
      ?.getAsFile();
    if (!image) return;
    event.preventDefault();
    await upload(image);
  }
  function handleContentChange(event: ChangeEvent<HTMLTextAreaElement>) {
    trackRemovedImages(event.currentTarget.value);
  }

  return (
    <form className="post-editor" action="/api/admin/posts" method="post">
      <label>
        <span>제목</span>
        <input name="title" required maxLength={160} />
      </label>
      <label>
        <span>슬러그</span>
        <input
          name="slug"
          required
          pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
          placeholder="typeorm-migration-strategy"
        />
        <small>공개 URL: /blog/입력한-슬러그</small>
      </label>
      <label>
        <span>요약</span>
        <textarea name="excerpt" rows={3} required maxLength={300} />
      </label>
      <label>
        <span>본문</span>
        <div className="editor-tools">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? (
              <LoaderCircle className="spin" size={15} />
            ) : (
              <ImagePlus size={15} />
            )}{" "}
            이미지 삽입
          </button>
          <span>
            <ClipboardPaste size={14} />
            붙여넣은 이미지 문구를 지우면 원본도 함께 삭제됩니다.
          </span>
        </div>
        <input
          ref={fileRef}
          className="visually-hidden"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void upload(file);
            event.target.value = "";
          }}
        />
        <textarea
          ref={contentRef}
          name="content"
          rows={18}
          required
          onPaste={handlePaste}
          onChange={handleContentChange}
          placeholder="글을 입력하세요. 이미지를 복사한 뒤 이곳에 Ctrl+V로 붙여넣을 수 있습니다."
        />
        {uploadError && <small className="upload-error">{uploadError}</small>}
      </label>
      <fieldset>
        <legend>저장 상태</legend>
        <label>
          <input type="radio" name="status" value="draft" defaultChecked />
          초안
        </label>
        <label>
          <input type="radio" name="status" value="published" />
          바로 발행
        </label>
      </fieldset>
      <button type="submit" disabled={uploading}>
        <PenLine size={15} />글 저장
      </button>
    </form>
  );
}
