import { useEffect, useRef } from "react";
import styles from "./RemoveLineButton.module.css";

interface RemoveLineButtonProps {
  /** 読み上げ用。どの商品を削除するか */
  readonly label: string;
  readonly disabled: boolean;
  readonly onRemove: () => void;
}

/**
 * 行の削除。見た目は「削除」だけだが、読み上げでは商品名まで伝える。
 * 処理中は無効になってフォーカスが外れるので、失敗して行が残ったときはこのボタンへ戻す
 * （成功して行が消えたときは useFocusHeadingAfterRemoval が見出しへ移す）。
 */
export function RemoveLineButton({ label, disabled, onRemove }: RemoveLineButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const pressedRef = useRef(false);

  useEffect(() => {
    if (disabled || !pressedRef.current) return;
    pressedRef.current = false;
    // 処理中に利用者が別の場所へ移っていたら、フォーカスを奪わない
    if (document.activeElement !== null && document.activeElement !== document.body) return;
    buttonRef.current?.focus();
  }, [disabled]);

  return (
    <button
      ref={buttonRef}
      type="button"
      className={styles.button}
      aria-label={`${label} をカートから削除`}
      disabled={disabled}
      onClick={() => {
        pressedRef.current = true;
        onRemove();
      }}
    >
      削除
    </button>
  );
}
