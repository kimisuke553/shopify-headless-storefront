import type { ReactNode } from "react";
import styles from "./VisuallyHidden.module.css";

/** 画面には見せず、読み上げ（スクリーンリーダー）にだけ伝える文字 */
export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className={styles.hidden}>{children}</span>;
}
