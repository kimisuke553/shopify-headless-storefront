import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductDescription } from "@/components/product/ProductDescription";
import { ProductGallery } from "@/components/product/ProductGallery";
import { ProductPurchasePanel } from "@/components/product/ProductPurchasePanel";
import { Badge } from "@/components/ui/Badge";
import { Price } from "@/components/ui/Price";
import { formatMoney } from "@/domain/money";
import { isSoldOut } from "@/domain/product";
import { resolveProductImages } from "@/domain/product-image";
import { getProduct } from "@/server/catalog";
import styles from "./page.module.css";

interface ProductPageProps {
  /** Next.js 15 以降、params は Promise で渡される */
  readonly params: Promise<{ handle: string }>;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { handle } = await params;
  const product = await getProduct(handle);
  // メタデータの段階でも 404 扱いにする（タブのタイトルが商品名や「商品一覧」のまま残らないように）
  if (product === null) notFound();

  const description = `${product.title}（${formatMoney(product.price)}・税込）。MONO & CO. のオンラインストア。`;
  // Shopify に画像が無い商品は、handle 対応のサンプル画像を OGP にも使う
  const image = resolveProductImages(product)[0];
  return {
    title: product.title,
    description,
    openGraph: {
      title: product.title,
      description,
      images: image ? [{ url: image.url, alt: image.alt }] : [],
    },
    twitter: {
      card: "summary_large_image",
      title: product.title,
      description,
      images: image ? [image.url] : [],
    },
  };
}

/** S-03 商品詳細 */
export default async function ProductPage({ params }: ProductPageProps) {
  const { handle } = await params;
  const product = await getProduct(handle);
  if (product === null) notFound();

  const soldOut = isSoldOut(product);
  // Shopify の画像を優先し、空のときだけ handle 対応のサンプル画像を表示する
  const images = resolveProductImages(product);

  return (
    <div className={styles.layout}>
      <ProductGallery images={images} title={product.title} />

      <div className={styles.info}>
        <h1 className={styles.title}>{product.title}</h1>
        <div className={styles.priceRow}>
          <Price money={product.price} size="lg" />
          {soldOut ? <Badge tone="inverse">SOLD OUT</Badge> : null}
        </div>

        {/* ここから先がクライアント境界。Product（ドメイン型）だけを props で渡す */}
        <ProductPurchasePanel product={product} />

        <section aria-labelledby="description-heading" className={styles.description}>
          <h2 id="description-heading" className={styles.sectionTitle}>
            商品説明
          </h2>
          <ProductDescription html={product.descriptionHtml} />
        </section>
      </div>
    </div>
  );
}
