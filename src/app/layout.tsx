import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Keurio",
    template: "%s · Keurio",
  },
  description:
    "Keurio is a self-hosted household purchase manager for capturing, comparing, deciding and recording purchases.",
  applicationName: "Keurio",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#2563eb",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
