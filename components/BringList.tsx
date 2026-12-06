import { Icon, type IconName } from "./Icon";

const ITEMS: { name: string; icon: IconName }[] = [
  { name: "Swimsuit", icon: "bring-swimsuit" },
  { name: "Swim cap", icon: "bring-swim-cap" },
  { name: "Goggles", icon: "bring-goggles" },
  { name: "Towel", icon: "bring-towel" },
  { name: "Water bottle", icon: "bring-water-bottle" },
  { name: "Flip-flops", icon: "bring-flip-flops" },
];

/* "What to bring" grid shown after booking. */
export function BringList() {
  return (
    <section>
      <div className="sp-section">
        <h2>What to bring</h2>
      </div>
      <div className="sp-tiers">
        {ITEMS.map((it) => (
          <div key={it.name} className="sp-card bring-item">
            <span style={{ color: "var(--primary)" }}>
              <Icon name={it.icon} size={24} />
            </span>
            <span style={{ fontSize: 12, fontWeight: 500 }}>{it.name}</span>
          </div>
        ))}
      </div>
      <p className="sp-hint" style={{ marginTop: 12, textAlign: "center" }}>
        Please arrive 10 minutes early for the first class.
      </p>
    </section>
  );
}
