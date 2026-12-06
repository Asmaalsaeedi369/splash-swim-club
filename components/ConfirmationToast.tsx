"use client";

import { useEffect, useState } from "react";
import { Icon } from "./Icon";

/* A green toast that slides in at the top and hides itself after a few seconds. */
export function ConfirmationToast({
  title,
  message,
  duration = 5000,
}: {
  title: string;
  message?: string;
  duration?: number;
}) {
  const [open, setOpen] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setOpen(false), duration);
    return () => clearTimeout(t);
  }, [duration]);

  if (!open) return null;
  return (
    <div className="sp-toast" role="status" aria-live="polite">
      <span className="sp-toast__disc">
        <Icon name="check" size={16} strokeWidth={2.6} />
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p className="sp-toast__title">{title}</p>
        {message && <p className="sp-toast__msg">{message}</p>}
      </div>
      <button
        type="button"
        className="sp-btn sp-btn--ghost sp-btn--icon sp-btn--round"
        aria-label="Dismiss"
        onClick={() => setOpen(false)}
      >
        <Icon name="x" />
      </button>
    </div>
  );
}
