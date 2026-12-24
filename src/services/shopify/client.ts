import "server-only";
import { z } from "zod";
import { getShopifyEnv } from "./env";
import { ShopifyRequestError, type ShopifyError } from "./errors";

const REQUEST_TIMEOUT_MS = 8_000;
const THROTTLE_RETRY_DELAY_MS = 300;

/** fetch のキャッシュ指定。商品は revalidate、カートは no-store（設計書 §6.1） */
export type ShopifyCachePolicy =
  | { readonly kind: "no-store" }
  | { readonly kind: "revalidate"; readonly seconds: number; readonly tags: readonly string[] };

export interface GraphqlRequest<T> {
  /** GraphQL ドキュメント内の operation 名（例: "ProductByHandle"）。ログとエラーにも使う */
  readonly operationName: string;
  readonly document: string;
  readonly variables?: Readonly<Record<string, unknown>>;
  /** レスポンスの data をこのスキーマで実行時検証する */
  readonly schema: z.ZodType<T>;
  readonly cache: ShopifyCachePolicy;
  /** 読み取りクエリだけ true。THROTTLED のとき1回だけ再試行する（ミューテーションは再試行しない） */
  readonly retryOnThrottle?: boolean;
}

/** GraphQL のレスポンスの外枠（data と errors）。中身の data は呼び出し側のスキーマで検証する */
const graphqlEnvelopeSchema = z.object({
  data: z.unknown().optional(),
  errors: z
    .array(
      z.object({
        message: z.string(),
        extensions: z.object({ code: z.string().optional() }).optional(),
      }),
    )
    .optional(),
});

type GraphqlErrors = NonNullable<z.infer<typeof graphqlEnvelopeSchema>["errors"]>;

const UNAUTHORIZED_CODES = new Set(["ACCESS_DENIED", "UNAUTHORIZED", "FORBIDDEN", "SHOP_INACTIVE"]);

/**
 * Storefront API に GraphQL を1回投げ、data をスキーマで検証して返す。
 * 失敗はすべて ShopifyRequestError（中身は ShopifyError）として投げる。
 */
export async function graphqlFetch<T>(request: GraphqlRequest<T>): Promise<T> {
  try {
    return await executeOnce(request);
  } catch (error) {
    if (
      request.retryOnThrottle === true &&
      error instanceof ShopifyRequestError &&
      error.error.kind === "throttled"
    ) {
      await wait(THROTTLE_RETRY_DELAY_MS);
      return executeOnce(request);
    }
    throw error;
  }
}

async function executeOnce<T>(request: GraphqlRequest<T>): Promise<T> {
  const env = getShopifyEnv();

  let response: Response;
  try {
    response = await fetch(env.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Storefront-Access-Token": env.accessToken,
      },
      body: JSON.stringify({
        query: request.document,
        variables: request.variables ?? {},
        operationName: request.operationName,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      ...toFetchCacheOptions(request.cache),
    });
  } catch (cause) {
    // 接続失敗・DNS・タイムアウト（AbortSignal.timeout）はここに来る
    throw new ShopifyRequestError({ kind: "network", cause });
  }

  if (!response.ok) {
    throw new ShopifyRequestError(classifyHttpError(response, request.operationName));
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw invalidResponse(`${request.operationName}: レスポンスが JSON ではありません`);
  }

  const envelope = graphqlEnvelopeSchema.safeParse(json);
  if (!envelope.success) {
    throw invalidResponse(`${request.operationName}: GraphQL の形ではありません`);
  }

  // HTTP 200 でも errors が返ることがある（GraphQL の仕様）
  const errors = envelope.data.errors ?? [];
  if (errors.length > 0) {
    throw new ShopifyRequestError(classifyGraphqlErrors(errors, request.operationName));
  }

  const data = request.schema.safeParse(envelope.data.data);
  if (!data.success) {
    throw invalidResponse(`${request.operationName}: ${summarizeIssues(data.error)}`);
  }
  return data.data;
}

function toFetchCacheOptions(cache: ShopifyCachePolicy): Pick<RequestInit, "cache" | "next"> {
  if (cache.kind === "no-store") {
    return { cache: "no-store" };
  }
  return { next: { revalidate: cache.seconds, tags: [...cache.tags] } };
}

function classifyHttpError(response: Response, operationName: string): ShopifyError {
  // 429 = 回数制限、430 = Shopify Security Rejection（混み合い扱いにする）
  if (response.status === 429 || response.status === 430) {
    return { kind: "throttled", operation: operationName };
  }
  if (response.status === 401 || response.status === 403) {
    return { kind: "unauthorized", code: `HTTP_${response.status}` };
  }
  const requestId = response.headers.get("x-request-id") ?? undefined;
  return requestId === undefined
    ? { kind: "http", status: response.status }
    : { kind: "http", status: response.status, requestId };
}

function classifyGraphqlErrors(errors: GraphqlErrors, operationName: string): ShopifyError {
  const code = errors[0]?.extensions?.code ?? "UNKNOWN";
  if (code === "THROTTLED") {
    return { kind: "throttled", operation: operationName };
  }
  if (UNAUTHORIZED_CODES.has(code)) {
    return { kind: "unauthorized", code };
  }
  return { kind: "invalid-response", detail: `${operationName}: GraphQL error ${code}` };
}

/** Zod の失敗内容を「どの項目が・どんな理由で」だけに要約する（値そのものはログに出さない） */
function summarizeIssues(error: z.ZodError): string {
  return error.issues
    .slice(0, 3)
    .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.code}`)
    .join(", ");
}

function invalidResponse(detail: string): ShopifyRequestError {
  return new ShopifyRequestError({ kind: "invalid-response", detail });
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
