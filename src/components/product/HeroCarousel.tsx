"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type UIEvent } from "react";
import styles from "./HeroCarousel.module.css";

/** ヒーロー帯のカード。画像はサンプル商品画像（public/products/）を使う */
const SLIDES = [
  {
    src: "/products/01-organic-cotton-tshirt.png",
    label: "NEW ARRIVAL",
    caption: "オーガニックコットン Tシャツ",
  },
  {
    src: "/products/04-straight-denim-pants.png",
    label: "EVERYDAY DENIM",
    caption: "ストレート デニムパンツ",
  },
  {
    src: "/products/06-canvas-tote-bag.png",
    label: "GOODS",
    caption: "キャンバス トートバッグ",
  },
  {
    src: "/products/02-heavyweight-sweat.png",
    label: "HEAVYWEIGHT",
    caption: "ヘビーウェイト スウェット",
  },
] as const;

/**
 * トップの横スライドヒーロー帯（クライアント境界の入口）。
 * 横スクロール＋CSS scroll-snap だけで動かし、いま中央にあるカードをドットの色に反映する。
 */
export function HeroCarousel() {
  const trackRef = useRef<HTMLUListElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  /** いちばん中央に近いカードの番号を出す */
  function handleScroll(event: UIEvent<HTMLUListElement>) {
    const track = event.currentTarget;
    const center = track.scrollLeft + track.clientWidth / 2;
    let nearest = 0;
    let nearestDistance = Number.POSITIVE_INFINITY;
    Array.from(track.children).forEach((child, index) => {
      const slide = child as HTMLElement;
      const slideCenter = slide.offsetLeft + slide.offsetWidth / 2;
      const distance = Math.abs(slideCenter - center);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = index;
      }
    });
    setActiveIndex(nearest);
  }

  function scrollToSlide(index: number) {
    const slide = trackRef.current?.children[index];
    if (!(slide instanceof HTMLElement)) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    slide.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      inline: "center",
      block: "nearest",
    });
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
            <div className={styles.frame}>
              <Image
                src={slide.src}
                alt={slide.caption}
                fill
                sizes="(min-width: 768px) 420px, 78vw"
                preload={index === 0}
                className={styles.image}
              />
              <span className={styles.label}>{slide.label}</span>
            </div>
            <p className={styles.caption}>{slide.caption}</p>
          </li>
        ))}
      </ul>

      <div className={styles.controls}>
        <Link href="/products" className={styles.link}>
          VIEW MORE
        </Link>
        <div className={styles.dots} role="group" aria-label="ヒーローの切り替え">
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
        </div>
      </div>
    </section>
  );
}
