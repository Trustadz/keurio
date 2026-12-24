"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "./auth-client";
import styles from "./user-menu.module.css";
import ui from "@/styles/ui.module.css";

export function UserMenu({ name, role }: { name: string; role: "user" | "admin" }) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className={styles.menu}>
      <span className={styles.identity}>
        <span className={styles.name}>{name}</span>
        <span className={styles.role}>{role === "admin" ? "Administrator" : "Member"}</span>
      </span>
      <button
        type="button"
        className={`${ui.button} ${ui.buttonSecondary} ${ui.buttonSmall}`}
        onClick={() => void signOut()}
        disabled={signingOut}
      >
        <LogOut size={15} aria-hidden="true" />
        {signingOut ? "Signing out" : "Sign out"}
      </button>
    </div>
  );
}
