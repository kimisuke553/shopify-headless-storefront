import { useState, useTransition } from "react";
import { beginCheckout } from "@/app/actions/cart";
import { Button } from "@/components/ui/Button";
import styles from "./CheckoutButton.module.css";

interface CheckoutButtonProps {
  /** カートの操作中など、押せないとき */
  readonly disabled: boolean;
}

/**
 * 「購入に進む」。URL は自分で組み立てず、サーバーが最新のカートから取り直して検証したものだけを使う。
 * 成功したら同じタブで Shopify のチェックアウトへ移る。
 */
export function CheckoutButton({ disabled }: CheckoutButtonProps) {
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function handleClick() {
    setErrorMessage(null);
    startTransition(async () => {
      const result = await beginCheckout();
      if (result.ok) {
        // 外部サイトへの移動なので next/navigation ではなくブラウザの遷移を使う
        window.location.assign(result.data.url);
      } else {
        setErrorMessage(result.error.userMessage);
      }
    });
  }

  return (
    <div className={styles.wrapper}>
      <Button fullWidth disabled={disabled || isPending} onClick={handleClick}>
        {isPending ? "移動中…" : "購入に進む"}
      </Button>
      {errorMessage !== null ? (
        <p className={styles.error} role="alert">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
