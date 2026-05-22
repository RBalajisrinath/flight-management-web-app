import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Header } from "@/components/layout/header";
import { StoreHydration } from "@/components/providers/store-hydration";
import { InstallBanner } from "@/components/pwa/install-banner";
import { UnregisterDevSw } from "@/components/pwa/unregister-dev-sw";

export const metadata: Metadata = {
  title: "SkyRoute — Flight Management",
  description:
    "Search and book flights, pick seats with live availability, reschedule or cancel trips.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "SkyRoute",
  },
};

export const viewport: Viewport = {
  themeColor: "#0284c7",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <StoreHydration />
        <UnregisterDevSw />
        <Header />
        {children}
        <InstallBanner />
      </body>
    </html>
  );
}
