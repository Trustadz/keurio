import Link from "next/link";
import ui from "@/styles/ui.module.css";

export default function NotFound() {
  return (
    <main className={ui.pageNarrow}>
      <div className={ui.empty} style={{ marginTop: "4rem" }}>
        <h1 className={ui.pageTitle}>That page is not here</h1>
        <div className={ui.cluster} style={{ justifyContent: "center", marginTop: "1rem" }}>
          <Link href="/projects" className={`${ui.button} ${ui.buttonPrimary}`}>
            Back to projects
          </Link>
        </div>
      </div>
    </main>
  );
}
