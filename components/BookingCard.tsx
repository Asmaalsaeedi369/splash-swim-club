import { CHILD_KIDS, GROUPS, SEASONS, SHIFTS, formatKWD, periodsFor } from "@/lib/data";
import { type SavedBooking, classStart, formatDateTime, formatDay, joinNames, statusOf } from "@/lib/tracking";
import { Avatar } from "./Avatar";
import { Icon } from "./Icon";

const METHOD_NAME: Record<string, string> = { knet: "KNET", card: "Card", applepay: "Apple Pay" };

/* One tracked booking: reference, live status, children, class, and a
   Registered → Payment confirmed → First class timeline. */
export function BookingCard({ booking: b, isNew }: { booking: SavedBooking; isNew?: boolean }) {
  const status = statusOf(b);
  const start = classStart(b);
  const season = SEASONS.find((x) => x.id === b.seasonId);
  const period = periodsFor(b.seasonId).find((p) => p.id === b.periodId);
  const shift = SHIFTS.find((x) => x.id === b.shiftId);
  const groupNames = [...new Set(b.kids.map((k) => GROUPS.find((g) => g.id === k.groupId)?.name).filter(Boolean))];

  const steps = [
    { title: "Registered", detail: formatDateTime(b.at), done: true },
    {
      title: "Payment confirmed",
      detail: [formatKWD(b.total), (METHOD_NAME[b.method] ?? "") + (b.last4 ? ` ••${b.last4}` : ""), b.pct ? `−${b.pct}%` : ""]
        .filter(Boolean)
        .join(" · "),
      done: true,
    },
    { title: "First class", detail: `${formatDay(start)} · ${shift?.time ?? ""}`, done: Date.now() >= start.getTime() },
  ];

  return (
    <article className={`sp-card sp-card--pad booking-card ${isNew ? "pop booking-card--new" : "fade-up"}`}>
      <div className="sp-line">
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span className="tnum muted" dir="ltr" style={{ fontSize: 13, fontWeight: 500 }}>
            {b.ref}
          </span>
          {isNew && <span className="sp-badge sp-badge--reward">New</span>}
        </div>
        <span className={`sp-badge sp-badge--${status.variant}`}>
          <Icon name="clock" size={12} />
          {status.text}
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div className="sp-stack">
          {b.kids.map((_, j) => (
            <Avatar key={j} src={CHILD_KIDS[j % CHILD_KIDS.length]} size={40} />
          ))}
        </div>
        <div style={{ minWidth: 0 }}>
          <p className="ellipsis" style={{ fontWeight: 600, lineHeight: 1.25 }}>
            {joinNames(b.kids.map((k) => k.name))}
          </p>
          <p className="sp-hint ellipsis">{groupNames.join(" & ")}</p>
        </div>
      </div>

      <div className="class-strip">
        {season?.name} · {period?.name} · {shift?.name}
      </div>

      <ol className="sp-timeline">
        {steps.map((st, j) => (
          <li key={st.title}>
            <div className="rail">
              <span className={`dot${st.done ? " done" : ""}`}>{st.done && <Icon name="check" size={13} />}</span>
              {j < steps.length - 1 && <span className={`bar${steps[j + 1].done ? " done" : ""}`} />}
            </div>
            <div style={{ minWidth: 0, paddingBottom: j < steps.length - 1 ? 12 : 0 }}>
              <p style={{ fontWeight: 500, lineHeight: "24px" }}>{st.title}</p>
              <p className="sp-hint">{st.detail}</p>
            </div>
          </li>
        ))}
      </ol>
    </article>
  );
}
