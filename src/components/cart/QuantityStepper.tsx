import { useEffect, useRef } from "react";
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
 *
 * 処理中はボタンが無効になり、押したボタンからフォーカスが外れる。キーボードで続けて押せるよう、
 * 処理が終わったら押したボタンへ戻す（端に着いて押せなくなっていたら、もう片方へ）。
 */
export function QuantityStepper({ value, label, disabled, onChange }: QuantityStepperProps) {
  const minusRef = useRef<HTMLButtonElement>(null);
  const plusRef = useRef<HTMLButtonElement>(null);
  const pressedRef = useRef<"minus" | "plus" | null>(null);

  useEffect(() => {
    if (disabled || pressedRef.current === null) return;
    const [pressed, other] =
      pressedRef.current === "minus"
        ? [minusRef.current, plusRef.current]
        : [plusRef.current, minusRef.current];
    pressedRef.current = null;
    // 処理中に利用者が別の場所へ移っていたら、フォーカスを奪わない
    if (document.activeElement !== null && document.activeElement !== document.body) return;
    (pressed?.disabled ? other : pressed)?.focus();
  }, [disabled]);

  function handlePress(button: "minus" | "plus", next: number) {
    pressedRef.current = button;
    onChange(next);
  }

  return (
    <div className={styles.stepper} role="group" aria-label={`${label} の数量`}>
      <button
        ref={minusRef}
        type="button"
        className={styles.button}
        aria-label="数量を1つ減らす"
        disabled={disabled || !canDecrement(value)}
        onClick={() => handlePress("minus", value - 1)}
      >
        −
      </button>
      <span className={styles.value} aria-label={`数量 ${value}`}>
        {value}
      </span>
      <button
        ref={plusRef}
        type="button"
        className={styles.button}
        aria-label="数量を1つ増やす"
        disabled={disabled || !canIncrement(value)}
        onClick={() => handlePress("plus", value + 1)}
      >
        ＋
      </button>
    </div>
  );
}
