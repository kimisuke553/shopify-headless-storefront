import { Skeleton } from "@/components/ui/Skeleton";
import styles from "./loading.module.css";

/** 一覧の読み込み中に出すスケルトン（Suspense の fallback として Next.js が使う） */
export default function ProductsLoading() {
  return (
    <div role="status" aria-label="商品を読み込んでいます">
      <Skeleton height="2rem" width="40%" />
      <div className={styles.grid}>
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className={styles.card}>
            <Skeleton aspectRatio="4 / 5" />
            <Skeleton height="1rem" width="80%" />
            <Skeleton height="1rem" width="40%" />
          </div>
        ))}
      </div>
    </div>
  );
}
