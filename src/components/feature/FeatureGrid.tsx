import type { FeatureSummary } from "@/domain/feature";
import { Skeleton } from "@/components/ui/Skeleton";
import { FeatureCard } from "./FeatureCard";
import styles from "./FeatureGrid.module.css";

interface FeatureGridProps {
  readonly features: readonly FeatureSummary[];
  readonly headingLevel: "h2" | "h3";
  /** 先頭のカードがファーストビューに入るページだけ true */
  readonly preloadFirstImage?: boolean;
}

/** 特集カードを1列（スマホ）／2列（PC）で並べる */
export function FeatureGrid({
  features,
  headingLevel,
  preloadFirstImage = false,
}: FeatureGridProps) {
  return (
    <ul role="list" className={styles.grid}>
      {features.map((feature, index) => (
        <li key={feature.handle}>
          <FeatureCard
            feature={feature}
            headingLevel={headingLevel}
            preloadImage={preloadFirstImage && index === 0}
          />
        </li>
      ))}
    </ul>
  );
}

/** 取得を待つ間のスケルトン */
export function FeatureGridSkeleton() {
  return (
    <div className={styles.grid} role="status" aria-label="特集を読み込んでいます">
      <Skeleton aspectRatio="10 / 9" />
      <Skeleton aspectRatio="10 / 9" />
    </div>
  );
}
