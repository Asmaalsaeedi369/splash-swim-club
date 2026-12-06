"use client";

import { useRouter } from "next/navigation";
import { ActionBar } from "@/components/ActionBar";
import { BookingSummary } from "@/components/BookingSummary";
import { DiscountBadge } from "@/components/DiscountBadge";
import { DiscountTiers } from "@/components/DiscountTiers";
import { Icon } from "@/components/Icon";
import { StepHeader } from "@/components/StepHeader";
import { useStepGuard, useSummary } from "@/lib/booking";
import { formatKWD } from "@/lib/data";

/* Step 4: family discount */
export default function DiscountPage() {
  const router = useRouter();
  const ready = useStepGuard("discount");
  const s = useSummary();
  if (!ready || !s.childrenDone) return null;

  const pct = Math.round(s.rate * 100);

  return (
    <main className="screen">
      <StepHeader step={4} title="Your family discount" backHref="/children" badge={<DiscountBadge rate={s.rate} />} />

      <div className="content">
        {s.rate > 0 ? (
          <div className="sp-reward pop" role="status">
            <span className="sp-disc wiggle">
              <Icon name="star" size={20} />
            </span>
            <div>
              <p style={{ fontWeight: 600 }}>Family reward unlocked: {pct}% off</p>
              <p style={{ fontSize: 13, opacity: 0.9 }}>
                You save {formatKWD(s.discount)}.{" "}
                {s.count === 2 ? "3 kids = 15%." : "That's our best rate."}
              </p>
            </div>
          </div>
        ) : (
          <div className="sp-reward" style={{ alignItems: "flex-start" }}>
            <span className="sp-disc" style={{ width: 32, height: 32 }}>
              <Icon name="gift" size={16} />
            </span>
            <div style={{ display: "grid", gap: 8 }}>
              <p style={{ fontSize: 14, lineHeight: 1.625 }}>
                <b>Siblings save.</b> Add a second child for 10% off, or 3 or more for 15% off.
              </p>
              <button
                type="button"
                className="sp-btn sp-btn--outline sp-btn--sm"
                style={{ width: "fit-content" }}
                onClick={() => router.push("/children")}
              >
                <Icon name="plus" size={16} />
                Add a child
              </button>
            </div>
          </div>
        )}

        <section>
          <div className="sp-section">
            <h2>Sibling discount</h2>
            <span>On the whole booking</span>
          </div>
          <DiscountTiers count={s.count} />
        </section>

        <BookingSummary />
      </div>

      <ActionBar label="Review & pay" onNext={() => router.push("/pay")} />
    </main>
  );
}
