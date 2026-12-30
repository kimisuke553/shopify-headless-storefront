import cartLinesAddWarning from "./cart-lines-add-warning.json";
import cart from "./cart.json";
import collectionTops from "./collection-tops.json";
import featureCollections from "./feature-collections.json";
import featureEverydayTops from "./feature-everyday-tops.json";
import productCap from "./product-cap.json";
import productTote from "./product-tote.json";
import productTshirt from "./product-tshirt.json";
import products from "./products.json";

/**
 * fixture JSON（Storefront API のレスポンス本文そのもの）をテストに渡す入口。
 * 実ストアのレスポンスに差し替えるときは、JSON ファイルを置き換えるだけでよい。
 * structuredClone で毎回コピーを返すので、テストの中で書き換えても他のテストに影響しない。
 */
export const fixtures = {
  productTshirt: () => structuredClone(productTshirt),
  productTote: () => structuredClone(productTote),
  productCap: () => structuredClone(productCap),
  products: () => structuredClone(products),
  collectionTops: () => structuredClone(collectionTops),
  featureCollections: () => structuredClone(featureCollections),
  featureEverydayTops: () => structuredClone(featureEverydayTops),
  cart: () => structuredClone(cart),
  cartLinesAddWarning: () => structuredClone(cartLinesAddWarning),
};
