import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/composition/session";
import { Logo } from "@/components/Logo";
import { MainNav } from "@/components/MainNav";
import { UserMenu } from "@/components/UserMenu";
import styles from "./layout.module.css";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser(await headers());
  if (!user) redirect("/login");

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link href="/projects" className={styles.brand} aria-label="Keurio projects">
            <Logo />
          </Link>
          <div className={styles.navWrap}>
            <MainNav />
          </div>
          <UserMenu name={user.name} role={user.role} />
        </div>
      </header>
      {children}
    </div>
  );
}
