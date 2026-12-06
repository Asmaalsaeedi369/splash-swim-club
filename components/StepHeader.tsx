"use client";

import { useRouter } from "next/navigation";
import { Icon } from "./Icon";

/* Sticky header: back button, "Step 2 of 5", title, optional badge, progress bar. */
export function StepHeader({
  step,
  total = 5,
  title,
  backHref,
  badge,
}: {
  step: number;
  total?: number;
  title: string;
  backHref: string;
  badge?: React.ReactNode;
}) {
  const router = useRouter();
  const pct = Math.round((step / total) * 100);
  return (
    <header className="sp-header sticky-top">
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <button
          type="button"
          className="sp-btn sp-btn--outline sp-btn--icon sp-btn--round"
          aria-label="Go back"
          onClick={() => router.push(backHref)}
        >
          <Icon name="left" size={20} className="flip" />
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p className="step">
            Step {step} of {total}
          </p>
          <h1>{title}</h1>
        </div>
        {badge}
      </div>
      <div
        style={{ marginTop: 12 }}
        className="sp-progress"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div style={{ width: `${pct}%` }} />
      </div>
    </header>
  );
}
