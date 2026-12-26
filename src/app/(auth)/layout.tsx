import { Logo } from "@/components/Logo";
import styles from "./auth.module.css";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className={styles.shell}>
      <div className={styles.panelWrap}>
        <section className={styles.brand} aria-label="About Keari">
          <Logo large />
        </section>
        <section className={styles.card}>{children}</section>
      </div>
    </main>
  );
}
