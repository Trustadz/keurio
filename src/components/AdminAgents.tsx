"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { KeyRound, Plus, ShieldOff } from "lucide-react";
import { apiRequest } from "./api";
import { PERMISSION_LABELS } from "./labels";
import ui from "@/styles/ui.module.css";

const DEFAULT_SCOPES = [
  "project.read",
  "product.read",
  "product.manage",
  "requirement.read",
  "research.contribute",
  "activity.read",
];

interface AgentTokenData {
  id: string;
  name: string;
  scopes: string[];
  createdAt: string;
  revokedAt: string | null;
  lastUsedAt: string | null;
}

interface AgentData {
  id: string;
  name: string;
  createdAt: string;
  tokens: AgentTokenData[];
}

export function AdminAgents({ agents }: { agents: AgentData[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [tokenName, setTokenName] = useState("");
  const [scopes, setScopes] = useState<string[]>(DEFAULT_SCOPES);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function toggleScope(scope: string) {
    setScopes((current) =>
      current.includes(scope) ? current.filter((item) => item !== scope) : [...current, scope],
    );
  }

  async function createAgent(event: React.FormEvent) {
    event.preventDefault();
    setBusy("create");
    setError(null);
    try {
      const result = await apiRequest<{ agent: AgentData; token: string }>(
        "/api/v1/settings/agents",
        {
          method: "POST",
          body: { name, tokenName: tokenName || `${name} token`, scopes },
        },
      );
      setRevealed(result.token);
      setName("");
      setTokenName("");
      setScopes(DEFAULT_SCOPES);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create the agent.");
    } finally {
      setBusy(null);
    }
  }

  async function revoke(tokenId: string) {
    if (!window.confirm("Revoke this agent token?")) return;
    setBusy(tokenId);
    setError(null);
    try {
      await apiRequest(`/api/v1/settings/agents/tokens/${tokenId}`, { method: "DELETE" });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not revoke the token.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={ui.stack}>
      {revealed ? (
        <div className={ui.panel}>
          <div className={ui.panelPad}>
            <h2 className={ui.panelTitle}>
              <KeyRound size={16} aria-hidden="true" /> Agent token
            </h2>
            <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", margin: 0 }}>
              {revealed}
            </pre>
          </div>
        </div>
      ) : null}

      <div className={ui.panel}>
        <div className={ui.panelPad}>
          <h2 className={ui.panelTitle}>
            <Plus size={17} aria-hidden="true" /> Create agent
          </h2>
          <form className={ui.stack} onSubmit={(event) => void createAgent(event)}>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="agent-name">
                Agent name
              </label>
              <input
                id="agent-name"
                className={ui.input}
                value={name}
                onChange={(event) => setName(event.currentTarget.value)}
                required
              />
            </div>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="agent-token-name">
                Token name
              </label>
              <input
                id="agent-token-name"
                className={ui.input}
                value={tokenName}
                onChange={(event) => setTokenName(event.currentTarget.value)}
              />
            </div>
            <fieldset className={ui.field} style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className={ui.label}>Scopes</legend>
              <div className={ui.cluster}>
                {Object.entries(PERMISSION_LABELS).map(([scope, label]) => (
                  <label key={scope} className={ui.checkboxRow}>
                    <input
                      type="checkbox"
                      checked={scopes.includes(scope)}
                      onChange={() => toggleScope(scope)}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <button type="submit" className={`${ui.button} ${ui.buttonPrimary}`} disabled={busy !== null}>
                {busy === "create" ? "Creating…" : "Create agent"}
              </button>
            </div>
            {error ? (
              <p className={ui.error} role="alert">
                {error}
              </p>
            ) : null}
          </form>
        </div>
      </div>

      <div className={ui.stack}>
        {agents.length === 0 ? <p className={ui.muted}>No agents.</p> : null}
        {agents.map((agent) => (
          <section key={agent.id} className={ui.panel}>
            <div className={ui.panelPad}>
              <h2 className={ui.panelTitle}>{agent.name}</h2>
              <div className={ui.stackTight} style={{ marginTop: "0.5rem" }}>
                {agent.tokens.map((token) => (
                  <div key={token.id} className={ui.card}>
                    <div className={ui.row}>
                      <strong className={ui.grow}>{token.name}</strong>
                      {token.revokedAt ? (
                        <span className={`${ui.badge} ${ui.badgeMuted}`}>Revoked</span>
                      ) : (
                        <button
                          type="button"
                          className={`${ui.button} ${ui.buttonDanger} ${ui.buttonSmall}`}
                          onClick={() => void revoke(token.id)}
                          disabled={busy !== null}
                        >
                          <ShieldOff size={14} aria-hidden="true" /> Revoke
                        </button>
                      )}
                    </div>
                    <div className={ui.cluster} style={{ marginTop: "0.35rem" }}>
                      {token.scopes.map((scope) => (
                        <span key={scope} className={`${ui.badge} ${ui.badgeMuted}`}>
                          {PERMISSION_LABELS[scope] ?? scope}
                        </span>
                      ))}
                    </div>
                    {token.lastUsedAt ? (
                      <p className={ui.small} style={{ margin: "0.35rem 0 0" }}>
                        Last used {new Date(token.lastUsedAt).toLocaleString()}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
