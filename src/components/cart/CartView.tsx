"use client";

import { useRef } from "react";
import { CartContents } from "./CartContents";
import { CartEmpty } from "./CartEmpty";
import { CartNotice } from "./CartNotice";
import { useCart } from "./CartUiProvider";
import styles from "./CartView.module.css";
import { useFocusHeadingAfterRemoval } from "./useFocusHeadingAfterRemoval";

/**
 * /cart ページの中身。useCart()（React の Context）を読むのでクライアントで動く必要がある。
 * サーバーの page.tsx から直接 import されるため、このファイルにも 'use client' を書く。
 */
export function CartView() {
  const { cart, notices, isOpen } = useCart();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useFocusHeadingAfterRemoval(headingRef, cart.lines.length, !isOpen);

  return (
    <div className={styles.view}>
      <h1 ref={headingRef} className={styles.heading}>
        カート
      </h1>
      <CartNotice notices={notices} />
      {cart.lines.length > 0 ? <CartContents variant="page" /> : <CartEmpty />}
    </div>
  );
}
