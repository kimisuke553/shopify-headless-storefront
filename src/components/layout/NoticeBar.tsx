"use client";

import { useState } from "react";
import styles from "./NoticeBar.module.css";

/** 全ページ共通の上部お知らせバー（イエロー背景・黒文字）。閉じるボタンで隠せる */
export function NoticeBar() {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  return (
    <aside className={styles.bar} aria-label="お知らせ">
      <p className={styles.text}>PORTFOLIO DEMO — 実際の課金は発生しません（全品テスト商品）</p>
      <button
        type="button"
        className={styles.close}
        onClick={() => setDismissed(true)}
        aria-label="お知らせを閉じる"
      >
        <span aria-hidden="true">×</span>
      </button>
    </aside>
  );
}
