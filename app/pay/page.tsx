"use client";

import { useEffect, useState } from "react";
import { ActionBar } from "@/components/ActionBar";
import { BookingSummary } from "@/components/BookingSummary";
import { Chip } from "@/components/Chip";
import { DiscountBadge } from "@/components/DiscountBadge";
import { Icon, type IconName } from "@/components/Icon";
import { PayButton } from "@/components/PayButton";
import { PaymentCard } from "@/components/PaymentCard";
import { StepHeader } from "@/components/StepHeader";
import { type PayMethod, bookingKeyOf, useBooking, useStepGuard, useSummary } from "@/lib/booking";

const METHODS: { id: PayMethod; name: string; icon: IconName }[] = [
  { id: "knet", name: "KNET", icon: "bank" },
  { id: "card", name: "Card", icon: "card" },
  { id: "applepay", name: "Apple Pay", icon: "phone" },
];

const TEST_MODE = process.env.NEXT_PUBLIC_PAYMENTS_LIVE !== "true";

interface PayAnswer {
  paymentUrl?: string;
  expired?: boolean;
  alreadyPaid?: boolean;
}

async function postJSON<T>(url: string, body: unknown, okStatuses: number[] = []): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok && !okStatuses.includes(res.status)) throw new Error(data.error || "Something went wrong. Please try again.");
  return data;
}

/* Step 5: review & pay. The card is typed on MyFatoorah's page, never here. */
export default function PayPage() {
  const ready = useStepGuard("pay");
  const { booking, update } = useBooking();
  const s = useSummary();
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Coming back with the browser's Back button from MyFatoorah: let them pay again.
  useEffect(() => {
    const onShow = () => setPaying(false);
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  if (!ready || !s.childrenDone) return null;
  const method = booking.method ?? "knet";

  /* Save the booking on the server (status: unpaid) unless this exact one is already saved. */
  async function savedBookingId(fresh = false): Promise<string> {
    const key = bookingKeyOf(booking);
    if (!fresh && booking.bookingId && booking.bookingKey === key) return booking.bookingId;
    const data = await postJSON<{ booking?: { id: string } }>("/api/bookings", {
      seasonId: booking.seasonId,
      periodId: booking.periodId,
      shiftId: booking.shiftId,
      children: booking.children.map((c) => ({ name: c.name.trim(), groupId: c.groupId })),
    });
    if (!data.booking) throw new Error("Couldn't save the booking.");
    update({ bookingId: data.booking.id, bookingKey: key });
    return data.booking.id;
  }

  async function pay() {
    setPaying(true);
    setError(null);
    try {
      // Only the booking's id and the chosen method go out: the server takes the amount from the booking row.
      let id = await savedBookingId();
      let data = await postJSON<PayAnswer>("/api/pay", { bookingId: id, method }, [409]);
      if (data.expired) {
        // The 30-minute hold ran out: save a fresh booking and try once more.
        id = await savedBookingId(true);
        data = await postJSON<PayAnswer>("/api/pay", { bookingId: id, method });
      }
      if (data.alreadyPaid) {
        window.location.assign(`/pay/return?booking=${encodeURIComponent(id)}`);
        return;
      }
      if (!data.paymentUrl) throw new Error("Couldn't start the payment.");
      update({ paid: false, lastRef: null });
      window.location.assign(data.paymentUrl); // off to MyFatoorah's secure page
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't start the payment.");
      setPaying(false);
    }
  }

  return (
    <main className="screen">
      <StepHeader step={5} title="Review & pay" backHref="/discount" badge={<DiscountBadge rate={s.rate} />} />

      <div className="content">
        <BookingSummary />

        <section>
          <div className="sp-section">
            <h2>Payment method</h2>
            {TEST_MODE && <span className="sp-badge sp-badge--warning">Test mode</span>}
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

          <div className="fade-up" key={method} style={{ marginTop: 12, display: "grid", gap: 12 }}>
            {method !== "applepay" && <PaymentCard theme={method} number="" expiry="" />}
            <div className="sp-note">
              <Icon name="lock" size={18} className="text-primary" />
              <span>
                {method === "applepay"
                  ? "You'll confirm with Face ID or Touch ID on MyFatoorah's secure page."
                  : method === "knet"
                    ? "Next you'll go to MyFatoorah's secure KNET page to enter your card. Splash never sees your card details."
                    : "Next you'll go to MyFatoorah's secure page to enter your card. Splash never sees your card details."}
              </span>
            </div>
            {TEST_MODE && (
              <p className="sp-hint" style={{ margin: 0 }}>
                Test mode: no real money moves. Use a MyFatoorah test card, not a real one.
              </p>
            )}
            {error && (
              <p className="sp-error" role="alert" style={{ margin: 0 }}>
                {error}
              </p>
            )}
          </div>
        </section>
      </div>

      <ActionBar>
        <PayButton amount={s.total} loading={paying} onPay={pay} />
      </ActionBar>
    </main>
  );
}
