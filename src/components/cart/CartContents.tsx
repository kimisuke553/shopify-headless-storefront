import Link from "next/link";
import { useState, useTransition } from "react";
import { removeCartLine, updateCartLineQuantity } from "@/app/actions/cart";
import type { CartLine, CartMutationPayload } from "@/domain/cart";
import type { ActionResult } from "@/domain/result";
import { Price } from "@/components/ui/Price";
import { CartLineItem } from "./CartLineItem";
import { CheckoutButton } from "./CheckoutButton";
import { useCart } from "./CartUiProvider";
import styles from "./CartContents.module.css";

interface CartContentsProps {
  /** ドロワーとページで同じ表示を使う。ドロワーではリンクを押したら閉じる */
  readonly variant: "page" | "drawer";
}

/** カートの中身（行一覧・合計・購入に進む・買い物を続ける）。ドロワーと /cart で共通 */
export function CartContents({ variant }: CartContentsProps) {
  const { cart, applyCart, announce, closeCart } = useCart();
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const onNavigate = variant === "drawer" ? closeCart : undefined;

  /** Server Action を呼び、成功なら返ってきた最新のカートで画面を置き換える */
  function run(action: () => Promise<ActionResult<CartMutationPayload>>, doneMessage: string) {
    setErrorMessage(null);
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        applyCart(result.data.cart, result.data.notices);
        // 知らせ（数量が調整された等）があるときは完了の文言を言わず、CartNotice の読み上げに任せる
        announce(result.data.notices.length > 0 ? "" : doneMessage);
      } else {
        setErrorMessage(result.error.userMessage);
      }
    });
  }

  function handleQuantityChange(line: CartLine, quantity: number) {
    run(
      () => updateCartLineQuantity({ lineId: line.id, quantity }),
      `${line.title} の数量を ${quantity} にしました`,
    );
  }

  function handleRemove(line: CartLine) {
    run(() => removeCartLine({ lineId: line.id }), `${line.title} をカートから削除しました`);
  }

  return (
    <div className={styles.contents} aria-busy={isPending}>
      <ul className={styles.lines}>
        {cart.lines.map((line) => (
          <CartLineItem
            key={line.id}
            line={line}
            pending={isPending}
            onQuantityChange={handleQuantityChange}
            onRemove={handleRemove}
            onNavigate={onNavigate}
          />
        ))}
      </ul>

      {errorMessage !== null ? (
        <p className={styles.error} role="alert">
          {errorMessage}
        </p>
      ) : null}

      <dl className={styles.summary}>
        <div className={styles.row}>
          <dt>合計点数</dt>
          <dd>{cart.totalQuantity}点</dd>
        </div>
        <div className={styles.row}>
          <dt>小計</dt>
          <dd>
            <Price money={cart.subtotal} size="lg" />
          </dd>
        </div>
      </dl>
      <p className={styles.note}>送料・決済方法は購入手続きの画面で確認できます。</p>

      <CheckoutButton disabled={isPending} />
      <p className={styles.demoNote}>※デモストアのため実際の課金は発生しません（テスト決済）</p>
      <Link href="/products" className={styles.continue} onClick={onNavigate}>
        買い物を続ける
      </Link>
    </div>
  );
}
