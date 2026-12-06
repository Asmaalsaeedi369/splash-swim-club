"use client";

import { useRouter } from "next/navigation";
import { ActionBar } from "@/components/ActionBar";
import { Avatar } from "@/components/Avatar";
import { BookingSummary } from "@/components/BookingSummary";
import { BringList } from "@/components/BringList";
import { ConfirmationToast } from "@/components/ConfirmationToast";
import { Icon } from "@/components/Icon";
import { useBooking, useStepGuard, useSummary } from "@/lib/booking";
import { CHILD_KIDS, formatKWD } from "@/lib/data";
import { joinNames } from "@/lib/tracking";

/* Confirmation */
export default function DonePage() {
  const router = useRouter();
  const ready = useStepGuard("done");
  const { booking } = useBooking();
  const s = useSummary();
  if (!ready || !booking.paid) return null;

  const names = booking.children.map((c) => c.name.trim());
  const verb = names.length === 1 ? "is" : "are";

  return (
    <main className="screen">
      <ConfirmationToast title="Payment received" message={`${formatKWD(s.total)} · booking confirmed`} />

      <div className="content">
        <div className="sp-result">
          <div className="disc disc--ok pop">
            <svg className="draw-check" width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </div>
          <h1>You&apos;re enrolled!</h1>
          <p>
            {joinNames(names)} {verb} booked for {s.season?.name.toLowerCase()}, {s.shift?.name.toLowerCase()}s{" "}
            {s.shift?.time}.
          </p>
          <div className="sp-stack" style={{ justifyContent: "center", marginTop: 16 }}>
            {names.map((_, i) => (
              <Avatar key={i} src={CHILD_KIDS[i % CHILD_KIDS.length]} size={44} />
            ))}
          </div>
        </div>

        <div className="sp-note">
          <Icon name="cal" size={18} className="text-primary" />
          <span>
            Booking <b className="tnum" dir="ltr">{booking.lastRef}</b> is saved on this phone. Check it any time in My
            bookings.
          </span>
        </div>

        <BookingSummary />
        <BringList />
      </div>

      <ActionBar label="Book another class" onNext={() => router.push("/?new=1")}>
        <button type="button" className="sp-btn sp-btn--outline sp-btn--lg sp-btn--block" onClick={() => router.push("/bookings")}>
          <Icon name="cal" />
          Track this booking
        </button>
      </ActionBar>
    </main>
  );
}
