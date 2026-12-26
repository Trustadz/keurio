import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, KeyRound, Server } from "lucide-react";
import { actorFromUser } from "@/application/actor";
import { getInstanceInfo, listPasskeys } from "@/application/identity";
import { getSessionUser } from "@/composition/session";
import { InlineText } from "@/components/InlineText";
import { PasskeyManager } from "@/components/PasskeyManager";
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
          <h1 className={ui.pageTitle}>Settings</h1>
        </div>
      </header>

      <div className={ui.stack}>
        <section className={ui.panel}>
          <div className={ui.panelPad}>
            <div className={ui.panelHeader}>
              <div>
                <h2 className={ui.panelTitle}>Your account</h2>
              </div>
            </div>
            <InlineText
              value={user.name}
              label="display name"
              endpoint="/api/v1/me"
              field="name"
              className={ui.accountName}
            />
          </div>
        </section>

        <section className={ui.panel}>
          <div className={ui.panelPad}>
            <div className={ui.panelHeader}>
              <div>
                <h2 className={ui.panelTitle}>
                  <KeyRound size={17} aria-hidden="true" /> Sign-in methods
                </h2>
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
                    "Not configured"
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
                </div>
                <Link href="/settings/users" className={`${ui.button} ${ui.buttonPrimary}`}>
                  Manage accounts <ChevronRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
