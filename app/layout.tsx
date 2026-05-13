import type { Metadata } from "next";
import { Antonio } from "next/font/google";
import "./globals.css";

const antonio = Antonio({
  subsets: ["latin"],
  variable: "--font-antonio",
  display: "swap"
});

export const metadata: Metadata = {
  title: "Selective Forgetting",
  description: "A multi-screen ritual for reconstructing and deleting memory."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html className={antonio.variable} lang="en">
      <body>{children}</body>
    </html>
  );
}
