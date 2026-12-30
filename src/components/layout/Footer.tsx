import styles from "./Footer.module.css";

export function Footer() {
  return (
    <footer className={styles.footer}>
      <p className={styles.brand}>MONO &amp; CO.</p>
      <p className={styles.demo}>
        本サイトはポートフォリオ用のデモです。商品の購入・決済はできません（全品テスト商品・テスト決済のみ）。
      </p>
      <p className={styles.note}>© 2026 MONO &amp; CO.（学習用の架空ブランドです）</p>
    </footer>
  );
}
