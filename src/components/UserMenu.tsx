"use client";

import Link from "next/link";
import { LogOut, UserRound } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { authClient } from "./auth-client";
import { ThemeSwitcher } from "./ThemeSwitcher";
import styles from "./user-menu.module.css";

export function UserMenu({
  name,
  email,
  role,
}: {
  name: string;
  email: string;
  role: "user" | "admin";
}) {
  const router = useRouter();
  const pathname = usePathname();
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (detailsRef.current) detailsRef.current.open = false;
  }, [pathname]);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.slice(0, 1))
    .slice(0, 2)
    .join("")
    .toUpperCase();

  async function signOut() {
    setSigningOut(true);
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <details ref={detailsRef} className={styles.menu}>
      <summary className={styles.trigger} aria-label={`Profile menu for ${name}`}>
        <span className={styles.avatar} aria-hidden="true">
          {initials || "?"}
        </span>
        <span className={styles.identity}>
          <span className={styles.name}>{name}</span>
          <span className={styles.role}>{role === "admin" ? "Administrator" : "Member"}</span>
        </span>
      </summary>
      <div className={styles.dropdown}>
        <div className={styles.profile}>
          <strong>{name}</strong>
          <span className={styles.email}>{email}</span>
          <span className={styles.role}>{role === "admin" ? "Administrator" : "Member"}</span>
        </div>
        <Link href="/settings" className={styles.item}>
          <UserRound size={16} aria-hidden="true" /> Profile settings
        </Link>
        <div className={styles.themeRow}>
          <span className={styles.sectionLabel}>Theme</span>
          <ThemeSwitcher />
        </div>
        <button
          type="button"
          className={`${styles.item} ${styles.signOut}`}
          onClick={() => void signOut()}
          disabled={signingOut}
        >
          <LogOut size={16} aria-hidden="true" />
          {signingOut ? "Signing out" : "Sign out"}
        </button>
      </div>
    </details>
  );
}
