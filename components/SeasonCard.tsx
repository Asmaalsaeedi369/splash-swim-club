import type { Season } from "@/lib/data";
import { Icon } from "./Icon";

/* A season to pick on the first screen. "Soon" seasons show dashed and can't be chosen. */
export function SeasonCard({
  season,
  selected,
  onSelect,
}: {
  season: Season;
  selected: boolean;
  onSelect: () => void;
}) {
  if (season.status === "soon") {
    return (
      <div className="sp-dashed muted season-soon" aria-disabled="true">
        <span className="sp-icontile sp-icontile--muted">
          <Icon name={season.icon} size={24} />
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="season-soon__title">{season.name}</span>
          <span style={{ display: "block", fontSize: 13 }}>{season.dates}</span>
        </span>
        {season.opensNote && <span className="sp-badge sp-badge--outline">{season.opensNote}</span>}
      </div>
    );
  }

  const tile = season.status === "filling" ? "sp-icontile--reward" : "sp-icontile--primary";
  return (
    <button type="button" className="sp-choice fade-up" aria-pressed={selected} onClick={onSelect}>
      <span className={`sp-icontile ${tile}`}>
        <Icon name={season.icon} size={24} />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="t">{season.name}</span>
        <span className="s" style={{ marginTop: 2 }}>
          {season.dates} · {season.weeks} weeks
        </span>
        {season.status === "open" ? (
          <span className="sp-badge sp-badge--success" style={{ marginTop: 8 }}>Spots open</span>
        ) : (
          <span className="sp-badge sp-badge--warning" style={{ marginTop: 8 }}>Filling fast</span>
        )}
      </span>
      <span className={`sp-radio${selected ? " on" : ""}`} />
    </button>
  );
}
