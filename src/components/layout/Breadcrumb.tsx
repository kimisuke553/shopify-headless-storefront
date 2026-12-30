import Link from "next/link";
import styles from "./Breadcrumb.module.css";

interface BreadcrumbProps {
  /** 上の階層から順に渡す。いま見ているページは current に渡す */
  readonly parents: readonly { readonly href: string; readonly label: string }[];
  readonly current: string;
}

/** パンくず（HOME / FEATURES / …）。区切りの「/」は CSS で出し、読み上げの対象にしない */
export function Breadcrumb({ parents, current }: BreadcrumbProps) {
  return (
    <nav aria-label="パンくず">
      <ol role="list" className={styles.list}>
        {parents.map((parent) => (
          <li key={parent.href} className={styles.item}>
            <Link href={parent.href} className={styles.link}>
              {parent.label}
            </Link>
          </li>
        ))}
        <li className={styles.item}>
          <span aria-current="page">{current}</span>
        </li>
      </ol>
    </nav>
  );
}
