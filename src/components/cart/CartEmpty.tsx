import Link from "next/link";
import styles from "./CartEmpty.module.css";

interface CartEmptyProps {
  /** ドロワーの中で使うとき、リンクを押したらドロワーを閉じる */
  readonly onNavigate?: () => void;
}

/** 空のカート。「購入に進む」は出さない */
export function CartEmpty({ onNavigate }: CartEmptyProps) {
  return (
    <div className={styles.empty}>
      <p className={styles.message}>カートは空です</p>
      <Link href="/products" className={styles.link} onClick={onNavigate}>
        商品を見る
      </Link>
    </div>
  );
}
