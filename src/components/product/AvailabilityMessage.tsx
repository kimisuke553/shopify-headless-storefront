import type { Addability } from "@/domain/selection";
import styles from "./AvailabilityMessage.module.css";

interface AvailabilityMessageProps {
  readonly addability: Addability;
}

/**
 * 追加できるか・できない理由の案内。
 * aria-live="polite" なので、選択を変えて文言が変わると読み上げにも伝わる。
 */
export function AvailabilityMessage({ addability }: AvailabilityMessageProps) {
  const tone = addability.canAdd
    ? styles.available
    : addability.reason === "incomplete"
      ? styles.hint
      : styles.unavailable;

  return (
    <p className={`${styles.message} ${tone}`} role="status" aria-live="polite">
      {addability.canAdd ? "在庫あり" : addability.userMessage}
    </p>
  );
}
