"use client";

import { useRouter } from "next/navigation";
import { ActionBar } from "@/components/ActionBar";
import { Avatar } from "@/components/Avatar";
import { Chip } from "@/components/Chip";
import { Icon } from "@/components/Icon";
import { StepHeader } from "@/components/StepHeader";
import { useBooking, useStepGuard, useSummary } from "@/lib/booking";
import { GROUPS, SHIFTS, availability, periodsFor } from "@/lib/data";

const BADGE = {
  open: <span className="sp-badge sp-badge--success">Open</span>,
  few: <span className="sp-badge sp-badge--warning">2 spots left</span>,
  full: <span className="sp-badge sp-badge--destructive">Full</span>,
};

/* Step 2: period, time of day, group */
export default function ClassPage() {
  const router = useRouter();
  const ready = useStepGuard("class");
  const { booking, update } = useBooking();
  const s = useSummary();
  if (!ready || !s.season) return null;

  const periods = periodsFor(s.season.id);

  function pickShift(id: string) {
    // Drop any group that's full at the new time.
    update((b) => ({
      shiftId: id,
      groupIds: b.groupIds.filter((g) => availability(id, g) !== "full"),
    }));
  }

  function toggleGroup(id: string) {
    update((b) => {
      const on = b.groupIds.includes(id);
      const groupIds = on ? b.groupIds.filter((g) => g !== id) : [...b.groupIds, id];
      return {
        groupIds,
        children: b.children.map((c) => ({
          ...c,
          groupId: c.groupId && groupIds.includes(c.groupId) ? c.groupId : groupIds.length === 1 ? groupIds[0] : null,
        })),
      };
    });
  }

  const missing = !booking.periodId
    ? { label: "Choose a period", targetId: "period" }
    : !booking.shiftId
      ? { label: "Choose a time of day", targetId: "shift" }
      : !booking.groupIds.length
        ? { label: "Choose an age group", targetId: "group" }
        : null;

  return (
    <main className="screen">
      <StepHeader step={2} title={s.season.name} backHref="/" />

      <div className="content">
        <section id="period">
          <div className="sp-section">
            <h2>Period</h2>
            <span>{s.season.dates}</span>
          </div>
          <div className="grid-2">
            {periods.map((p) => (
              <Chip
                key={p.id}
                layout="card"
                mark="radio"
                selected={booking.periodId === p.id}
                onSelect={() => update({ periodId: p.id })}
              >
                <span>
                  <span style={{ display: "block", fontWeight: 600 }}>{p.name}</span>
                  <span className="s" style={{ marginTop: 2 }}>
                    {p.weeks} weeks
                  </span>
                  <span className="tnum" style={{ display: "block", marginTop: 6, fontWeight: 600 }}>
                    {p.price} KWD
                  </span>
                </span>
              </Chip>
            ))}
          </div>
        </section>

        <section id="shift">
          <div className="sp-section">
            <h2>Time of day</h2>
            <span>Twice a week</span>
          </div>
          <div className="grid-3">
            {SHIFTS.map((sh) => {
              const on = booking.shiftId === sh.id;
              return (
                <Chip key={sh.id} layout="tile" selected={on} onSelect={() => pickShift(sh.id)}>
                  <span style={{ color: on ? "var(--primary)" : "var(--muted-foreground)" }}>
                    <Icon name={sh.icon} size={22} />
                  </span>
                  <span style={{ fontWeight: 600 }}>{sh.name}</span>
                  <span className="muted" style={{ fontSize: 12, whiteSpace: "nowrap" }}>
                    {sh.time}
                  </span>
                </Chip>
              );
            })}
          </div>
        </section>

        <section id="group">
          <div className="sp-section">
            <h2>Age group</h2>
            <span>Pick one or more</span>
          </div>
          {!booking.shiftId ? (
            <p className="sp-note">
              <Icon name="clock" size={16} />
              Choose a time of day to see which groups have space.
            </p>
          ) : (
            <div className="stack">
              {GROUPS.map((g) => {
                const a = availability(booking.shiftId!, g.id);
                const full = a === "full";
                return (
                  <Chip
                    key={g.id}
                    mark="check"
                    muted={full}
                    disabled={full}
                    selected={booking.groupIds.includes(g.id)}
                    onSelect={() => toggleGroup(g.id)}
                  >
                    <Avatar src={g.kid} size={44} />
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span className="t">{g.name}</span>
                      <span className="s">{g.ages}</span>
                    </span>
                    {BADGE[a]}
                  </Chip>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <ActionBar label="Next: add your children" missing={missing} onNext={() => router.push("/children")} />
    </main>
  );
}
