// Shopify Storefront API への疎通確認（npm run shopify:ping）
// .env.local を Node.js の --env-file で読み込み、ストア名と商品を3件だけ問い合わせる。
// アプリ本体のコードは使わない、確認専用の小さなスクリプト。CI では実行しない。

const domain = process.env.SHOPIFY_STORE_DOMAIN?.trim();
const token = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN?.trim();
const version = process.env.SHOPIFY_API_VERSION?.trim() || "2026-10";

if (!domain || !token) {
  console.error(
    "SHOPIFY_STORE_DOMAIN と SHOPIFY_STOREFRONT_ACCESS_TOKEN を .env.local に設定してください。",
  );
  process.exit(1);
}

const query = `query Ping {
  shop { name }
  products(first: 3) { nodes { title handle } }
}`;

const response = await fetch(`https://${domain}/api/${version}/graphql.json`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-Shopify-Storefront-Access-Token": token,
  },
  body: JSON.stringify({ query, operationName: "Ping" }),
  signal: AbortSignal.timeout(8000),
});

const json = await response.json().catch(() => null);

if (!response.ok || json === null || json.errors) {
  console.error(`疎通に失敗しました（HTTP ${response.status}）`);
  console.error(JSON.stringify(json?.errors ?? json, null, 2));
  process.exit(1);
}

console.log(`疎通OK: ストア名 = ${json.data.shop.name}（API ${version}）`);

const products = json.data.products.nodes;
if (products.length === 0) {
  console.warn(
    "商品が0件です。商品のステータスが「有効」か、Headless チャネルに出版されているかを確認してください。",
  );
} else {
  for (const product of products) {
    console.log(`- ${product.title}（handle: ${product.handle}）`);
  }
}
