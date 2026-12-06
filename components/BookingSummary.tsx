"use client";

import { useBooking, useSummary } from "@/lib/booking";
import { CHILD_KIDS, GROUPS, formatKWD } from "@/lib/data";
import { Avatar } from "./Avatar";
import { Icon } from "./Icon";

/* Season, period, time, each child's line, subtotal, family discount and total. */
export function BookingSummary() {
  const { booking } = useBooking();
  const s = useSummary();
  return (
    <div className="sp-card">
      <div style={{ padding: "16px 16px 12px", display: "grid", gap: 8 }}>
        <p className="sp-hint">Booking summary</p>
        <h2 className="summary-title">{s.season?.name}</h2>
        <div className="sp-row" style={{ gap: 6, flexWrap: "wrap" }}>
          {s.period && <span className="sp-badge sp-badge--secondary">{s.period.name}</span>}
          {s.shift && (
            <span className="sp-badge sp-badge--secondary">
              {s.shift.name} · {s.shift.time}
            </span>
          )}
        </div>
      </div>
      <div style={{ display: "grid", gap: 12, padding: "0 16px 16px" }}>
        {booking.children.map((c, i) => {
          const g = GROUPS.find((x) => x.id === c.groupId);
          return (
            <div className="sp-line" key={i}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                <Avatar src={CHILD_KIDS[i % CHILD_KIDS.length]} />
                <div style={{ minWidth: 0 }}>
                  <p className="ellipsis" style={{ margin: 0, fontWeight: 500 }}>
                    {c.name || `Child ${i + 1}`}
                  </p>
                  <p className="sp-hint">{g?.name}</p>
                </div>
              </div>
              <span className="tnum">{s.price.toFixed(3)}</span>
            </div>
          );
        })}
        <div className="sp-divider" />
        <div className="sp-line muted">
          <span>Subtotal</span>
          <span className="tnum">{formatKWD(s.subtotal)}</span>
        </div>
        {s.rate > 0 && (
          <div className="sp-save pop">
            <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Icon name="star" size={16} />
              Family discount <span dir="ltr">−{Math.round(s.rate * 100)}%</span>
            </span>
            <span className="tnum" dir="ltr">−{formatKWD(s.discount)}</span>
          </div>
        )}
        <div className="sp-line" style={{ alignItems: "baseline" }}>
          <b>Total</b>
          <span className="tnum amount-total">{formatKWD(s.total)}</span>
        </div>
      </div>
    </div>
  );
}
