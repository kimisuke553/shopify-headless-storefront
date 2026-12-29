import { describe, expect, it } from "vitest";
import { sanitizeDescription } from "./sanitize";

describe("sanitizeDescription", () => {
  it("許可したタグ（段落・太字・見出し・箇条書き）は残す", () => {
    const html = "<h3>素材</h3><p><strong>綿</strong>100%</p><ul><li>洗える</li></ul>";
    expect(sanitizeDescription(html)).toBe(html);
  });

  it("script タグは中身ごと消す", () => {
    expect(sanitizeDescription("<p>OK</p><script>alert(1)</script>")).toBe("<p>OK</p>");
  });

  it("onclick や style などの属性は消す", () => {
    expect(sanitizeDescription('<p onclick="alert(1)" style="color:red">文</p>')).toBe("<p>文</p>");
  });

  it("img や iframe など許可していないタグは消す", () => {
    expect(sanitizeDescription('<p>文</p><img src="x" onerror="alert(1)"><iframe></iframe>')).toBe(
      "<p>文</p>",
    );
  });

  it('https のリンクは残し、rel="noopener noreferrer" を付ける', () => {
    expect(sanitizeDescription('<a href="https://example.com" target="_blank">見る</a>')).toBe(
      '<a rel="noopener noreferrer" href="https://example.com" target="_blank">見る</a>',
    );
  });

  it("http・javascript:・相対パスのリンクは href を落とす", () => {
    expect(sanitizeDescription('<a href="http://example.com">x</a>')).toBe(
      '<a rel="noopener noreferrer">x</a>',
    );
    expect(sanitizeDescription('<a href="javascript:alert(1)">x</a>')).toBe(
      '<a rel="noopener noreferrer">x</a>',
    );
    expect(sanitizeDescription('<a href="/admin">x</a>')).toBe(
      '<a rel="noopener noreferrer">x</a>',
    );
  });
});
