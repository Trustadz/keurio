"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Heart, LayoutGrid, Settings } from "lucide-react";
import styles from "./nav.module.css";

const items = [
  { href: "/projects", label: "Projects", icon: LayoutGrid },
  { href: "/wishlist", label: "Wishlist", icon: Heart },
  { href: "/activity", label: "Activity", icon: Activity },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function MainNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main navigation" className={styles.nav}>
      {items.map((item) => {
        const Icon = item.icon;
        const active =
          pathname === item.href ||
          (item.href === "/projects" && pathname.startsWith("/projects/"));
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
