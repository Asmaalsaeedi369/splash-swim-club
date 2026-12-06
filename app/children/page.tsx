"use client";

import { useRouter } from "next/navigation";
import { ActionBar } from "@/components/ActionBar";
import { Avatar } from "@/components/Avatar";
import { ChildStepper } from "@/components/ChildStepper";
import { DiscountBadge } from "@/components/DiscountBadge";
import { StepHeader } from "@/components/StepHeader";
import { useBooking, useStepGuard, useSummary } from "@/lib/booking";
import { CHILD_KIDS, MAX_CHILDREN } from "@/lib/data";

/* Step 3: children */
export default function ChildrenPage() {
  const router = useRouter();
  const ready = useStepGuard("children");
  const { booking, update } = useBooking();
  const s = useSummary();
  if (!ready || !s.classDone) return null;

  const oneGroup = s.groups.length === 1 ? s.groups[0].id : null;

  function setCount(n: number) {
    update((b) => {
      const next = b.children.slice(0, n);
      while (next.length < n) next.push({ name: "", groupId: oneGroup });
      return { children: next };
    });
  }

  function setChild(i: number, patch: { name?: string; groupId?: string }) {
    update((b) => ({ children: b.children.map((c, j) => (j === i ? { ...c, ...patch } : c)) }));
  }

  let missing = null;
  for (let i = 0; i < booking.children.length; i++) {
    const c = booking.children[i];
    if (!c.name.trim()) {
      missing = { label: i === 0 ? "Add your child's first name" : `Add child ${i + 1}'s first name`, targetId: `child-${i}` };
      break;
    }
    if (!c.groupId) {
      missing = { label: `Choose a group for ${c.name.trim()}`, targetId: `child-${i}` };
      break;
    }
  }

  return (
    <main className="screen">
      <StepHeader step={3} title="Add your children" backHref="/class" badge={<DiscountBadge rate={s.rate} />} />

      <div className="content">
        <ChildStepper
          value={booking.children.length}
          onChange={setCount}
          max={MAX_CHILDREN}
          hint={`${s.groups.map((g) => g.name).join(" & ")} · ${s.shift?.name}`}
        />

        <div className="stack">
          {booking.children.map((c, i) => (
            <div key={i} id={`child-${i}`} className="sp-card sp-card--pad fade-up" style={{ display: "grid", gap: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <Avatar src={CHILD_KIDS[i % CHILD_KIDS.length]} size={44} />
                <div className="sp-field" style={{ flex: 1 }}>
                  <label className="sp-label" htmlFor={`name-${i}`}>
                    Child {i + 1} first name
                  </label>
                  <input
                    id={`name-${i}`}
                    className="sp-input"
                    value={c.name}
                    placeholder="e.g. Noor"
                    autoComplete="off"
                    autoCapitalize="words"
                    enterKeyHint="next"
                    maxLength={30}
                    onChange={(e) => setChild(i, { name: e.target.value })}
                  />
                </div>
              </div>
              {s.groups.length > 1 && (
                <div className="sp-field">
                  <span className="sp-label">Group</span>
                  <div className="sp-row sp-scroll" role="group" aria-label={`Group for child ${i + 1}`}>
                    {s.groups.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        className="sp-toggle"
                        aria-pressed={c.groupId === g.id}
                        onClick={() => setChild(i, { groupId: g.id })}
                      >
                        {g.name} <span style={{ opacity: 0.75, marginInlineStart: 4, fontWeight: 400 }}>{g.ages.replace("Ages ", "")}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {booking.children.length === 1 && (
          <p className="sp-hint" style={{ textAlign: "center" }}>
            Booking a brother or sister too? Add them for 10% off.
          </p>
        )}
      </div>

      <ActionBar label="See your family discount" missing={missing} onNext={() => router.push("/discount")} />
    </main>
  );
}
