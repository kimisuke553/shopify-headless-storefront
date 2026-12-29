import type { Product } from "@/domain/product";
import { mapProduct } from "@/mappers/product";
import { productByHandleDataSchema } from "@/services/shopify/schemas";
import { fixtures } from "./fixtures/shopify/load";

/**
 * テスト用：fixture JSON → Zod → mapper を通した「本物と同じ道を通った」Product を作る。
 * edit で fixture を書き換えてから変換できる（在庫を変えたケースなどに使う）。
 */
function toProduct<T extends { data: unknown }>(body: T, edit?: (body: T) => void): Product {
  edit?.(body);
  const data = productByHandleDataSchema.parse(body.data);
  if (data.product === null) throw new Error("fixture に product がありません");
  return mapProduct(data.product);
}

type TshirtBody = ReturnType<typeof fixtures.productTshirt>;

/** Tシャツ：カラー（ホワイト/ブラック）×サイズ（S/M/L）、ホワイト/M だけ在庫0 */
export const tshirtProduct = (edit?: (body: TshirtBody) => void) =>
  toProduct(fixtures.productTshirt(), edit);

/** トートバッグ：カラーだけ（ナチュラル/ブラック） */
export const toteProduct = () => toProduct(fixtures.productTote());

/** キャップ：カラー（ベージュ/ブラック）×サイズ（ONE SIZE だけ） */
export const capProduct = () => toProduct(fixtures.productCap());
