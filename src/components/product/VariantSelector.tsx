import type { OptionChoiceGroup } from "@/domain/selection";
import styles from "./VariantSelector.module.css";

interface VariantSelectorProps {
  readonly groups: readonly OptionChoiceGroup[];
  readonly onSelect: (name: string, value: string) => void;
  /** カートに追加している最中だけ true（選択を変えさせない） */
  readonly disabled?: boolean;
}

/**
 * オプション（カラー・サイズ）ごとの選択肢ボタン。
 * 在庫の判定はしない。getOptionChoiceGroups の結果（kind）を描くだけ。
 * 在庫なしの選択肢も押せる（disabled にしない）。文字と読み上げで「在庫なし」を伝える。
 */
export function VariantSelector({ groups, onSelect, disabled = false }: VariantSelectorProps) {
  return (
    <div className={styles.groups}>
      {groups.map((group) => {
        const selectedValue = group.choices.find((choice) => choice.selected)?.value;
        return (
          <fieldset key={group.name} className={styles.group}>
            <legend className={styles.legend}>
              {group.name}
              {selectedValue ? <span className={styles.current}>：{selectedValue}</span> : null}
            </legend>
            <div className={styles.choices}>
              {group.choices.map((choice) => {
                const outOfStock = choice.kind !== "available";
                return (
                  <button
                    key={choice.value}
                    type="button"
                    className={styles.choice}
                    aria-pressed={choice.selected}
                    aria-label={`${group.name} ${choice.value}${outOfStock ? " 在庫なし" : ""}`}
                    data-out-of-stock={outOfStock ? "true" : undefined}
                    disabled={disabled}
                    onClick={() => onSelect(group.name, choice.value)}
                  >
                    <span>{choice.value}</span>
                    {outOfStock ? <span className={styles.stock}>在庫なし</span> : null}
                  </button>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
