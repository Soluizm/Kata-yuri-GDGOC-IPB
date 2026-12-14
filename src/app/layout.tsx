import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BizOrder AI — All-in-One Pre-Order Agent untuk UMKM Makanan Rumahan",
  description:
    "Autonomous Order Classification, Quota Guard & Pre-Order Execution Agent — Tech League 2026 GDGoC IPB University.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
