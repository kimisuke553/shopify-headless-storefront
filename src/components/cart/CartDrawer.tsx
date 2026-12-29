"use client";

import { useEffect, useRef } from "react";
import { CartContents } from "./CartContents";
import { CartEmpty } from "./CartEmpty";
import { CartNotice } from "./CartNotice";
import { CartAnnouncer, useCart } from "./CartUiProvider";
import styles from "./CartDrawer.module.css";
import { useFocusHeadingAfterRemoval } from "./useFocusHeadingAfterRemoval";

/**
 * 画面の右から開くカート。ブラウザ標準の <dialog> を showModal() で開く。
 * showModal() に任せられること：フォーカスを中へ移す・背景を操作できなくする・Esc で閉じる・
 * 閉じたら開く前にフォーカスがあったボタンへ戻す。背景のスクロール停止は globals.css の :has(dialog[open])。
 *
 * ただし「カートに追加」から開いたときは、そのボタンが処理中に無効（disabled）になっていて、
 * ブラウザが戻す先を失う（フォーカスがページの先頭に落ちる）。そのときだけヘッダーのカートボタンへ戻す。
 */
export function CartDrawer() {
  const { cart, notices, isOpen, closeCart, cartButtonRef } = useCart();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useFocusHeadingAfterRemoval(headingRef, cart.lines.length, isOpen);

  // React の state（isOpen）と、ブラウザの <dialog> の開閉をそろえる
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      className={styles.drawer}
      aria-labelledby="cart-drawer-heading"
      // Esc や dialog.close() で閉じたとき、React の state も「閉じた」にする
      onClose={(event) => {
        closeCart();
        // 戻す先が無いとき、この時点のフォーカスは body か、閉じたドロワーの中に残ったまま（直後に外れる）
        const focused = document.activeElement;
        if (
          focused === null ||
          focused === document.body ||
          event.currentTarget.contains(focused)
        ) {
          cartButtonRef.current?.focus();
        }
      }}
      // 背景（::backdrop）をクリックしたときは dialog 自身がクリックされたことになる
      onClick={(event) => {
        if (event.target === event.currentTarget) closeCart();
      }}
    >
      <div className={styles.inner}>
        <div className={styles.header}>
          <h2 ref={headingRef} id="cart-drawer-heading" className={styles.heading}>
            カート（{cart.totalQuantity}点）
          </h2>
          <button
            type="button"
            className={styles.close}
            onClick={closeCart}
            aria-label="カートを閉じる"
          >
            ×
          </button>
        </div>
        <div className={styles.body}>
          {/* ドロワーの中で数量を変えたときの読み上げは、ここ（ドロワーの内側）の枠で伝える */}
          {isOpen ? <CartAnnouncer /> : null}
          <CartNotice notices={notices} />
          {cart.lines.length > 0 ? (
            <CartContents variant="drawer" />
          ) : (
            <CartEmpty onNavigate={closeCart} />
          )}
        </div>
      </div>
    </dialog>
  );
}
