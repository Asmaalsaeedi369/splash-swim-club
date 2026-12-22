"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ActionBar } from "@/components/ActionBar";
import { Icon } from "@/components/Icon";
import { type PayMethod, bookingKeyOf, useBooking } from "@/lib/booking";
import { addBooking, loadBookings } from "@/lib/tracking";

interface ServerBooking {
  id: string;
  ref: string;
  status: "unpaid" | "payment_pending" | "paid" | "failed" | "expired";
  seasonId: string;
  periodId: string;
  shiftId: string;
  amount: number;
  discountPct: number;
  paidAt: string | null;
  method: PayMethod | null;
  last4: string | null;
  children: { name: string; groupId: string }[];
}
interface Answer {
  outcome?: "paid" | "duplicate_payment" | "amount_mismatch" | "failed" | "pending";
  reason?: string | null;
  booking?: ServerBooking | null;
  error?: string;
}

const MESSAGES: Record<string, string> = {
  failed: "The payment wasn't completed. Nothing was charged.",
  pending: "MyFatoorah hasn't confirmed this payment yet. If money left your account, the booking will update by itself.",
  amount_mismatch: "The amount paid doesn't match the booking. The club has been flagged to check it; please contact them.",
};

/* MyFatoorah sends the parent back here with ?paymentId=…
   That id is only a claim: the server asks MyFatoorah, and the database decides the booking's status. */
export default function PayReturnPage() {
  const router = useRouter();
  const { booking, ready, update } = useBooking();
  const [problem, setProblem] = useState<string | null>(null);
  const [canRecheck, setCanRecheck] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    const params = new URLSearchParams(window.location.search);
    const paymentId = params.get("paymentId");
    const bookingId = params.get("booking");
    if (!paymentId && !bookingId) {
      setProblem("No payment came back from MyFatoorah. Nothing was charged.");
      return;
    }
    (async () => {
      let r: Answer;
      try {
        const res = await fetch("/api/pay/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(paymentId ? { paymentId } : { bookingId }),
        });
        r = (await res.json().catch(() => ({ error: "Couldn't check the payment." }))) as Answer;
      } catch {
        r = { error: "Couldn't reach the server to check the payment. Check your connection and try again." };
      }
      if (r.error) {
        setCanRecheck(true);
        return setProblem(r.error);
      }
      const b = r.booking;
      if (!b || b.status !== "paid") {
        setCanRecheck(r.outcome === "pending");
        return setProblem((r.outcome && MESSAGES[r.outcome]) || r.reason || MESSAGES.failed);
      }

      // Paid, as recorded in the database. Keep a copy on this phone for "My bookings".
      if (!loadBookings().some((x) => x.ref === b.ref)) {
        addBooking({
          ref: b.ref,
          at: b.paidAt ? Date.parse(b.paidAt) : Date.now(),
          seasonId: b.seasonId,
          periodId: b.periodId,
          shiftId: b.shiftId,
          kids: b.children,
          total: Number(b.amount),
          pct: b.discountPct,
          method: b.method ?? "card",
          last4: b.last4 ?? "",
        });
      }
      const next = {
        seasonId: b.seasonId,
        periodId: b.periodId,
        shiftId: b.shiftId,
        groupIds: Array.from(new Set(b.children.map((c) => c.groupId))),
        children: b.children,
        method: b.method ?? booking.method,
        paid: true,
        lastRef: b.ref,
        bookingId: b.id,
      };
      update({ ...next, bookingKey: bookingKeyOf({ ...booking, ...next }) });
      router.replace("/done");
    })();
  }, [ready, booking, update, router]);

  const canRetry = !!(booking.seasonId && booking.children.length);

  return (
    <main className="screen">
      <div className="content">
        <div className="sp-result" aria-live="polite">
          {problem ? (
            <>
              <div className="disc disc--fail pop">
                <Icon name="x" size={44} />
              </div>
              <h1>Payment not completed</h1>
              <p>{problem}</p>
            </>
          ) : (
            <>
              <div className="disc disc--wait">
                <Icon name="loader" size={40} className="spin" />
              </div>
              <h1>Checking your payment…</h1>
              <p>Confirming with MyFatoorah. This takes a moment.</p>
            </>
          )}
        </div>
      </div>

      {problem && (
        <ActionBar
          label={canRecheck ? "Check again" : canRetry ? "Try again" : "Back to seasons"}
          onNext={() => (canRecheck ? window.location.reload() : router.replace(canRetry ? "/pay" : "/"))}
        />
      )}
    </main>
  );
}
