"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, Pencil, Share2, Undo2 } from "lucide-react";
import { apiRequest } from "./api";
import {
  PROJECT_ROLE_LABELS,
  type ProjectRole,
} from "./labels";
import ui from "@/styles/ui.module.css";

interface ProjectEditValues {
  id: string;
  title: string;
  description: string | null;
  budgetAmount: string | null;
  budgetCurrency: string | null;
  blockerNote: string | null;
  shoppingIntent: string | null;
  archived: boolean;
}

interface Grant {
  id: string;
  principalId: string;
  principalName: string;
  email: string | null;
  role: ProjectRole;
}

interface ShareableUser {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
}

function ProjectEditDialog({
  project,
  defaultCurrency,
}: {
  project: ProjectEditValues;
  defaultCurrency: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [title, setTitle] = useState(project.title);
  const [description, setDescription] = useState(project.description ?? "");
  const [budgetAmount, setBudgetAmount] = useState(project.budgetAmount ?? "");
  const [budgetCurrency, setBudgetCurrency] = useState(project.budgetCurrency ?? defaultCurrency);
  const [blockerNote, setBlockerNote] = useState(project.blockerNote ?? "");
  const [shoppingIntent, setShoppingIntent] = useState(project.shoppingIntent ?? "");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/projects/${project.id}`, {
        method: "PATCH",
        body: {
          title,
          description: description || null,
          budgetAmount: budgetAmount || null,
          budgetCurrency,
          blockerNote: blockerNote || null,
          shoppingIntent: shoppingIntent || null,
          reason: reason || null,
        },
      });
      dialogRef.current?.close();
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the project.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={`${ui.button} ${ui.buttonSecondary}`}
        onClick={() => dialogRef.current?.showModal()}
      >
        <Pencil size={15} aria-hidden="true" /> Edit
      </button>
      <dialog ref={dialogRef} className={`${ui.dialog} ${ui.dialogWide}`} aria-labelledby="project-edit-title">
      <form className={ui.dialogBody} onSubmit={(event) => void submit(event)}>
        <div className={ui.dialogHeader}>
          <h2 id="project-edit-title" className={ui.dialogTitle}>
            Edit project
          </h2>
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="edit-project-title">
            Title
          </label>
          <input
            id="edit-project-title"
            className={ui.input}
            value={title}
            onChange={(event) => setTitle(event.currentTarget.value)}
            required
          />
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="edit-project-description">
            Description
          </label>
          <textarea
            id="edit-project-description"
            className={ui.textarea}
            value={description}
            onChange={(event) => setDescription(event.currentTarget.value)}
          />
        </div>
        <div className={ui.fieldRow}>
          <div className={ui.field}>
            <label className={ui.label} htmlFor="edit-project-budget">
              Budget <span className={ui.muted}>(optional, informational)</span>
            </label>
            <input
              id="edit-project-budget"
              className={ui.input}
              inputMode="decimal"
              value={budgetAmount}
              onChange={(event) => setBudgetAmount(event.currentTarget.value)}
            />
          </div>
          <div className={ui.field}>
            <label className={ui.label} htmlFor="edit-project-currency">
              Currency
            </label>
            <input
              id="edit-project-currency"
              className={ui.input}
              value={budgetCurrency}
              onChange={(event) => setBudgetCurrency(event.currentTarget.value.toUpperCase())}
              maxLength={3}
            />
          </div>
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="edit-project-blocker">
            Waiting or blocker note
          </label>
          <input
            id="edit-project-blocker"
            className={ui.input}
            value={blockerNote}
            onChange={(event) => setBlockerNote(event.currentTarget.value)}
            placeholder="e.g. Waiting for the next payday"
          />
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="edit-project-intent">
            Shopping intent
          </label>
          <input
            id="edit-project-intent"
            className={ui.input}
            value={shoppingIntent}
            onChange={(event) => setShoppingIntent(event.currentTarget.value)}
            placeholder="e.g. Something quiet for the living room"
          />
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="edit-project-reason">
            Reason for this change <span className={ui.muted}>(optional)</span>
          </label>
          <input
            id="edit-project-reason"
            className={ui.input}
            value={reason}
            onChange={(event) => setReason(event.currentTarget.value)}
          />
        </div>
        {error ? <p className={ui.error}>{error}</p> : null}
        <div className={ui.dialogFooter}>
          <button
            type="button"
            className={`${ui.button} ${ui.buttonSecondary}`}
            onClick={() => dialogRef.current?.close()}
          >
            Cancel
          </button>
          <button type="submit" className={`${ui.button} ${ui.buttonPrimary}`} disabled={busy}>
            {busy ? "Saving…" : "Save project"}
          </button>
        </div>
      </form>
      </dialog>
    </>
  );
}

function ShareDialog({
  projectId,
  projectTitle,
  grants,
  shareable,
}: {
  projectId: string;
  projectTitle: string;
  grants: Grant[];
  shareable: ShareableUser[];
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState<ProjectRole>("viewer");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (!userId) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/projects/${projectId}/grants`, {
        method: "POST",
        body: { userId, role },
      });
      setUserId("");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not share the project.");
    } finally {
      setBusy(false);
    }
  }

  async function change(userId: string, role: ProjectRole) {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/projects/${projectId}/grants`, {
        method: "POST",
        body: { userId, role },
      });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not change access.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(userId: string) {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/projects/${projectId}/grants/${userId}`, { method: "DELETE" });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove access.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={`${ui.button} ${ui.buttonSecondary}`}
        onClick={() => dialogRef.current?.showModal()}
      >
        <Share2 size={15} aria-hidden="true" /> Share
      </button>
      <dialog ref={dialogRef} className={`${ui.dialog} ${ui.dialogWide}`} aria-labelledby="project-share-title">
      <div className={ui.dialogBody}>
        <div className={ui.dialogHeader}>
          <h2 id="project-share-title" className={ui.dialogTitle}>
            Share “{projectTitle}”
          </h2>
          <button
            type="button"
            className={`${ui.button} ${ui.buttonGhost} ${ui.buttonSmall}`}
            onClick={() => dialogRef.current?.close()}
          >
            Close
          </button>
        </div>
        <p className={ui.muted}>
          Project roles are scoped to this project. Administrators do not automatically gain
          access to private projects.
        </p>
        <ul className={ui.stackTight} style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {grants.map((grant) => (
            <li key={grant.id} className={`${ui.card} ${ui.row}`} style={{ alignItems: "flex-start" }}>
              <div className={ui.grow}>
                <strong>{grant.principalName}</strong>
                <div className={ui.small}>{grant.email ?? "Service principal"}</div>
              </div>
              <label className={ui.srOnly} htmlFor={`grant-role-${grant.id}`}>
                Role for {grant.principalName}
              </label>
              <select
                id={`grant-role-${grant.id}`}
                className={`${ui.select} ${ui.selectSmall}`}
                value={grant.role}
                disabled={busy}
                onChange={(event) => void change(grant.principalId, event.currentTarget.value as ProjectRole)}
              >
                {Object.entries(PROJECT_ROLE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className={`${ui.button} ${ui.buttonDanger} ${ui.buttonSmall}`}
                disabled={busy}
                onClick={() => void remove(grant.principalId)}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
        <form className={ui.stackTight} onSubmit={(event) => void add(event)}>
          <h3 className={ui.panelTitle}>Add someone</h3>
          {shareable.length === 0 ? (
            <p className={ui.muted}>Every enabled account already has access.</p>
          ) : (
            <>
              <div className={ui.fieldRow}>
                <div className={ui.field}>
                  <label className={ui.label} htmlFor="share-user">
                    Account
                  </label>
                  <select
                    id="share-user"
                    className={ui.select}
                    value={userId}
                    onChange={(event) => setUserId(event.currentTarget.value)}
                  >
                    <option value="">Choose an account</option>
                    {shareable.map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.name} ({user.email})
                      </option>
                    ))}
                  </select>
                </div>
                <div className={ui.field}>
                  <label className={ui.label} htmlFor="share-role">
                    Role
                  </label>
                  <select
                    id="share-role"
                    className={ui.select}
                    value={role}
                    onChange={(event) => setRole(event.currentTarget.value as ProjectRole)}
                  >
                    <option value="viewer">Viewer</option>
                    <option value="contributor">Contributor</option>
                    <option value="researcher">Researcher</option>
                    <option value="price_monitor">Price Monitor</option>
                    <option value="purchase_manager">Purchase Manager</option>
                    <option value="owner">Owner</option>
                  </select>
                </div>
              </div>
              <div>
                <button
                  type="submit"
                  className={`${ui.button} ${ui.buttonPrimary}`}
                  disabled={busy || !userId}
                >
                  Add to project
                </button>
              </div>
            </>
          )}
        </form>
        {error ? <p className={ui.error} role="alert">{error}</p> : null}
      </div>
      </dialog>
    </>
  );
}

