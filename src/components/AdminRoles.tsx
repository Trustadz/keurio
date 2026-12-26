"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiRequest } from "./api";
import { PERMISSION_LABELS, PROJECT_ROLE_LABELS } from "./labels";
import ui from "@/styles/ui.module.css";

interface RoleData {
  role: string;
  permissions: string[];
}

function RoleCard({ role, permissions: initial }: RoleData) {
  const router = useRouter();
  const [permissions, setPermissions] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const readOnly = role === "owner";
  const label = PROJECT_ROLE_LABELS[role as keyof typeof PROJECT_ROLE_LABELS] ?? role;

  function toggle(permission: string) {
    setPermissions((current) =>
      current.includes(permission)
        ? current.filter((item) => item !== permission)
        : [...current, permission],
    );
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/settings/roles/${role}`, {
        method: "PATCH",
        body: { permissions },
      });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the role.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={ui.panel}>
      <div className={ui.panelPad}>
        <h2 className={ui.panelTitle}>{label}</h2>
        <div className={ui.cluster} style={{ marginTop: "0.65rem" }}>
          {Object.entries(PERMISSION_LABELS).map(([permission, permissionLabel]) => (
            <label key={permission} className={ui.checkboxRow}>
              <input
                type="checkbox"
                checked={permissions.includes(permission)}
                onChange={() => toggle(permission)}
                disabled={readOnly}
              />
              <span>{permissionLabel}</span>
            </label>
          ))}
        </div>
        {!readOnly ? (
          <div style={{ marginTop: "0.75rem" }}>
            <button
              type="button"
              className={`${ui.button} ${ui.buttonPrimary}`}
              onClick={() => void save()}
              disabled={busy}
            >
              {busy ? "Saving…" : "Save"}
            </button>
          </div>
        ) : null}
        {error ? (
          <p className={ui.error} role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </section>
  );
}

export function AdminRoles({ roles }: { roles: RoleData[] }) {
  return (
    <div className={ui.stack}>
      {roles.map((role) => (
        <RoleCard key={role.role} role={role.role} permissions={role.permissions} />
      ))}
    </div>
  );
}
