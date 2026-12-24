"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiRequest } from "./api";
import ui from "@/styles/ui.module.css";

export function CommentComposer({
  projectId,
  productId,
  canComment,
}: {
  projectId: string;
  productId?: string;
  canComment: boolean;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!canComment) {
    return (
      <p className={ui.muted}>
        You have read-only access to this project and cannot add comments.
      </p>
    );
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/projects/${projectId}/comments`, {
        method: "POST",
        body: { productId: productId ?? null, body },
      });
      setBody("");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not add the comment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={ui.stackTight} onSubmit={(event) => void submit(event)}>
      <label className={ui.label} htmlFor={`comment-${productId ?? projectId}`}>
        Add a comment
      </label>
      <textarea
        id={`comment-${productId ?? projectId}`}
        className={ui.textarea}
        value={body}
        onChange={(event) => setBody(event.currentTarget.value)}
        placeholder="Share context, a question, or the reason behind a decision…"
        rows={4}
      />
      <div className={ui.cluster}>
        <button type="submit" className={`${ui.button} ${ui.buttonPrimary}`} disabled={busy}>
          {busy ? "Posting…" : "Post comment"}
        </button>
        <span className={ui.hint}>Markdown: bold, italic, links, strikethrough and lists.</span>
      </div>
      {error ? (
        <p className={ui.error} role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
