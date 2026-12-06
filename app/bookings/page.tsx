"use client";

import { useRouter } from "next/navigation";
import { ActionBar } from "@/components/ActionBar";
import { BookingCard } from "@/components/BookingCard";
import { Icon } from "@/components/Icon";
import { useBooking } from "@/lib/booking";
import { useSavedBookings } from "@/lib/tracking";

/* My bookings: every booking made on this phone, with its status and timeline. */
export default function BookingsPage() {
  const router = useRouter();
  const { booking } = useBooking();
  const { list, ready } = useSavedBookings();
  // After a finished booking, going home starts a fresh one.
  const home = booking.paid ? "/?new=1" : "/";

  return (
    <main className="screen">
      <header className="sp-header sticky-top">
        <div className="plain-header">
          <button
            type="button"
            className="sp-btn sp-btn--outline sp-btn--icon sp-btn--round"
            aria-label="Go back"
            onClick={() => router.push(home)}
          >
            <Icon name="left" size={20} className="flip" />
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1>My bookings</h1>
            <p style={{ fontSize: 12 }} className="muted">
              Kept on this phone only
            </p>
          </div>
        </div>
      </header>

      <div className="content">
        {ready &&
          (list.length ? (
            <div className="stack" style={{ gap: 16 }}>
              {list.map((b) => (
                <BookingCard key={b.ref} booking={b} isNew={b.ref === booking.lastRef} />
              ))}
            </div>
          ) : (
            <div className="empty-state fade-up">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="bob" src="/kids/kid-pink.svg" width={80} height={92} alt="" style={{ margin: "0 auto" }} />
              <h2>No bookings yet</h2>
              <p className="sp-hint" style={{ marginTop: 4, fontSize: 14 }}>
                When you book a class it shows up here, with the day you registered and when classes start.
              </p>
            </div>
          ))}
      </div>

      <ActionBar label={list.length ? "Book another class" : "Book a class"} onNext={() => router.push(home)} />
    </main>
  );
}
