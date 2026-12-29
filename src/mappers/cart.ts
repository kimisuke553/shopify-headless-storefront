import { buildCart, type Cart, type CartLine, type CartNotice } from "@/domain/cart";
import { parseCheckoutUrl, type CheckoutUrl } from "@/domain/checkout";
import { asLineId, type CartId, type LineId } from "@/domain/ids";
import type { RawCart, RawCartLine, RawCartWarning } from "@/services/shopify/schemas";
import { mapOptionalImage } from "./image";
import { MappingError, expectGid } from "./mapping-error";
import { toMoney } from "./money";

/**
 * 文字列が Shopify のカート ID の形かを確かめて CartId にする（違えば null）。
 * CartId を作れるのはこの関数だけ。?key= を含めて丸ごと保つ。
 */
export function parseCartId(raw: string): CartId | null {
  return raw.startsWith("gid://shopify/Cart/") ? (raw as CartId) : null;
}

/** レスポンスのカートから ID を取り出す（Cookie に保存するため。サーバーの中だけで使う） */
export function extractCartId(raw: RawCart): CartId {
  const cartId = parseCartId(raw.id);
  if (cartId === null) {
    throw new MappingError("カート ID の形式が想定と違います");
  }
  return cartId;
}

/** checkoutUrl を検証して取り出す（https かつ Shopify のホストだけ。違えば null） */
export function extractCheckoutUrl(raw: RawCart): CheckoutUrl | null {
  return parseCheckoutUrl(raw.checkoutUrl);
}

function mapCartLine(raw: RawCartLine): CartLine {
  const { merchandise } = raw;
  return {
    id: asLineId(expectGid(raw.id, "CartLine")),
    quantity: raw.quantity,
    title: merchandise.product.title,
    variantTitle: merchandise.title,
    selectedOptions: merchandise.selectedOptions.map(({ name, value }) => ({ name, value })),
    image: mapOptionalImage(merchandise.image, `${merchandise.product.title} ${merchandise.title}`),
    unitPrice: toMoney(raw.cost.amountPerQuantity),
    lineTotal: toMoney(raw.cost.subtotalAmount),
    productHandle: merchandise.product.handle,
    availableForSale: merchandise.availableForSale,
  };
}

/**
 * Shopify のカート → 画面用の Cart（id と checkoutUrl は写さない）。
 * 在庫切れの商品を追加しようとすると、Shopify は数量 0 の行をカートに残す。買える物ではないので写さない
 * （追加できなかったことは warnings → CartNotice で伝える）。
 */
export function mapCart(raw: RawCart): Cart {
  return buildCart(raw.lines.nodes.filter((line) => line.quantity > 0).map(mapCartLine));
}

function toTargetLineId(target: string): LineId | null {
  return target.startsWith("gid://shopify/CartLine/") ? asLineId(target) : null;
}

/**
 * warnings（在庫の都合で数量が変わった等）→ 画面に出す CartNotice。
 * エラーではないので例外にしない。知らないコードは表示しない。
 */
export function warningsToNotices(warnings: readonly RawCartWarning[]): CartNotice[] {
  return warnings.flatMap((warning): CartNotice[] => {
    const targetLineId = toTargetLineId(warning.target);
    switch (warning.code) {
      case "MERCHANDISE_NOT_ENOUGH_STOCK":
        return [{ code: "STOCK_REDUCED", message: "在庫の都合で数量を変更しました", targetLineId }];
      case "MERCHANDISE_OUT_OF_STOCK":
        return [
          { code: "ITEM_UNAVAILABLE", message: "在庫切れのため追加できませんでした", targetLineId },
        ];
      default:
        return [];
    }
  });
}
