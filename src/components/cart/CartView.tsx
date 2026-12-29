"use client";

import { CartContents } from "./CartContents";
import { CartEmpty } from "./CartEmpty";
import { CartNotice } from "./CartNotice";
import { useCart } from "./CartUiProvider";
import styles from "./CartView.module.css";

/**
 * /cart ページの中身。useCart()（React の Context）を読むのでクライアントで動く必要がある。
 * サーバーの page.tsx から直接 import されるため、このファイルにも 'use client' を書く。
 */
export function CartView() {
  const { cart, notices } = useCart();
  return (
    <div className={styles.view}>
      <h1 className={styles.heading}>カート</h1>
      <CartNotice notices={notices} />
      {cart.lines.length > 0 ? <CartContents variant="page" /> : <CartEmpty />}
    </div>
  );
}
