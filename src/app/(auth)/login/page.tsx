import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "@/platform/env";
import { getPublicInstanceInfo } from "@/application/identity";
import { getSessionUser } from "@/composition/session";
import styles from "../auth.module.css";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const existing = await getSessionUser(await headers());
  if (existing) redirect("/projects");
  if (env.testEnvironment) redirect("/api/auth/test-login?as=admin&next=/projects");
  const info = await getPublicInstanceInfo();

  return (
    <div>
      <h1 className={styles.heading}>{info.hasAccounts ? "Welcome back" : "Set up Keurio"}</h1>
      {info.hasAccounts ? (
        <>
          <p className={styles.lede}>
            Sign in with a passkey on this device, or use PocketID when configured.
          </p>
          <LoginForm oidcEnabled={info.oidcEnabled} />
        </>
      ) : (
        <>
          <p className={styles.lede}>
            Keurio has no accounts yet. Create the first administrator from the server; the
            command prints a single-use link to register your first passkey.
          </p>
          <pre className={styles.code}>
            {`docker compose exec app npm run keurio -- bootstrap --name "Your name" --email you@example.com`}
          </pre>
          <p className={styles.finePrint}>
            Then open the printed link on the device that should hold the passkey. No email or
            password is used. For a development checkout, run{" "}
            <code>npm run keurio -- bootstrap --name &quot;Your name&quot; --email you@example.com</code>.
          </p>
        </>
      )}
    </div>
  );
}
