import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, KeyRound, Server } from "lucide-react";
import { actorFromUser } from "@/application/actor";
import { getInstanceInfo, listPasskeys } from "@/application/identity";
import { getSessionUser } from "@/composition/session";
import { PasskeyManager } from "@/components/PasskeyManager";
import { ProfileNameForm } from "@/components/ProfileNameForm";
import ui from "@/styles/ui.module.css";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getSessionUser(await headers());
  if (!user) redirect("/login");
  const actor = actorFromUser(user);
  const [passkeys, instance] = await Promise.all([
    listPasskeys(actor, actor.id),
    Promise.resolve(getInstanceInfo()),
  ]);

  return (
    <div className={ui.pageNarrow}>
      <header className={ui.pageHeader}>
        <div>
          <p className={ui.eyebrow}>Account and instance</p>
          <h1 className={ui.pageTitle}>Settings</h1>
          <p className={ui.pageSubtitle}>
            Keurio has no email capability and no email/password login. Passkeys and PocketID are
            the sign-in methods.
          </p>
        </div>
      </header>

      <div className={ui.stack}>
        <section className={ui.panel}>
          <div className={ui.panelPad}>
            <div className={ui.panelHeader}>
              <div>
                <h2 className={ui.panelTitle}>Your account</h2>
                <p className={ui.panelSubtitle}>
                  {user.name} · {user.email} · {user.role === "admin" ? "Administrator" : "Member"}
                </p>
              </div>
            </div>
            <ProfileNameForm initialName={user.name} />
          </div>
        </section>

        <section className={ui.panel}>
          <div className={ui.panelPad}>
            <div className={ui.panelHeader}>
              <div>
                <h2 className={ui.panelTitle}>
                  <KeyRound size={17} aria-hidden="true" /> Sign-in methods
                </h2>
                <p className={ui.panelSubtitle}>
                  Passkeys are registered to this account. PocketID, when configured, signs in
                  through the household identity provider.
                </p>
              </div>
            </div>
            <div className={ui.stack}>
              <PasskeyManager
                passkeys={passkeys.map((passkey) => ({
                  id: passkey.id,
                  name: passkey.name,
                  aaguid: passkey.aaguid,
                  createdAt: passkey.createdAt ? passkey.createdAt.toISOString() : null,
                  deviceType: passkey.deviceType,
                  backedUp: passkey.backedUp,
                }))}
                timeZone={instance.timezone}
              />
              <p className={ui.notice}>
                Lost a passkey? An administrator can generate a single-use enrollment link. For
                full recovery from the server, use{" "}
                <code>npm run keurio -- users enroll --email …</code> inside the app container.
              </p>
            </div>
          </div>
        </section>

        <section className={ui.panel}>
          <div className={ui.panelPad}>
            <div className={ui.panelHeader}>
              <div>
                <h2 className={ui.panelTitle}>
                  <Server size={17} aria-hidden="true" /> Instance
                </h2>
                <p className={ui.panelSubtitle}>
                  The public origin Keurio uses for cookies, passkeys, links and PocketID.
                </p>
              </div>
            </div>
            <dl className={ui.stackTight}>
              <div>
                <dt className={ui.label}>Public URL</dt>
                <dd className={ui.muted}>{instance.appUrl}</dd>
              </div>
              <div>
                <dt className={ui.label}>Hostname</dt>
                <dd className={ui.muted}>{instance.hostname}</dd>
              </div>
              <div>
                <dt className={ui.label}>Display time zone</dt>
                <dd className={ui.muted}>{instance.timezone}</dd>
              </div>
              <div>
                <dt className={ui.label}>Default currency</dt>
                <dd className={ui.muted}>{instance.defaultCurrency}</dd>
              </div>
              <div>
                <dt className={ui.label}>PocketID</dt>
                <dd className={ui.muted}>
                  {instance.oidc ? (
                    <>
                      Configured at {instance.oidc.issuer}. Callback URL:{" "}
                      <code>{instance.oidc.callbackUrl}</code>
                    </>
                  ) : (
                    "Not configured. Passkeys are the only sign-in method until PocketID environment variables are set."
                  )}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {user.role === "admin" ? (
          <section className={ui.panel}>
            <div className={ui.panelPad}>
              <div className={ui.panelHeader}>
                <div>
                  <h2 className={ui.panelTitle}>Administration</h2>
                  <p className={ui.panelSubtitle}>
                    Accounts, app roles and enrollment links. App administration does not grant
                    access to private projects.
                  </p>
                </div>
                <Link href="/settings/users" className={`${ui.button} ${ui.buttonPrimary}`}>
                  Manage accounts <ChevronRight size={16} aria-hidden="true" />
                </Link>
              </div>
              <p className={ui.muted}>
                Keurio needs at least one enabled administrator. The last administrator cannot be
                disabled or demoted through the app.
              </p>
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
