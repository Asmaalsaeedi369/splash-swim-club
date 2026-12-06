import { Icon } from "./Icon";

/*
  One selectable chip, used three ways on the class screen:
  - layout "card" + mark "radio"  → period (Full season, December only…)
  - layout "tile"                 → time of day (Morning / Afternoon / Evening)
  - layout "row"  + mark "check"  → age group, with an avatar and a spaces badge
*/
export function Chip({
  selected,
  onSelect,
  disabled,
  layout = "row",
  mark = "none",
  muted,
  children,
  label,
}: {
  selected: boolean;
  onSelect: () => void;
  disabled?: boolean;
  layout?: "row" | "card" | "tile";
  mark?: "radio" | "check" | "none";
  muted?: boolean;
  children: React.ReactNode;
  label?: string;
}) {
  const cls = [
    "sp-choice",
    layout === "tile" ? "sp-choice--tile" : "sp-choice--compact",
    layout === "card" ? "chip--card" : "",
    muted ? "sp-choice--muted" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type="button"
      className={cls}
      aria-pressed={selected}
      aria-label={label}
      disabled={disabled}
      onClick={onSelect}
    >
      {children}
      {mark === "radio" && <span className={`sp-radio${selected ? " on" : ""}`} />}
      {mark === "check" &&
        (disabled ? (
          <span style={{ width: 20 }} />
        ) : (
          <span className={`sp-check${selected ? " on" : ""}`}>
            {selected && <Icon name="check" size={14} />}
          </span>
        ))}
    </button>
  );
}
