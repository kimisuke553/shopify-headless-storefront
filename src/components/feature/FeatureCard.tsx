import Image from "next/image";
import Link from "next/link";
import type { FeatureSummary } from "@/domain/feature";
import styles from "./FeatureCard.module.css";
import { FeatureLabel } from "./FeatureLabel";

interface FeatureCardProps {
  readonly feature: FeatureSummary;
  /** ページの見出し構造に合わせて h2 / h3 を選ぶ */
  readonly headingLevel: "h2" | "h3";
  /** ファーストビューに入る画像だけ true（LCP の改善） */
  readonly preloadImage?: boolean;
}

/** 特集カード。画像 → FEATURE → タイトル → 説明（2行まで） → VIEW ALL。カード全体が1つのリンク */
export function FeatureCard({ feature, headingLevel, preloadImage = false }: FeatureCardProps) {
  const Heading = headingLevel;

  return (
    <Link href={`/features/${feature.handle}`} className={styles.card}>
      <div className={styles.imageFrame}>
        {/* リンク名はタイトルが担うので、画像の alt は空にする */}
        {feature.image ? (
          <Image
            src={feature.image.url}
            alt=""
            fill
            sizes="(min-width: 1120px) 528px, (min-width: 768px) 50vw, 100vw"
            preload={preloadImage}
            className={styles.image}
          />
        ) : null}
      </div>
      <div className={styles.body}>
        <FeatureLabel />
        <Heading className={styles.title}>{feature.title}</Heading>
        {feature.description ? <p className={styles.description}>{feature.description}</p> : null}
        <span className={styles.more}>
          VIEW ALL <span aria-hidden="true">→</span>
        </span>
      </div>
    </Link>
  );
}
