import sanitizeHtml from "sanitize-html";
import type { SafeHtml } from "@/domain/ids";

/** 商品説明で許可するタグ（Shopify のエディタでよく使う見出し・箇条書き・リンク・太字） */
const ALLOWED_TAGS = [
  "p",
  "br",
  "strong",
  "em",
  "ul",
  "ol",
  "li",
  "h2",
  "h3",
  "h4",
  "blockquote",
  "a",
];

const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ALLOWED_TAGS,
  allowedAttributes: { a: ["href", "title", "target", "rel"] },
  // href に使えるスキームは https だけ（http:・javascript:・data: は落とす）
  allowedSchemes: ["https"],
  allowedSchemesAppliedToAttributes: ["href"],
  allowProtocolRelative: false,
  transformTags: {
    // a は https の href だけ残し、rel="noopener noreferrer" を必ず付ける（相対 URL も落とす）
    a: (tagName, attribs) => {
      const href = attribs.href?.trim();
      const next: sanitizeHtml.Attributes = { rel: "noopener noreferrer" };
      if (href !== undefined && /^https:\/\//i.test(href)) next.href = href;
      if (attribs.title !== undefined) next.title = attribs.title;
      if (attribs.target === "_blank") next.target = "_blank";
      return { tagName, attribs: next };
    },
  },
};

/**
 * Shopify の descriptionHtml を、許可したタグ・属性だけに絞って無害化する。
 * SafeHtml を作れるのはこの関数だけ（ProductDescription はこれしか受け取らない）。
 */
export function sanitizeDescription(rawHtml: string): SafeHtml {
  return sanitizeHtml(rawHtml, SANITIZE_OPTIONS) as SafeHtml;
}
