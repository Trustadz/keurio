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
      <h1 className={styles.heading}>{info.hasAccounts ? "Welcome back" : "Set up Keari"}</h1>
      {info.hasAccounts ? (
        <LoginForm oidcEnabled={info.oidcEnabled} />
      ) : (
        <pre className={styles.code}>
          {`docker compose exec app npm run keari -- bootstrap --name "Your name" --email you@example.com`}
        </pre>
      )}
    </div>
  );
}
