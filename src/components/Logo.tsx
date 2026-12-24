import Image from "next/image";
import styles from "./logo.module.css";

export function Logo({ large = false, tagline = false }: { large?: boolean; tagline?: boolean }) {
  return (
    <span className={styles.logo}>
      <Image
        src="/keurio-mark.svg"
        alt=""
        width={large ? 64 : 44}
        height={large ? 64 : 44}
        priority
        unoptimized
        className={large ? `${styles.mark} ${styles.largeMark}` : styles.mark}
      />
      <span className={styles.text}>
        <span className={large ? `${styles.wordmark} ${styles.largeWordmark}` : styles.wordmark}>
          Keurio
        </span>
        {tagline ? <span className={styles.tagline}>Capture. Compare. Decide.</span> : null}
      </span>
    </span>
  );
}
