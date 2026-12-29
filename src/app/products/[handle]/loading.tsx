import { Skeleton } from "@/components/ui/Skeleton";
import styles from "./loading.module.css";

/** 商品詳細の読み込み中に出すスケルトン */
export default function ProductLoading() {
  return (
    <div className={styles.layout} role="status" aria-label="商品を読み込んでいます">
      <Skeleton aspectRatio="4 / 5" />
      <div className={styles.info}>
        <Skeleton height="2rem" width="70%" />
        <Skeleton height="1.5rem" width="30%" />
        <Skeleton height="6rem" />
        <Skeleton height="3rem" />
      </div>
    </div>
  );
}
