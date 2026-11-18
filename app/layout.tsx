import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "SpendThrift — Credit card churning for Canadians",
    template: "%s · SpendThrift",
  },
  description:
    "Track Canadian credit card welcome bonuses, minimum spend deadlines, annual fees and points — and find the next card you're eligible for.",
};

export const viewport: Viewport = {
  themeColor: "#06140f",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-CA">
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
