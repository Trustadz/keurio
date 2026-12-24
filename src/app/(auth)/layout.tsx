import { Logo } from "@/components/Logo";
import styles from "./auth.module.css";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className={styles.shell}>
      <div className={styles.panelWrap}>
        <section className={styles.brand} aria-label="About Keurio">
          <Logo large tagline />
          <p className={styles.brandCopy}>
            A shared household board for purchase intentions, research, price context and the
            records that follow a decision.
          </p>
          <ul className={styles.brandList}>
            <li>Capture a thought before it disappears.</li>
            <li>Keep research and price history together.</li>
            <li>Let people and agents contribute without taking over decisions.</li>
          </ul>
        </section>
        <section className={styles.card}>{children}</section>
      </div>
    </main>
  );
}
