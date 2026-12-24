"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Link2, RefreshCcw, ShieldOff, UserPlus } from "lucide-react";
import { apiRequest } from "./api";
import ui from "@/styles/ui.module.css";

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
  disabled: boolean;
}

interface EnrollmentLink {
  url: string;
  expiresAt: string;
  purpose: string;
}

export function AdminUsers({ users, currentUserId }: { users: AdminUser[]; currentUserId: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"user" | "admin">("user");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<EnrollmentLink | null>(null);
  const [linkFor, setLinkFor] = useState<string | null>(null);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setBusy("create");
    setError(null);
    setLink(null);
    try {
      const created = await apiRequest<{ id: string }>("/api/v1/settings/users", {
        method: "POST",
        body: { name, email, role },
      });
      const enrollment = await apiRequest<EnrollmentLink>(
        `/api/v1/settings/users/${created.id}/enrollment`,
        { method: "POST", body: { purpose: "invite" } },
      );
      setLink(enrollment);
      setLinkFor(created.id);
      setName("");
      setEmail("");
      setRole("user");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create the account.");
    } finally {
      setBusy(null);
    }
  }

  async function changeRole(user: AdminUser, next: "user" | "admin") {
    if (next === user.role) return;
    setBusy(`role-${user.id}`);
    setError(null);
    try {
      await apiRequest(`/api/v1/settings/users/${user.id}`, {
        method: "PATCH",
        body: { role: next },
      });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not change the role.");
    } finally {
      setBusy(null);
    }
  }

  async function setDisabled(user: AdminUser, disabled: boolean) {
    setBusy(`disable-${user.id}`);
    setError(null);
    try {
      await apiRequest(`/api/v1/settings/users/${user.id}`, {
        method: "PATCH",
        body: { disabled },
      });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not change the account state.");
    } finally {
      setBusy(null);
    }
  }

  async function enroll(user: AdminUser) {
    setBusy(`enroll-${user.id}`);
    setError(null);
    try {
      const enrollment = await apiRequest<EnrollmentLink>(
        `/api/v1/settings/users/${user.id}/enrollment`,
        { method: "POST", body: { purpose: "recovery" } },
      );
      setLink(enrollment);
      setLinkFor(user.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create the enrollment link.");
    } finally {
      setBusy(null);
    }
  }

  async function revokeSessions(user: AdminUser) {
    setBusy(`sessions-${user.id}`);
    setError(null);
    try {
      await apiRequest(`/api/v1/settings/users/${user.id}/revoke-sessions`, { method: "POST" });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not revoke sessions.");
    } finally {
      setBusy(null);
    }
  }

  async function clearPasskeys(user: AdminUser) {
    if (
      !window.confirm(
        `Remove all passkeys for ${user.email}? They will need a new enrollment link to sign in.`,
      )
    ) {
      return;
    }
    setBusy(`passkeys-${user.id}`);
    setError(null);
    try {
      await apiRequest(`/api/v1/settings/users/${user.id}/clear-passkeys`, { method: "POST" });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove passkeys.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={ui.stack}>
      <section className={ui.panel}>
        <div className={ui.panelPad}>
          <div className={ui.panelHeader}>
            <div>
              <h2 className={ui.panelTitle}>
                <UserPlus size={17} aria-hidden="true" /> Create an account
              </h2>
              <p className={ui.panelSubtitle}>
                Accounts have no password. The new user receives a single-use link to register a
                passkey. PocketID sign-in also needs an existing account with a matching email.
              </p>
            </div>
          </div>
          <form className={ui.stackTight} onSubmit={(event) => void create(event)}>
            <div className={ui.fieldRowEqual}>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="new-user-name">
                  Display name
                </label>
                <input
                  id="new-user-name"
                  className={ui.input}
                  value={name}
                  onChange={(event) => setName(event.currentTarget.value)}
                  required
                />
              </div>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="new-user-email">
                  Email identifier
                </label>
                <input
                  id="new-user-email"
                  className={ui.input}
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.currentTarget.value)}
                  required
                />
              </div>
            </div>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="new-user-role">
                App role
              </label>
              <select
                id="new-user-role"
                className={ui.select}
                value={role}
                onChange={(event) => setRole(event.currentTarget.value as "user" | "admin")}
              >
                <option value="user">Member</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
            <div>
              <button
                type="submit"
                className={`${ui.button} ${ui.buttonPrimary}`}
                disabled={busy !== null}
              >
                {busy === "create" ? "Creating…" : "Create account and link"}
              </button>
            </div>
          </form>
        </div>
      </section>

      {link ? (
        <section className={`${ui.notice} ${ui.noticeWarning}`}>
          <strong>Single-use enrollment link</strong>
          <p className={ui.small}>
            Expires {new Date(link.expiresAt).toLocaleString()}. Give it to the account holder and
            open it on the device that should hold the passkey. It is not stored by Keurio.
          </p>
          <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", margin: 0 }}>
            {link.url}
          </pre>
          <p className={ui.small}>
            Link is for {users.find((user) => user.id === linkFor)?.email ?? "the selected account"}.
          </p>
        </section>
      ) : null}

      {error ? (
        <p className={`${ui.notice} ${ui.noticeDanger}`} role="alert">
          {error}
        </p>
      ) : null}

      <section className={ui.panel}>
        <div className={ui.panelPad}>
          <div className={ui.panelHeader}>
            <div>
              <h2 className={ui.panelTitle}>Accounts</h2>
              <p className={ui.panelSubtitle}>
                Disabling removes sessions and active enrollment links. App roles never grant
                project access.
              </p>
            </div>
          </div>
          <div className={ui.stackTight}>
            {users.map((user) => (
              <article key={user.id} className={ui.card}>
                <div className={ui.row} style={{ alignItems: "flex-start", flexWrap: "wrap" }}>
                  <div className={ui.grow}>
                    <strong>{user.name}</strong>{" "}
                    {user.id === currentUserId ? <span className={ui.tag}>You</span> : null}
                    <div className={ui.small}>{user.email}</div>
                    <div className={ui.cluster} style={{ marginTop: "0.35rem" }}>
                      <span
                        className={`${ui.badge} ${
                          user.disabled ? ui.badgeDanger : ui.badgeSuccess
                        }`}
                      >
                        {user.disabled ? "Disabled" : "Enabled"}
                      </span>
                    </div>
                  </div>
                  <div className={ui.cluster}>
                    <label className={ui.srOnly} htmlFor={`admin-role-${user.id}`}>
                      App role for {user.name}
                    </label>
                    <select
                      id={`admin-role-${user.id}`}
                      className={`${ui.select} ${ui.selectSmall}`}
                      value={user.role}
                      disabled={busy !== null}
                      onChange={(event) =>
                        void changeRole(user, event.currentTarget.value as "user" | "admin")
                      }
                    >
                      <option value="user">Member</option>
                      <option value="admin">Administrator</option>
                    </select>
                    <button
                      type="button"
                      className={`${ui.button} ${ui.buttonSecondary} ${ui.buttonSmall}`}
                      onClick={() => void enroll(user)}
                      disabled={busy !== null || user.disabled}
                    >
                      <Link2 size={14} aria-hidden="true" /> Enrollment link
                    </button>
                    <button
                      type="button"
                      className={`${ui.button} ${ui.buttonSecondary} ${ui.buttonSmall}`}
                      onClick={() => void revokeSessions(user)}
                      disabled={busy !== null}
                    >
                      <RefreshCcw size={14} aria-hidden="true" /> Revoke sessions
                    </button>
                    <button
                      type="button"
                      className={`${ui.button} ${ui.buttonSecondary} ${ui.buttonSmall}`}
                      onClick={() => void clearPasskeys(user)}
                      disabled={busy !== null}
                    >
                      <KeyRound size={14} aria-hidden="true" /> Clear passkeys
                    </button>
                    <button
                      type="button"
                      className={`${ui.button} ${user.disabled ? ui.buttonPrimary : ui.buttonDanger} ${ui.buttonSmall}`}
                      onClick={() => void setDisabled(user, !user.disabled)}
                      disabled={busy !== null}
                    >
                      <ShieldOff size={14} aria-hidden="true" />
                      {user.disabled ? "Enable" : "Disable"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
