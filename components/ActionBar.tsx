"use client";

import { Icon } from "./Icon";

export interface Missing {
  label: string; // e.g. "Choose a time of day"
  targetId: string; // element to scroll to
}

/*
  Sticky bottom bar. Never a dead button: when something is missing,
  the button says what, and tapping it scrolls to the gap and nudges it.
*/
export function ActionBar({
  label,
  onNext,
  missing,
  children,
}: {
  label?: string;
  onNext?: () => void;
  missing?: Missing | null;
  children?: React.ReactNode;
}) {
  function goToGap(m: Missing) {
    const el = document.getElementById(m.targetId);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.remove("nudge");
    void el.offsetWidth; // restart the animation
    el.classList.add("nudge");
    setTimeout(() => el.classList.remove("nudge"), 1200);
    const input = el.querySelector("input");
    if (input) setTimeout(() => input.focus({ preventScroll: true }), 350);
  }

  return (
    <div className="sp-actionbar sticky-bottom">
      {children}
      {label &&
        (missing ? (
          <button type="button" className="sp-btn sp-btn--hint sp-btn--lg sp-btn--block" onClick={() => goToGap(missing)}>
            <Icon name="up" />
            {missing.label}
          </button>
        ) : (
          <button type="button" className="sp-btn sp-btn--default sp-btn--lg sp-btn--block" onClick={onNext}>
            {label}
            <Icon name="right" className="flip" />
          </button>
        ))}
    </div>
  );
}
