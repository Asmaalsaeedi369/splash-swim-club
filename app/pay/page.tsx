"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ActionBar } from "@/components/ActionBar";
import { BookingSummary } from "@/components/BookingSummary";
import { CardDetails, EMPTY_CARD, cardIssue, type CardFields } from "@/components/CardDetails";
import { Chip } from "@/components/Chip";
import { DiscountBadge } from "@/components/DiscountBadge";
import { Icon, type IconName } from "@/components/Icon";
import { PayButton } from "@/components/PayButton";
import { StepHeader } from "@/components/StepHeader";
import { type PayMethod, useBooking, useStepGuard, useSummary } from "@/lib/booking";
import { addBooking, newRef } from "@/lib/tracking";

const METHODS: { id: PayMethod; name: string; icon: IconName }[] = [
  { id: "knet", name: "KNET", icon: "bank" },
  { id: "card", name: "Card", icon: "card" },
  { id: "applepay", name: "Apple Pay", icon: "phone" },
];

/* Step 5: review & pay (prototype: nothing is charged) */
export default function PayPage() {
  const router = useRouter();
  const ready = useStepGuard("pay");
  const { booking, update } = useBooking();
  const s = useSummary();
  const [paying, setPaying] = useState(false);
  // Card fields stay in memory on this screen only; they are never saved.
  const [knet, setKnet] = useState<CardFields>(EMPTY_CARD);
  const [card, setCard] = useState<CardFields>(EMPTY_CARD);
  if (!ready || !s.childrenDone) return null;

  const method = booking.method ?? "knet";
  const issue = method === "knet" ? cardIssue("knet", knet) : method === "card" ? cardIssue("card", card) : null;

  function pay() {
    setPaying(true);
    const ref = newRef();
    const last4 = method === "knet" ? knet.num.slice(-4) : method === "card" ? card.num.slice(-4) : "";
    setTimeout(() => {
      addBooking({
        ref,
        at: Date.now(),
        seasonId: booking.seasonId!,
        periodId: booking.periodId!,
        shiftId: booking.shiftId!,
        kids: booking.children.map((c) => ({ name: c.name.trim(), groupId: c.groupId! })),
        total: s.total,
        pct: Math.round(s.rate * 100),
        method,
        last4,
      });
      update({ paid: true, lastRef: ref });
      router.push("/done");
    }, 1400);
  }

  return (
    <main className="screen">
      <StepHeader step={5} title="Review & pay" backHref="/discount" badge={<DiscountBadge rate={s.rate} />} />

      <div className="content">
        <BookingSummary />

        <section>
          <div className="sp-section">
            <h2>Payment method</h2>
          </div>
          <div className="grid-3" role="radiogroup" aria-label="Payment method">
            {METHODS.map((m) => {
              const on = method === m.id;
              return (
                <Chip key={m.id} layout="tile" selected={on} onSelect={() => update({ method: m.id })}>
                  <span style={{ color: on ? "var(--primary)" : "var(--muted-foreground)" }}>
                    <Icon name={m.icon} size={22} />
                  </span>
                  <span style={{ fontWeight: 500 }}>{m.name}</span>
                </Chip>
              );
            })}
          </div>
          <div style={{ marginTop: 12 }}>
            {method === "applepay" ? (
              <div className="sp-card sp-card--pad fade-up" style={{ display: "flex", alignItems: "center", gap: 12, background: "color-mix(in srgb, var(--muted) 40%, var(--card))" }}>
                <Icon name="phone" size={20} className="muted" />
                You&apos;ll confirm with Face ID or Touch ID after tapping Pay.
              </div>
            ) : method === "knet" ? (
              <CardDetails kind="knet" value={knet} onChange={setKnet} />
            ) : (
              <CardDetails kind="card" value={card} onChange={setCard} />
            )}
          </div>
        </section>
      </div>

      <ActionBar label={issue ? "Pay" : undefined} missing={issue}>
        {!issue && <PayButton amount={s.total} loading={paying} onPay={pay} />}
      </ActionBar>
    </main>
  );
}
