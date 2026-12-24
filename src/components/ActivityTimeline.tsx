"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiRequest } from "./api";
import type { ActivityCommentView, ActivityEventView, ActivityViewItem } from "./activity-types";
import { describeEvent } from "./event-description";
import { formatDateTime } from "@/shared/datetime";
import { Markdown } from "./Markdown";
import ui from "@/styles/ui.module.css";
import styles from "./timeline.module.css";

interface RevisionView {
  id: string;
  body: string;
  editedByName: string;
  createdAt: string;
}

function EventItem({
  event,
  timeZone,
  showProject,
}: {
  event: ActivityEventView;
  timeZone: string;
  showProject: boolean;
}) {
  const description = describeEvent(event);
  return (
    <li className={styles.item}>
      <div className={styles.marker}>
        <span className={styles.dot} aria-hidden="true" />
      </div>
      <div className={styles.body}>
        <div className={styles.header}>
          <span className={styles.actor}>{event.actorName}</span>
          <time className={styles.time} dateTime={event.at}>
            {formatDateTime(event.at, timeZone)}
          </time>
          {event.initiatorName && event.initiatorName !== event.actorName ? (
            <span className={styles.time}>via {event.initiatorName}</span>
          ) : null}
        </div>
        <p className={styles.title}>{description.title}</p>
        {description.detail ? <p className={styles.detail}>{description.detail}</p> : null}
        {showProject && event.projectTitle ? (
          <p className={styles.detail}>
            <Link href={`/projects/${event.projectId}`} className={ui.link}>
              {event.projectTitle}
            </Link>
          </p>
        ) : null}
        {event.reason ? (
          <div className={styles.reason}>
            <p className={styles.reasonLabel}>Reason</p>
            <Markdown>{event.reason}</Markdown>
          </div>
        ) : null}
      </div>
    </li>
  );
}

function CommentItem({
  comment,
  timeZone,
  currentUserId,
  canComment,
  showProject,
}: {
  comment: ActivityCommentView;
  timeZone: string;
  currentUserId: string;
  canComment: boolean;
  showProject: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(comment.body);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revisions, setRevisions] = useState<RevisionView[] | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const canEdit = canComment && currentUserId === comment.authorId;

  async function saveEdit() {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/comments/${comment.id}`, {
        method: "PATCH",
        body: { body },
      });
      setEditing(false);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the comment.");
    } finally {
      setBusy(false);
    }
  }

  async function loadHistory() {
    setHistoryOpen(true);
    if (revisions) return;
    setError(null);
    try {
      setRevisions(
        await apiRequest<RevisionView[]>(`/api/v1/comments/${comment.id}/revisions`),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load history.");
    }
  }

  return (
    <li className={styles.item}>
      <div className={styles.marker}>
        <span className={`${styles.dot} ${styles.dotComment}`} aria-hidden="true" />
      </div>
      <div className={styles.body}>
        <div className={styles.header}>
          <span className={styles.actor}>{comment.authorName}</span>
          <time className={styles.time} dateTime={comment.at}>
            {formatDateTime(comment.at, timeZone)}
          </time>
          {comment.editedAt ? <span className={styles.time}>edited</span> : null}
        </div>
        {editing ? (
          <div className={styles.editor}>
            <label className={ui.srOnly} htmlFor={`edit-comment-${comment.id}`}>
              Edit comment
            </label>
            <textarea
              id={`edit-comment-${comment.id}`}
              className={ui.textarea}
              value={body}
              onChange={(event) => setBody(event.currentTarget.value)}
              rows={5}
            />
            <div className={ui.cluster}>
              <button
                type="button"
                className={`${ui.button} ${ui.buttonPrimary} ${ui.buttonSmall}`}
                onClick={() => void saveEdit()}
                disabled={busy}
              >
                {busy ? "Saving…" : "Save"}
              </button>
              <button
                type="button"
                className={`${ui.button} ${ui.buttonSecondary} ${ui.buttonSmall}`}
                onClick={() => {
                  setEditing(false);
                  setBody(comment.body);
                  setError(null);
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className={styles.commentBody}>
            <Markdown>{comment.body}</Markdown>
          </div>
        )}
        {showProject && comment.projectTitle ? (
          <p className={styles.detail}>
            <Link href={`/projects/${comment.projectId}`} className={ui.link}>
              {comment.projectTitle}
            </Link>
            {comment.productId ? (
              <>
                {" · "}
                <Link
                  href={`/projects/${comment.projectId}/products/${comment.productId}`}
                  className={ui.link}
                >
                  product
                </Link>
              </>
            ) : null}
          </p>
        ) : null}
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
        <div className={styles.commentActions}>
          {canEdit && !editing ? (
            <button
              type="button"
              className={`${ui.button} ${ui.buttonGhost} ${ui.buttonSmall}`}
              onClick={() => setEditing(true)}
            >
              Edit
            </button>
          ) : null}
          {comment.editedAt ? (
            <button
              type="button"
              className={`${ui.button} ${ui.buttonGhost} ${ui.buttonSmall}`}
              onClick={() => {
                if (historyOpen) setHistoryOpen(false);
                else void loadHistory();
              }}
            >
              {historyOpen ? "Hide history" : "History"}
            </button>
          ) : null}
        </div>
        {historyOpen ? (
          <div className={styles.revisions}>
            {revisions === null ? (
              <p className={styles.empty}>Loading history…</p>
            ) : revisions.length === 0 ? (
              <p className={styles.empty}>No earlier versions.</p>
            ) : (
              revisions.map((revision) => (
                <div key={revision.id} className={styles.revision}>
                  <p className={styles.revisionMeta}>
                    {revision.editedByName} · {formatDateTime(revision.createdAt, timeZone)}
                  </p>
                  <Markdown>{revision.body}</Markdown>
                </div>
              ))
            )}
          </div>
        ) : null}
      </div>
    </li>
  );
}

export function ActivityTimeline({
  items,
  timeZone,
  currentUserId,
  canComment,
  showProject = false,
}: {
  items: ActivityViewItem[];
  timeZone: string;
  currentUserId: string;
  canComment: boolean;
  showProject?: boolean;
}) {
  if (items.length === 0) {
    return <p className={styles.empty}>No comments or changes yet.</p>;
  }
  return (
    <ol className={styles.timeline}>
      {items.map((item) =>
        item.kind === "event" ? (
          <EventItem key={item.id} event={item} timeZone={timeZone} showProject={showProject} />
        ) : (
          <CommentItem
            key={item.id}
            comment={item}
            timeZone={timeZone}
            currentUserId={currentUserId}
            canComment={canComment}
            showProject={showProject}
          />
        ),
      )}
    </ol>
  );
}
