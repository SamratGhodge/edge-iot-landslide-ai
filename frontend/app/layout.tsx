import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Landslide Command Center",
  description: "Live slope readings, judged by three rule-based agents",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="bg-slate-950 text-slate-100 antialiased">{children}</body>
    </html>
  );
}
