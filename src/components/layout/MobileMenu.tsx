"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CATEGORY_LABELS, CATEGORY_SLUGS } from "@/domain/category";
import styles from "./MobileMenu.module.css";

/** スマホ用のハンバーガーメニュー。開いているときだけリンクの一覧を出す（PC では CSS で隠す） */
const LINKS = [
  { href: "/", label: "HOME", description: "トップ" },
  { href: "/products", label: "ITEMS", description: "すべての商品" },
  ...CATEGORY_SLUGS.map((slug) => ({
    href: `/products?category=${slug}`,
    label: slug.toUpperCase(),
    description: CATEGORY_LABELS[slug],
  })),
  { href: "/features", label: "FEATURES", description: "特集" },
  { href: "/#about", label: "ABOUT", description: "このサイトについて" },
];

export function MobileMenu() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  return (
    <div className={styles.menu}>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? "メニューを閉じる" : "メニューを開く"}
        onClick={() => setOpen((current) => !current)}
      >
        <span className={styles.bars} data-open={open ? "true" : undefined} aria-hidden="true" />
      </button>
      {open ? (
        <nav id="mobile-menu" aria-label="メイン" className={styles.panel}>
          <ul role="list" className={styles.list}>
            {LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={styles.link} onClick={() => setOpen(false)}>
                  <span className={styles.linkLabel}>{link.label}</span>
                  <span className={styles.linkDescription}>{link.description}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}
