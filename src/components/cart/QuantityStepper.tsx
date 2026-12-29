import { canDecrement, canIncrement } from "@/domain/cart";
import styles from "./QuantityStepper.module.css";

interface QuantityStepperProps {
  readonly value: number;
  /** 読み上げ用。どの商品の数量か（例: "オーガニックコットン Tシャツ ブラック / M"） */
  readonly label: string;
  /** 処理中は両方のボタンを無効にする */
  readonly disabled: boolean;
  readonly onChange: (next: number) => void;
}

/**
 * 数量の −／＋。端（1 と 10）で押せなくするルールは domain の canDecrement / canIncrement に任せる。
 * ここでは「押せるか」を聞いて描くだけ。
 */
export function QuantityStepper({ value, label, disabled, onChange }: QuantityStepperProps) {
  return (
    <div className={styles.stepper} role="group" aria-label={`${label} の数量`}>
      <button
        type="button"
        className={styles.button}
        aria-label="数量を1つ減らす"
        disabled={disabled || !canDecrement(value)}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <span className={styles.value} aria-label={`数量 ${value}`}>
        {value}
      </span>
      <button
        type="button"
        className={styles.button}
        aria-label="数量を1つ増やす"
        disabled={disabled || !canIncrement(value)}
        onClick={() => onChange(value + 1)}
      >
        ＋
      </button>
    </div>
  );
}
