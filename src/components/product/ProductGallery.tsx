"use client";

import Image from "next/image";
import { useState } from "react";
import type { ProductImage } from "@/domain/product";
import styles from "./ProductGallery.module.css";

interface ProductGalleryProps {
  readonly images: readonly ProductImage[];
  readonly title: string;
}

/**
 * メイン画像＋サムネイルの切り替え（クライアント境界の入口）。
 * 「いま何枚目を見ているか」はブラウザの中だけの状態なので useState で持つ。
 */
export function ProductGallery({ images, title }: ProductGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const active = images[activeIndex] ?? images[0];

  if (active === undefined) {
    return (
      <div className={styles.main}>
        <span className={styles.noImage}>画像なし</span>
      </div>
    );
  }

  return (
    <div className={styles.gallery}>
      <div className={styles.main}>
        <Image
          src={active.url}
          alt={active.alt}
          fill
          sizes="(min-width: 768px) 50vw, 100vw"
          preload={activeIndex === 0}
          className={styles.image}
        />
      </div>
      {images.length > 1 ? (
        <ul role="list" className={styles.thumbs} aria-label={`${title}の画像一覧`}>
          {images.map((image, index) => (
            <li key={`${image.url}-${index}`}>
              <button
                type="button"
                className={styles.thumb}
                aria-label={`画像${index + 1}を表示`}
                aria-pressed={index === activeIndex}
                onClick={() => setActiveIndex(index)}
              >
                <Image src={image.url} alt="" fill sizes="64px" className={styles.image} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
