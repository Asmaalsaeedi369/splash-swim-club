/* The three sibling-discount tiers, with "You" on the one that applies. */
const TIERS = [
  { min: 1, pct: "0%", label: "1 child" },
  { min: 2, pct: "−10%", label: "2 children" },
  { min: 3, pct: "−15%", label: "3 or more" },
];

export function DiscountTiers({ count }: { count: number }) {
  const active = count >= 3 ? 2 : count === 2 ? 1 : 0;
  return (
    <div className="sp-tiers" style={{ paddingTop: 10 }}>
      {TIERS.map((t, i) => (
        <div key={t.min} className={`sp-tier${i === active ? " on" : ""}`}>
          <b dir="ltr">{t.pct}</b>
          <small>{t.label}</small>
          {i === active && <span className="sp-badge sp-badge--default pop">You</span>}
        </div>
      ))}
    </div>
  );
}
