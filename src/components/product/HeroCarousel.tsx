"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type UIEvent } from "react";
import { resolveProductImage } from "@/domain/product-image";
import type { ProductSummary } from "@/domain/product";
import styles from "./HeroCarousel.module.css";

/**
 * ヒーロー帯に出す商品と並び順。画像と商品名は handle が一致する Shopify の商品から取る。
 * caption は、Shopify から商品を取得できないときに使う商品名。
 */
const SLIDES = [
  {
    handle: "organic-cotton-tshirt",
    label: "NEW ARRIVAL",
    caption: "オーガニックコットン Tシャツ",
  },
  {
    handle: "straight-denim-pants",
    label: "EVERYDAY DENIM",
    caption: "ストレート デニムパンツ",
  },
  {
    handle: "canvas-tote-bag",
    label: "GOODS",
    caption: "キャンバス トートバッグ",
  },
  {
    handle: "heavyweight-sweat",
    label: "HEAVYWEIGHT",
    caption: "ヘビーウェイト スウェット",
  },
] as const;

interface HeroCarouselProps {
  /** Shopify から取得した商品。取得中は null（画像の枠だけを出す）、失敗時は空配列 */
  readonly products: readonly ProductSummary[] | null;
}

/** そのカードで止まるときの scrollLeft。1枚目は 0 で止まるので、1枚目からの距離がそのまま位置になる */
function slidePosition(track: HTMLElement, slide: HTMLElement): number {
  const first = track.children[0];
  return first instanceof HTMLElement ? slide.offsetLeft - first.offsetLeft : 0;
}

/**
 * トップの横スライドヒーロー帯（クライアント境界の入口）。
 * 横スクロール＋CSS scroll-snap だけで動かし、いま止まっているカードをドットの色に反映する。
 */
export function HeroCarousel({ products }: HeroCarouselProps) {
  const trackRef = useRef<HTMLUListElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const slides = SLIDES.map(({ handle, label, caption }) => {
    const product = products?.find((item) => item.handle === handle);
    const title = product?.title ?? caption;
    // Shopify の画像を優先し、無いときだけサンプル画像を使う。取得中は出さない（後から差し替わるのを防ぐ）
    const image =
      products === null
        ? null
        : resolveProductImage({ handle, title, image: product?.image ?? null });
    return { handle, label, title, image };
  });

  /** いまの位置にいちばん近いカードの番号を出す */
  function handleScroll(event: UIEvent<HTMLUListElement>) {
    const track = event.currentTarget;
    let nearest = 0;
    let nearestDistance = Number.POSITIVE_INFINITY;
    Array.from(track.children).forEach((child, index) => {
      const distance = Math.abs(slidePosition(track, child as HTMLElement) - track.scrollLeft);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = index;
      }
    });
    setActiveIndex(nearest);
  }

  function scrollToSlide(index: number) {
    const track = trackRef.current;
    const slide = track?.children[index];
    if (!track || !(slide instanceof HTMLElement)) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({
      left: slidePosition(track, slide),
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }

  /** 前後のカードへ1枚ぶん動かす。端まで来たら反対の端へ戻る */
  function moveBy(step: 1 | -1) {
    scrollToSlide((activeIndex + step + SLIDES.length) % SLIDES.length);
  }

  return (
    <section className={styles.hero} aria-labelledby="hero-heading">
      <div className={styles.intro}>
        <p className={styles.kicker}>MONO &amp; CO.</p>
        <h1 id="hero-heading" className={styles.title}>
          毎日に、ちょうどいい定番を。
        </h1>
        <p className={styles.lead}>ユニセックスで長く使える服と雑貨のお店です。</p>
      </div>

      <ul
        ref={trackRef}
        role="list"
        className={styles.track}
        onScroll={handleScroll}
        aria-label="ピックアップ商品"
      >
        {slides.map((slide, index) => (
          <li
            key={slide.handle}
            className={styles.slide}
            aria-roledescription="スライド"
            aria-label={`${index + 1} / ${SLIDES.length}`}
          >
            <Link href={`/products/${slide.handle}`} className={styles.slideLink}>
              <div className={styles.frame}>
                {/* リンク名は下の商品名が担うので、画像の alt は空にする */}
                {slide.image ? (
                  <Image
                    src={slide.image.url}
                    alt=""
                    fill
                    sizes="(min-width: 768px) 420px, 78vw"
                    preload={index === 0}
                    className={styles.image}
                  />
                ) : null}
                <span className={styles.label}>{slide.label}</span>
              </div>
              <p className={styles.caption}>{slide.title}</p>
            </Link>
          </li>
        ))}
      </ul>

      <div className={styles.controls}>
        <Link href="/products" className={styles.link}>
          VIEW MORE
        </Link>
        <div className={styles.dots} role="group" aria-label="ヒーローの切り替え">
          <button
            type="button"
            className={styles.arrow}
            aria-label="前のスライド"
            onClick={() => moveBy(-1)}
          >
            <span aria-hidden="true">←</span>
          </button>
          {slides.map((slide, index) => (
            <button
              key={slide.handle}
              type="button"
              className={styles.dot}
              aria-label={`${index + 1}枚目を表示`}
              aria-current={index === activeIndex ? "true" : undefined}
              onClick={() => scrollToSlide(index)}
            />
          ))}
          <button
            type="button"
            className={styles.arrow}
            aria-label="次のスライド"
            onClick={() => moveBy(1)}
          >
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </section>
  );
}
