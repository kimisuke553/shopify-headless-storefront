import styles from "./RemoveLineButton.module.css";

interface RemoveLineButtonProps {
  /** 読み上げ用。どの商品を削除するか */
  readonly label: string;
  readonly disabled: boolean;
  readonly onRemove: () => void;
}

/** 行の削除。見た目は「削除」だけだが、読み上げでは商品名まで伝える */
export function RemoveLineButton({ label, disabled, onRemove }: RemoveLineButtonProps) {
  return (
    <button
      type="button"
      className={styles.button}
      aria-label={`${label} をカートから削除`}
      disabled={disabled}
      onClick={onRemove}
    >
      削除
    </button>
  );
}
