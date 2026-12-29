import type { ReactNode } from "react";
import styles from "./Badge.module.css";

interface BadgeProps {
  readonly children: ReactNode;
  /** inverse = 黒地に白文字（SOLD OUT など目立たせたいとき） */
  readonly tone?: "neutral" | "inverse";
}

export function Badge({ children, tone = "neutral" }: BadgeProps) {
  return <span className={`${styles.badge} ${styles[tone]}`}>{children}</span>;
}
