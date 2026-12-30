import type { FeatureSummary } from "@/domain/feature";
import { FeatureGrid } from "./FeatureGrid";
import styles from "./FeaturesSection.module.css";

interface FeaturesSectionProps {
  readonly features: readonly FeatureSummary[];
}

/** トップの FEATURES。特集が0件なら、見出しも含めて何も出さない */
export function FeaturesSection({ features }: FeaturesSectionProps) {
  if (features.length === 0) return null;

  return (
    <section aria-labelledby="features-heading" className={styles.section}>
      <h2 id="features-heading" className={styles.sectionTitle}>
        FEATURES
      </h2>
      <FeatureGrid features={features} headingLevel="h3" />
    </section>
  );
}
