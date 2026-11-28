import type { Metadata, Viewport } from "next";
import "./globals.css";
import Header from "@/components/Header";

export const metadata: Metadata = {
  title: "DailyDash — Kelakam groceries & food delivery",
  description: "Order from your local supermarket and restaurant in Kelakam, delivered fast.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = { themeColor: "#0d7a4b", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Header />
        <main className="container page">{children}</main>
      </body>
    </html>
  );
}
