"use client";

import { useEffect } from "react";
import Link from "next/link";
import ui from "@/styles/ui.module.css";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className={ui.pageNarrow}>
      <div className={`${ui.empty}`} style={{ marginTop: "4rem" }}>
        <p className={ui.eyebrow}>Something went wrong</p>
        <h1 className={ui.pageTitle}>Keurio could not show this page</h1>
        <p className={ui.emptyText}>
          Try again. If it keeps happening, check the server logs; no private data is shown here.
        </p>
        <div className={ui.cluster} style={{ justifyContent: "center", marginTop: "1rem" }}>
          <button type="button" className={`${ui.button} ${ui.buttonPrimary}`} onClick={reset}>
            Try again
          </button>
          <Link href="/projects" className={`${ui.button} ${ui.buttonSecondary}`}>
            Projects
          </Link>
        </div>
      </div>
    </main>
  );
}
