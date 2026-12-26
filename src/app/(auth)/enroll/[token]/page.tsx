import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { validateEnrollmentTokenForPage } from "@/application/identity";
import { getSessionUser } from "@/composition/session";
import styles from "../../auth.module.css";
import { EnrollForm } from "./EnrollForm";

export const metadata: Metadata = {
  title: "Set up your passkey",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function EnrollPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const enrollment = await validateEnrollmentTokenForPage(token);

  if (!enrollment) {
    return (
      <div>
        <h1 className={styles.heading}>Enrollment link unavailable</h1>
        <p className={styles.lede}>This link is invalid, expired, or has already been used.</p>
        <Link href="/login" className={styles.finePrint}>
          Go to sign in
        </Link>
      </div>
    );
  }

  const existing = await getSessionUser(await headers());
  if (existing) {
    return (
      <div>
        <h1 className={styles.heading}>Sign out first</h1>
        <p className={styles.lede}>Signed in as {existing.name}.</p>
        <Link href="/login" className={styles.finePrint}>
          Go to sign in
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className={styles.heading}>Set up your passkey</h1>
      <p className={styles.lede}>
        {enrollment.userName} · {enrollment.userEmail}
      </p>
      <EnrollForm token={token} />
    </div>
  );
}
