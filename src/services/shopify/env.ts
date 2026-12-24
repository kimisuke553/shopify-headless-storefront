import "server-only";
import { z } from "zod";

/** Storefront API のバージョンはここ1か所だけで持つ（2026-12 時点の最新安定版） */
export const DEFAULT_SHOPIFY_API_VERSION = "2026-10";

const shopifyEnvSchema = z.object({
  SHOPIFY_STORE_DOMAIN: z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/, "xxx.myshopify.com の形式で指定してください"),
  SHOPIFY_STOREFRONT_ACCESS_TOKEN: z.string().min(1),
  SHOPIFY_API_VERSION: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "2026-10 のような形式で指定してください")
    .default(DEFAULT_SHOPIFY_API_VERSION),
});

export interface ShopifyEnv {
  readonly storeDomain: string;
  readonly accessToken: string;
  readonly apiVersion: string;
  /** https://{storeDomain}/api/{apiVersion}/graphql.json */
  readonly endpoint: string;
}

/** 環境変数の不足・形式違い。メッセージにはキー名だけを入れ、値（トークン）は入れない */
export class ShopifyEnvError extends Error {
  readonly keys: readonly string[];

  constructor(keys: readonly string[]) {
    super(
      `Shopify の環境変数が不足しているか、形式が正しくありません: ${keys.join(", ")}（.env.local を確認してください）`,
    );
    this.name = "ShopifyEnvError";
    this.keys = keys;
  }
}

type EnvSource = Readonly<Record<string, string | undefined>>;

/** 空文字や空白だけの値は「未設定」として扱う（.env.example をコピーしただけの状態を見分けるため） */
function readValue(source: EnvSource, key: string): string | undefined {
  const value = source[key]?.trim();
  return value ? value : undefined;
}

/**
 * Shopify の接続設定を「呼ばれた時点で」検証して返す（遅延検証）。
 * import しただけでは何も検証しないので、環境変数のない CI でも next build が通る。
 */
export function getShopifyEnv(source: EnvSource = process.env): ShopifyEnv {
  const parsed = shopifyEnvSchema.safeParse({
    SHOPIFY_STORE_DOMAIN: readValue(source, "SHOPIFY_STORE_DOMAIN"),
    SHOPIFY_STOREFRONT_ACCESS_TOKEN: readValue(source, "SHOPIFY_STOREFRONT_ACCESS_TOKEN"),
    SHOPIFY_API_VERSION: readValue(source, "SHOPIFY_API_VERSION"),
  });

  if (!parsed.success) {
    const keys = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    throw new ShopifyEnvError(keys);
  }

  const { SHOPIFY_STORE_DOMAIN, SHOPIFY_STOREFRONT_ACCESS_TOKEN, SHOPIFY_API_VERSION } =
    parsed.data;

  return {
    storeDomain: SHOPIFY_STORE_DOMAIN,
    accessToken: SHOPIFY_STOREFRONT_ACCESS_TOKEN,
    apiVersion: SHOPIFY_API_VERSION,
    endpoint: `https://${SHOPIFY_STORE_DOMAIN}/api/${SHOPIFY_API_VERSION}/graphql.json`,
  };
}
