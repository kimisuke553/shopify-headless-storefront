import type { Metadata } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import "./globals.css";

// next/font はビルド時にフォントを取り込み、自前のサーバーから配信する（外部への読み込みが増えない）
const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });

export const metadata: Metadata = {
  title: {
    default: "MONO & CO.",
    template: "%s | MONO & CO.",
  },
  description: "ミニマルでユニセックスなアパレルと雑貨のお店（学習用のヘッドレスEC）",
  openGraph: {
    siteName: "MONO & CO.",
    locale: "ja_JP",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
  },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="ja" className={inter.variable}>
      <body>
        <a href="#main" className="skip-link">
          本文へスキップ
        </a>
        <Header />
        <main id="main" className="site-main">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