export function ProjectHeaderActions({
  project,
  permissions,
  grants,
  shareable,
  defaultCurrency,
}: {
  project: ProjectEditValues;
  permissions: { edit: boolean; archive: boolean; access: boolean };
  grants: Grant[];
  shareable: ShareableUser[];
  defaultCurrency: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function toggleArchive() {
    const next = !project.archived;
    if (
      !window.confirm(
        next
          ? `Archive “${project.title}”? It stays in history and can be restored.`
          : `Restore “${project.title}” to the active workspace?`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/projects/${project.id}/archive`, {
        method: "POST",
        body: { archived: next },
      });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update the archive state.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className={ui.cluster}>
        {permissions.edit ? (
          <ProjectEditDialog project={project} defaultCurrency={defaultCurrency} />
        ) : null}
        {permissions.access ? (
          <ShareDialog
            projectId={project.id}
            projectTitle={project.title}
            grants={grants}
            shareable={shareable}
          />
        ) : null}
        {permissions.archive ? (
          <button
            type="button"
            className={`${ui.button} ${ui.buttonSecondary}`}
            onClick={() => void toggleArchive()}
            disabled={busy}
          >
            {project.archived ? (
              <Undo2 size={15} aria-hidden="true" />
            ) : (
              <Archive size={15} aria-hidden="true" />
            )}
            {project.archived ? "Restore" : "Archive"}
          </button>
        ) : null}
      </div>
      {error ? <p className={ui.error} role="alert">{error}</p> : null}
    </>
  );
}
