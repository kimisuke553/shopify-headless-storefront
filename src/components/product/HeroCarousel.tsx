"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type UIEvent } from "react";
import styles from "./HeroCarousel.module.css";

/** ヒーロー帯のカード。画像はサンプル商品画像（public/products/）を使い、handle の商品詳細へリンクする */
const SLIDES = [
  {
    handle: "organic-cotton-tshirt",
    src: "/products/01-organic-cotton-tshirt.png",
    label: "NEW ARRIVAL",
    caption: "オーガニックコットン Tシャツ",
  },
  {
    handle: "straight-denim-pants",
    src: "/products/04-straight-denim-pants.png",
    label: "EVERYDAY DENIM",
    caption: "ストレート デニムパンツ",
  },
  {
    handle: "canvas-tote-bag",
    src: "/products/06-canvas-tote-bag.png",
    label: "GOODS",
    caption: "キャンバス トートバッグ",
  },
  {
    handle: "heavyweight-sweat",
    src: "/products/02-heavyweight-sweat.png",
    label: "HEAVYWEIGHT",
    caption: "ヘビーウェイト スウェット",
  },
] as const;

/** そのカードで止まるときの scrollLeft。1枚目は 0 で止まるので、1枚目からの距離がそのまま位置になる */
function slidePosition(track: HTMLElement, slide: HTMLElement): number {
  const first = track.children[0];
  return first instanceof HTMLElement ? slide.offsetLeft - first.offsetLeft : 0;
}

/**
 * トップの横スライドヒーロー帯（クライアント境界の入口）。
 * 横スクロール＋CSS scroll-snap だけで動かし、いま止まっているカードをドットの色に反映する。
 */
export function HeroCarousel() {
  const trackRef = useRef<HTMLUListElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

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
        {SLIDES.map((slide, index) => (
          <li
            key={slide.src}
            className={styles.slide}
            aria-roledescription="スライド"
            aria-label={`${index + 1} / ${SLIDES.length}`}
          >
            <Link href={`/products/${slide.handle}`} className={styles.slideLink}>
              <div className={styles.frame}>
                {/* リンク名は下の商品名が担うので、画像の alt は空にする */}
                <Image
                  src={slide.src}
                  alt=""
                  fill
                  sizes="(min-width: 768px) 420px, 78vw"
                  preload={index === 0}
                  className={styles.image}
                />
                <span className={styles.label}>{slide.label}</span>
              </div>
              <p className={styles.caption}>{slide.caption}</p>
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
          {SLIDES.map((slide, index) => (
            <button
              key={slide.src}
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
