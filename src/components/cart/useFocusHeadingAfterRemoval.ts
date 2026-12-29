import { useEffect, useRef, type RefObject } from "react";

/**
 * カートの行が消えたとき、押した「削除」ボタンごとフォーカスが失われるので、見出しへ移す。
 * 空になったときも同じ見出しへ移る。active は、その見出しが今の操作先か（ドロワーと /cart で取り合わないため）。
 */
export function useFocusHeadingAfterRemoval(
  headingRef: RefObject<HTMLHeadingElement | null>,
  lineCount: number,
  active: boolean,
) {
  const previousCountRef = useRef(lineCount);

  useEffect(() => {
    const removed = lineCount < previousCountRef.current;
    previousCountRef.current = lineCount;
    const heading = headingRef.current;
    if (!removed || !active || heading === null) return;
    // 処理中に利用者が別の場所へ移っていたら、フォーカスを奪わない
    if (document.activeElement !== null && document.activeElement !== document.body) return;

    // tabindex を付けたままにすると、次にドロワーを開いたときの最初のフォーカス先が変わるので、離れたら外す
    heading.tabIndex = -1;
    heading.addEventListener("blur", () => heading.removeAttribute("tabindex"), { once: true });
    heading.focus();
  }, [headingRef, lineCount, active]);
}
