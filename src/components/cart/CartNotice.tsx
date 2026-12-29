import type { CartNotice as CartNoticeData } from "@/domain/cart";
import styles from "./CartNotice.module.css";

interface CartNoticeProps {
  readonly notices: readonly CartNoticeData[];
}

/**
 * Shopify が在庫の都合で数量を変えた・追加できなかった、などの知らせ（エラーではない）。
 * 中身が空でも枠（aria-live）は置いておく。後から文字が入ったときに読み上げられるようにするため。
 */
export function CartNotice({ notices }: CartNoticeProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={notices.length > 0 ? styles.notice : undefined}
    >
      {notices.length > 0 ? (
        <ul className={styles.list}>
          {notices.map((notice, index) => (
            <li key={`${notice.code}-${notice.targetLineId ?? "cart"}-${index}`}>
              {notice.message}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
