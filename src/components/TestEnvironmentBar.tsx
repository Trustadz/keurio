"use client";

import { usePathname } from "next/navigation";
import styles from "./test-environment.module.css";

export function TestEnvironmentBar({ currentRole }: { currentRole: "admin" | "user" }) {
  const pathname = usePathname();
  const switchTo = currentRole === "admin" ? "member" : "admin";
  const label = switchTo === "member" ? "Switch to non-admin member" : "Switch to admin";
  const next = encodeURIComponent(pathname || "/projects");

  return (
    <div className={styles.bar} role="status">
      <span className={styles.badge}>TEST ENVIRONMENT</span>
      <span>
        Auto sign-in is enabled for manual testing. Do not use with real data or expose this
        instance beyond the LAN.
      </span>
      <a
        className={styles.link}
        href={`/api/auth/test-login?as=${switchTo}&next=${next}`}
      >
        {label}
      </a>
    </div>
  );
}
