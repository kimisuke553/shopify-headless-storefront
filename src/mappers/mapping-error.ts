/**
 * Zod の形チェックは通ったが、意味が想定と違う（JPY 以外・円が小数・ID の種類違い など）。
 * server/app-error.ts で INVALID_RESPONSE として扱う。
 */
export class MappingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MappingError";
  }
}

/** Shopify の GID（gid://shopify/{type}/...）であることを軽く確かめる */
export function expectGid(raw: string, type: string): string {
  if (!raw.startsWith(`gid://shopify/${type}/`)) {
    throw new MappingError(`${type} の ID の形式が想定と違います`);
  }
  return raw;
}
