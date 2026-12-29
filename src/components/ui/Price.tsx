import { formatMoney, type Money } from "@/domain/money";
import styles from "./Price.module.css";

interface PriceProps {
  readonly money: Money;
  readonly size?: "md" | "lg";
}

/** ¥3,800（税込）の表示。金額の整形は domain の formatMoney に任せる */
export function Price({ money, size = "md" }: PriceProps) {
  return (
    <span className={`${styles.price} ${size === "lg" ? styles.large : ""}`}>
      {formatMoney(money)}
      <span className={styles.tax}>（税込）</span>
    </span>
  );
}
