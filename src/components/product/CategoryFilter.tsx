import Link from "next/link";
import { CATEGORY_LABELS, CATEGORY_SLUGS, type CategorySlug } from "@/domain/category";
import styles from "./CategoryFilter.module.css";

interface CategoryFilterProps {
  /** null = すべて */
  readonly current: CategorySlug | null;
}

/**
 * カテゴリの絞り込み。状態は URL（?category=）に持つので、ただのリンクで足りる。
 * JavaScript が無くても動き、リロード・共有・「戻る」で同じ表示に戻れる。
 */
export function CategoryFilter({ current }: CategoryFilterProps) {
  const items: { readonly href: string; readonly label: string; readonly active: boolean }[] = [
    { href: "/products", label: "すべて", active: current === null },
    ...CATEGORY_SLUGS.map((slug) => ({
      href: `/products?category=${slug}`,
      label: CATEGORY_LABELS[slug],
      active: current === slug,
    })),
  ];

  return (
    <nav aria-label="カテゴリ" className={styles.nav}>
      <ul role="list" className={styles.list}>
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className={styles.link}
              aria-current={item.active ? "page" : undefined}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
