import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "@/platform/env";
import { getSessionUser } from "@/composition/session";
import { Logo } from "@/components/Logo";
import { MainNav } from "@/components/MainNav";
import { MobileNav } from "@/components/MobileNav";
import { TestEnvironmentBar } from "@/components/TestEnvironmentBar";
import { UserMenu } from "@/components/UserMenu";
import styles from "./layout.module.css";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser(await headers());
  if (!user) {
    if (env.testEnvironment) {
      redirect("/api/auth/test-login?as=admin&next=/projects");
    }
    redirect("/login");
  }

  return (
    <div className={styles.shell}>
      {env.testEnvironment ? <TestEnvironmentBar currentRole={user.role} /> : null}
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link href="/projects" className={styles.brand} aria-label="Keari projects">
            <Logo />
          </Link>
          <div className={styles.navWrap}>
            <MainNav />
          </div>
          <UserMenu name={user.name} email={user.email} role={user.role} />
        </div>
      </header>
      {children}
      <MobileNav />
    </div>
  );
}
