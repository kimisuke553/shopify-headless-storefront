"use client";

import { useState, useTransition } from "react";
import { addToCart } from "@/app/actions/cart";
import { useCart } from "@/components/cart/CartUiProvider";
import type { VariantId } from "@/domain/ids";
import type { Product } from "@/domain/product";
import type { SubmitState } from "@/domain/result";
import {
  getOptionChoiceGroups,
  initialSelection,
  resolveSelection,
  selectOption,
  toAddability,
  type Selection,
} from "@/domain/selection";
import { AddToCartButton } from "./AddToCartButton";
import { AvailabilityMessage } from "./AvailabilityMessage";
import styles from "./ProductPurchasePanel.module.css";
import { VariantSelector } from "./VariantSelector";

interface ProductPurchasePanelProps {
  readonly product: Product;
}

/**
 * 商品詳細の「選んで、カートに入れる」部分（クライアント境界の入口）。
 * 選択状態だけを useState で持ち、在庫や追加可否の計算は domain/selection.ts の関数に任せる。
 */
export function ProductPurchasePanel({ product }: ProductPurchasePanelProps) {
  // 関数を渡すと、初回の描画のときだけ initialSelection が呼ばれる
  const [selection, setSelection] = useState<Selection>(() => initialSelection(product));
  const [isPending, startTransition] = useTransition();
  const [submitState, setSubmitState] = useState<SubmitState>({ status: "idle" });
  const { applyCart, openCart, announce } = useCart();

  const groups = getOptionChoiceGroups(product, selection);
  const addability = toAddability(resolveSelection(product, selection));

  function handleSelect(name: string, value: string) {
    setSelection((current) => selectOption(current, name, value));
    setSubmitState({ status: "idle" });
  }

  function handleAdd(variantId: VariantId) {
    setSubmitState({ status: "submitting" });
    // Server Action の完了を待つ間、isPending が true になる（ボタンを無効にして二重送信を防ぐ）
    startTransition(async () => {
      const result = await addToCart({ variantId });
      if (result.ok) {
        setSubmitState({ status: "idle" });
        applyCart(result.data.cart, result.data.notices);
        // 知らせ（在庫切れで追加できなかった等）があるときは「追加しました」と言わず、CartNotice の読み上げに任せる
        announce(result.data.notices.length > 0 ? "" : `${product.title} をカートに追加しました`);
        openCart();
      } else {
        setSubmitState({ status: "error", error: result.error });
      }
    });
  }

  return (
    <div className={styles.panel}>
      <VariantSelector groups={groups} onSelect={handleSelect} disabled={isPending} />
      <AvailabilityMessage addability={addability} />
      <AddToCartButton addability={addability} pending={isPending} onAdd={handleAdd} />
      {submitState.status === "error" ? (
        <p className={styles.error} role="alert">
          {submitState.error.userMessage}
        </p>
      ) : null}
    </div>
  );
}
