
import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Geist, Geist_Mono } from "next/font/google";

import "bootstrap/dist/css/bootstrap.min.css";
import "./globals.css";

import Sidebar from "@/components/Sidebar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "StadiumHub",
    template: "%s | StadiumHub",
  },
  description:
    "System sprzedaży i zarządzania biletami na mecze piłki nożnej",
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html
      lang="pl"
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <body>
        <div className="stadium-layout">
          <Suspense fallback={null}>
            <Sidebar />
          </Suspense>

          <div className="stadium-content">
            <header className="stadium-header">
              <span className="fw-semibold">
                Panel administracyjny
              </span>

              <span className="text-secondary small">
                StadiumHub
              </span>
            </header>

            <main
              id="main-content"
              className="stadium-main"
            >
              {children}
            </main>

            <footer className="stadium-footer">
              StadiumHub — System zarządzania biletami
            </footer>
          </div>
        </div>
      </body>
    </html>
  );
}
