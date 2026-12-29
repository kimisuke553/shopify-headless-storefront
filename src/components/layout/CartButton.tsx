"use client";

import { useCart } from "@/components/cart/CartUiProvider";
import styles from "./CartButton.module.css";

/** ヘッダーのカートボタン（クライアント境界の入口）。件数バッジは 0 のとき出さない */
export function CartButton() {
  const { cart, openCart, cartButtonRef } = useCart();
  const count = cart.totalQuantity;

  return (
    <button
      ref={cartButtonRef}
      type="button"
      className={styles.button}
      onClick={openCart}
      aria-haspopup="dialog"
      aria-label={`カートを開く（${count}点）`}
    >
      <svg
        className={styles.icon}
        viewBox="0 0 24 24"
        width="24"
        height="24"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M6 7h12l-1 13H7L6 7Zm3 0V6a3 3 0 0 1 6 0v1"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
      {count > 0 ? (
        <span className={styles.badge} aria-hidden="true">
          {count}
        </span>
      ) : null}
    </button>
  );
}
