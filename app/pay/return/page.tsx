"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ActionBar } from "@/components/ActionBar";
import { Icon } from "@/components/Icon";
import { type PayMethod, useBooking } from "@/lib/booking";
import { addBooking, loadBookings } from "@/lib/tracking";

interface Paid {
  status: "paid";
  ref: string;
  choice: { seasonId: string; periodId: string; shiftId: string; groupIds: string[]; method: PayMethod };
  total: number;
  pct: number;
  last4: string;
}
type Result = Paid | { status: "unpaid"; message: string } | { error: string };

/* MyFatoorah sends the parent back here with ?paymentId=…
   That id is only a claim: the server checks it with MyFatoorah before anything is marked paid. */
export default function PayReturnPage() {
  const router = useRouter();
  const { booking, ready, update } = useBooking();
  const [problem, setProblem] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    const paymentId = new URLSearchParams(window.location.search).get("paymentId");
    if (!paymentId) {
      setProblem("No payment came back from MyFatoorah. Nothing was charged.");
      return;
    }
    (async () => {
      let r: Result;
      try {
        const res = await fetch("/api/pay/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ paymentId }),
        });
        r = (await res.json().catch(() => ({ error: "Couldn't check the payment." }))) as Result;
      } catch {
        r = { error: "Couldn't reach the server to check the payment. Check your connection and reload this page." };
      }
      if ("error" in r) return setProblem(r.error);
      if (r.status !== "paid") return setProblem(r.message);

      // Paid and confirmed by MyFatoorah. Names never left the phone; fall back if this tab lost them.
      const c = r.choice;
      const same =
        booking.seasonId === c.seasonId &&
        booking.periodId === c.periodId &&
        booking.shiftId === c.shiftId &&
        booking.children.map((k) => k.groupId).join(",") === c.groupIds.join(",");
      const children = c.groupIds.map((groupId, i) => ({
        name: (same && booking.children[i]?.name.trim()) || `Child ${i + 1}`,
        groupId,
      }));
      if (!loadBookings().some((b) => b.ref === r.ref)) {
        addBooking({
          ref: r.ref,
          at: Date.now(),
          seasonId: c.seasonId,
          periodId: c.periodId,
          shiftId: c.shiftId,
          kids: children.map((k) => ({ name: k.name, groupId: k.groupId })),
          total: r.total,
          pct: r.pct,
          method: c.method,
          last4: r.last4,
        });
      }
      update({
        seasonId: c.seasonId,
        periodId: c.periodId,
        shiftId: c.shiftId,
        groupIds: Array.from(new Set(c.groupIds)),
        children,
        method: c.method,
        paid: true,
        lastRef: r.ref,
      });
      router.replace("/done");
    })();
  }, [ready, booking.children, update, router]);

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
          label={canRetry ? "Try again" : "Back to seasons"}
          onNext={() => router.replace(canRetry ? "/pay" : "/")}
        />
      )}
    </main>
  );
}
