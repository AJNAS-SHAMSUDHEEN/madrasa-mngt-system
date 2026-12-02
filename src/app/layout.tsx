import type { Metadata, Viewport } from "next";
import "./globals.css";
import FirebaseAnalytics from "@/components/FirebaseAnalytics";

export const viewport: Viewport = {
  themeColor: "#047857",
};

export const metadata: Metadata = {
  title: "Madrasathi — Multi-Institution Madrasa Management SaaS",
  description:
    "Madrasathi is a dedicated multi-institution SaaS platform for Madrasa administration. Simplify daily attendance, fee management, student profiles, and parent access.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Madrasathi",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900 font-sans">
        <FirebaseAnalytics />
        {children}
      </body>
    </html>
  );
}
