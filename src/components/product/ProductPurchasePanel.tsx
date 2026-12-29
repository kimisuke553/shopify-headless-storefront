"use client";

import { useState } from "react";
import type { Product } from "@/domain/product";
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

  const groups = getOptionChoiceGroups(product, selection);
  const addability = toAddability(resolveSelection(product, selection));

  function handleSelect(name: string, value: string) {
    setSelection((current) => selectOption(current, name, value));
  }

  return (
    <div className={styles.panel}>
      <VariantSelector groups={groups} onSelect={handleSelect} />
      <AvailabilityMessage addability={addability} />
      <AddToCartButton
        addability={addability}
        pending={false}
        onAdd={() => {
          // Step 6 で、Server Action の addToCart に接続する
        }}
      />
    </div>
  );
}
