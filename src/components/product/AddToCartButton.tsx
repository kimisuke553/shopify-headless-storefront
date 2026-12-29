import { Button } from "@/components/ui/Button";
import type { VariantId } from "@/domain/ids";
import type { Addability } from "@/domain/selection";

interface AddToCartButtonProps {
  readonly addability: Addability;
  /** サーバーに追加を頼んでいる最中 */
  readonly pending: boolean;
  readonly onAdd: (variantId: VariantId) => void;
}

/** 「カートに追加」。追加できないとき・処理中は無効にする（二重送信を防ぐ） */
export function AddToCartButton({ addability, pending, onAdd }: AddToCartButtonProps) {
  return (
    <Button
      fullWidth
      disabled={!addability.canAdd || pending}
      onClick={() => {
        // canAdd が true のときだけ variantId がある（判別共用体なので型が教えてくれる）
        if (addability.canAdd) onAdd(addability.variantId);
      }}
    >
      {pending ? "追加中…" : "カートに追加"}
    </Button>
  );
}
