"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import type { Cart, CartNotice } from "@/domain/cart";
import { VisuallyHidden } from "@/components/ui/VisuallyHidden";

interface CartUiContextValue {
  /** 画面に出すカート（カート ID は含まない） */
  readonly cart: Cart;
  /** 直近の操作で Shopify が自動調整したことの知らせ */
  readonly notices: readonly CartNotice[];
  /** ドロワーが開いているか */
  readonly isOpen: boolean;
  readonly openCart: () => void;
  readonly closeCart: () => void;
  /** Server Action の返り値（最新のカート）で、画面のカートを丸ごと置き換える */
  readonly applyCart: (cart: Cart, notices: readonly CartNotice[]) => void;
  /** 読み上げ（スクリーンリーダー）にだけ伝える一言 */
  readonly announcement: string;
  readonly announce: (message: string) => void;
  /** ヘッダーのカートボタン。ドロワーを閉じたあとのフォーカスの戻り先に使う */
  readonly cartButtonRef: RefObject<HTMLButtonElement | null>;
}

const CartUiContext = createContext<CartUiContextValue | null>(null);

interface CartUiProviderProps {
  /** layout（サーバー）が Cookie から読んだカート。最初の表示に使う */
  readonly initialCart: Cart;
  readonly children: ReactNode;
}

/**
 * カートの「画面側の状態」を持つ入れ物（クライアント境界の入口）。
 * - 持つのは表示用のコピーだけ。本物のカートは Shopify にあり、操作は必ず Server Action を通す。
 * - children は layout から渡される「スロット」。ここを通っても、ページの中身はサーバーのまま描かれる。
 */
export function CartUiProvider({ initialCart, children }: CartUiProviderProps) {
  const [cart, setCart] = useState<Cart>(initialCart);
  const [notices, setNotices] = useState<readonly CartNotice[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const cartButtonRef = useRef<HTMLButtonElement>(null);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);
  const applyCart = useCallback((nextCart: Cart, nextNotices: readonly CartNotice[]) => {
    setCart(nextCart);
    setNotices(nextNotices);
  }, []);
  const announce = useCallback((message: string) => setAnnouncement(message), []);

  // 毎回新しいオブジェクトを作ると、使っている部品がすべて描き直されるので useMemo でまとめる
  const value = useMemo(
    () => ({
      cart,
      notices,
      isOpen,
      openCart,
      closeCart,
      applyCart,
      announcement,
      announce,
      cartButtonRef,
    }),
    [cart, notices, isOpen, openCart, closeCart, applyCart, announcement, announce],
  );

  return (
    <CartUiContext value={value}>
      {children}
      {/* ドロワーが開いている間は、読み上げの枠をドロワーの中（CartDrawer）に置く */}
      {isOpen ? null : <CartAnnouncer />}
    </CartUiContext>
  );
}

/**
 * 「カートに追加しました」などを読み上げで伝える枠（画面には見えない）。
 * showModal() で開いたドロワーの外側は不活性になり、そこにある枠の読み上げは届かない。
 * だから、ドロワーが閉じている間は provider が、開いている間は CartDrawer が、この枠を置く。
 */
export function CartAnnouncer() {
  const { announcement } = useCart();
  return (
    <div role="status" aria-live="polite">
      <VisuallyHidden>{announcement}</VisuallyHidden>
    </div>
  );
}

/** カートの状態と操作を読む。CartUiProvider の内側でだけ使える */
export function useCart(): CartUiContextValue {
  const context = useContext(CartUiContext);
  if (context === null) {
    throw new Error("useCart は CartUiProvider の内側で使ってください");
  }
  return context;
}
