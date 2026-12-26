"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { navItems } from "./nav-items";
import styles from "./nav.module.css";

export function MainNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main navigation" className={styles.nav}>
      {navItems.map((item) => {
        const Icon = item.icon;
        const active =
          pathname === item.href ||
          (item.href === "/projects" && pathname.startsWith("/projects/")) ||
          (item.href === "/settings" && pathname.startsWith("/settings/"));
        return (
          <Link
            key={item.href}
            href={item.href}
            className={active ? `${styles.link} ${styles.active}` : styles.link}
            aria-current={active ? "page" : undefined}
          >
            <Icon size={16} aria-hidden="true" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
