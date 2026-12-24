import Link from "next/link";
import ui from "@/styles/ui.module.css";

export default function NotFound() {
  return (
    <main className={ui.pageNarrow}>
      <div className={ui.empty} style={{ marginTop: "4rem" }}>
        <p className={ui.eyebrow}>404</p>
        <h1 className={ui.pageTitle}>That page is not here</h1>
        <p className={ui.emptyText}>
          It may have been archived, or you may not have access to the project it belongs to.
          Keurio does not reveal private projects.
        </p>
        <div className={ui.cluster} style={{ justifyContent: "center", marginTop: "1rem" }}>
          <Link href="/projects" className={`${ui.button} ${ui.buttonPrimary}`}>
            Back to projects
          </Link>
        </div>
      </div>
    </main>
  );
}
