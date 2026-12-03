import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeContext";
import { CrmProvider } from "@/components/CrmContext";
import { AppLayout } from "@/components/AppLayout";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "Solvane CRM — Internal Operations & Client Pipeline",
  description:
    "Solvane Technologies internal CRM for sales pipeline, running projects, team profiles, hours, leaves, and billing.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen antialiased">
        <ThemeProvider>
          <CrmProvider>
            <AppLayout>{children}</AppLayout>
          </CrmProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
