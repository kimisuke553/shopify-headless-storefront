import styles from "./Skeleton.module.css";

interface SkeletonProps {
  readonly width?: string;
  readonly height?: string;
  readonly aspectRatio?: string;
}

/** 読み込み中の「形だけ」の箱。中身がないので読み上げからは隠す */
export function Skeleton({ width = "100%", height, aspectRatio }: SkeletonProps) {
  return (
    <div className={styles.skeleton} style={{ width, height, aspectRatio }} aria-hidden="true" />
  );
}
