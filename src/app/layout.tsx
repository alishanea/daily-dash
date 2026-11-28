import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: "DailyDash: Groceries & Food Delivered",
  description:
    "Order groceries and freshly cooked food from Day2Day Supermarket and Maakku's Grillex. Shop prices, easy ordering and cash on delivery.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "DailyDash", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#0E6B3B", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
