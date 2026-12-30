import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { unstable_rethrow } from "next/navigation";
import type { ReactNode } from "react";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { CartUiProvider } from "@/components/cart/CartUiProvider";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { NoticeBar } from "@/components/layout/NoticeBar";
import { EMPTY_CART, type Cart } from "@/domain/cart";
import { toAppError } from "@/server/app-error";
import { getCart } from "@/server/cart";
import "./globals.css";

// next/font はビルド時にフォントを取り込み、自前のサーバーから配信する（外部への読み込みが増えない）
const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });

export const metadata: Metadata = {
  title: {
    default: "MONO & CO.",
    template: "%s | MONO & CO.",
  },
  description: "ミニマルでユニセックスなアパレルと雑貨のお店（学習用のヘッドレスEC）",
  // ポートフォリオ用のデモなので、検索エンジンには登録させない
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    siteName: "MONO & CO.",
    locale: "ja_JP",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
  },
};

/**
 * ヘッダーのバッジ用にカートを読む。
 * ルートレイアウトで起きた例外は error.tsx では受け止められない（error.tsx 自体がこの layout の内側にある）。
 * カートが読めなくてもサイト全体を止めないよう、ここで受け止めて空のカートで表示する。
 */
async function loadInitialCart(): Promise<Cart> {
  try {
    return await getCart();
  } catch (error) {
    // cookies() などは「このページは動的に描く」と Next.js に知らせるために内部の例外を投げる。
    // それまで握りつぶすと Next.js が正しく動かないので、Next.js の内部の例外だけは投げ直す
    unstable_rethrow(error);
    toAppError(error, "layout:getCart");
    return EMPTY_CART;
  }
}

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const initialCart = await loadInitialCart();

  return (
    // data-scroll-behavior：ページ移動のときだけ Next.js に scroll-behavior: smooth を切らせる。
    // 無いと先頭へ戻る動きが途中で打ち切られ、移動先のページがヘッダーに隠れた位置から始まる
    <html lang="ja" className={inter.variable} data-scroll-behavior="smooth">
      <body>
        {/* children（各ページ）は「スロット」として渡すので、ページの中身はサーバーのまま描かれる */}
        <CartUiProvider initialCart={initialCart}>
          <a href="#main" className="skip-link">
            本文へスキップ
          </a>
          <NoticeBar />
          <Header />
          <main id="main" className="site-main">
            {children}
          </main>
          <Footer />
          <CartDrawer />
        </CartUiProvider>
      </body>
    </html>
  );
}
