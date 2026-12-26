import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { env } from "@/platform/env";
import { actorFromUser } from "@/application/actor";
import { getResearchDetail } from "@/application/research";
import { getSessionUser } from "@/composition/session";
import { isAppError } from "@/shared/errors";
import { ResearchWorkspace } from "@/components/ResearchWorkspace";
import styles from "../project.module.css";
import ui from "@/styles/ui.module.css";

export const metadata: Metadata = { title: "Research" };
export const dynamic = "force-dynamic";

export default async function ResearchPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const user = await getSessionUser(await headers());
  if (!user) redirect("/login");
  const actor = actorFromUser(user);
  const { projectId } = await params;

  let detail;
  try {
    detail = await getResearchDetail(actor, projectId);
  } catch (error) {
    if (isAppError(error) && (error.code === "not_found" || error.code === "forbidden")) {
      notFound();
    }
    throw error;
  }

  return (
    <div className={ui.page}>
      <Link href={`/projects/${projectId}`} className={styles.backLink}>
        <ArrowLeft size={15} aria-hidden="true" /> {detail.project.title}
      </Link>
      <header className={ui.pageHeader}>
        <h1 className={ui.pageTitle}>Research</h1>
      </header>
      <ResearchWorkspace
        projectId={projectId}
        requirements={detail.requirements}
        products={detail.products}
        specifications={detail.specifications}
        specFields={detail.specFields}
        specEquivalences={detail.specEquivalences}
        reviews={detail.reviews}
        proposals={detail.proposals}
        attention={detail.attention}
        sources={detail.sources}
        timeZone={env.timezone}
        canWrite={detail.permissions["requirement.write"]}
        canQualify={detail.permissions["qualification.write"]}
        canContribute={detail.permissions["research.contribute"]}
        canReview={detail.permissions["research.review"]}
      />
    </div>
  );
}
