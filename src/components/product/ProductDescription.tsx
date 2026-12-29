import type { SafeHtml } from "@/domain/ids";
import styles from "./ProductDescription.module.css";

interface ProductDescriptionProps {
  /** sanitizeDescription() を通った HTML だけを受け取る（ただの string は渡せない） */
  readonly html: SafeHtml;
}

/**
 * 商品説明の HTML を表示する。
 * このアプリで dangerouslySetInnerHTML を使うのは、ここ1か所だけ。
 */
export function ProductDescription({ html }: ProductDescriptionProps) {
  return <div className={styles.description} dangerouslySetInnerHTML={{ __html: html }} />;
}
