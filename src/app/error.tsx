"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import styles from "./status-page.module.css";

interface ErrorPageProps {
  /** 投げられた値。内部の情報が入りうるので画面には出さない（詳細はサーバーのログ） */
  readonly error: unknown;
  /** 同じ部分をもう一度取得・描画し直す */
  readonly retry: () => void;
}

/** E-02 エラー：API の障害・通信の失敗（エラーバウンダリは Client Component である必要がある） */
export default function ErrorPage({ retry }: ErrorPageProps) {
  return (
    <div className={styles.status} role="alert">
      {/* error.tsx は Client Component なので metadata を書けない。React 19 では <title> を置けば <head> に入る */}
      <title>エラー | MONO &amp; CO.</title>
      <h1 className={styles.title}>ページを表示できませんでした</h1>
      <p>読み込みに失敗しました。通信状況を確認して、もう一度お試しください。</p>
      <div className={styles.actions}>
        <Button onClick={() => retry()}>もう一度試す</Button>
        <Link href="/" className={styles.link}>
          トップへ戻る
        </Link>
      </div>
    </div>
  );
}
