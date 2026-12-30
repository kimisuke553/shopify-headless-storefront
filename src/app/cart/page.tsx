import type { Metadata } from "next";
import { CartView } from "@/components/cart/CartView";

export const metadata: Metadata = {
  title: "カート",
  description: "カートに入れた商品の確認と、購入手続きへの移動",
  // 人ごとに中身が違うページなので、検索結果には出さない（ルートの noindex 設定を引き継ぐ）
  robots: { index: false, follow: false },
};

/**
 * S-04 /cart。中身は layout の CartUiProvider が持っているので、ここは CartView を置くだけ。
 * 直接開いても・リロードしても、layout が Cookie から最新のカートを読み直して初期値にする。
 */
export default function CartPage() {
  return <CartView />;
}
