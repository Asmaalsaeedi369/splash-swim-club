"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ActionBar } from "@/components/ActionBar";
import { Icon } from "@/components/Icon";
import { Pool } from "@/components/Pool";
import { SeasonCard } from "@/components/SeasonCard";
import { useBooking } from "@/lib/booking";
import { SEASONS } from "@/lib/data";
import { joinNames, statusOf, useSavedBookings } from "@/lib/tracking";

/* Step 1: seasons */
export default function SeasonsPage() {
  const router = useRouter();
  const { booking, update, reset, ready } = useBooking();
  const { list } = useSavedBookings();
  const latest = list[0];

  // Coming from "Book another class": start a fresh booking.
  useEffect(() => {
    if (!ready || !window.location.search.includes("new=1")) return;
    reset();
    window.history.replaceState(null, "", "/");
  }, [ready, reset]);

  function pick(id: string) {
    if (booking.seasonId === id) return;
    // A new season means new periods, so clear what depends on it.
    update({ seasonId: id, periodId: null, paid: false });
  }

  return (
    <main className="screen">
      <section className="sp-hero sp-hero--pool">
        <div className="hero-top">
          <div className="sp-brand">
            <i>
              <Icon name="waves" size={20} />
            </i>
            Splash
          </div>
          <Link href="/bookings" className="hero-icon-btn" aria-label={`My bookings (${list.length})`}>
            <Icon name="cal" size={20} />
            {list.length > 0 && (
              <span key={list.length} className="sp-count pop">
                {list.length}
              </span>
            )}
          </Link>
        </div>
        <h1>Swim class sign-up</h1>
        <p>Pick a season. Done in under a minute.</p>
        <span className="sp-place">
          <Icon name="pin" size={14} />
          [Pool], Kuwait
        </span>
        <Pool />
      </section>

      <div className="content">
        {latest && (
          <Link href="/bookings" className="sp-card track-card fade-up">
            <span className="sp-icontile sp-icontile--primary" style={{ width: 44, height: 44 }}>
              <Icon name="cal" size={20} />
            </span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontWeight: 600 }}>
                {list.length === 1 ? "You have 1 booking" : `You have ${list.length} bookings`}
              </span>
              <span className="sp-hint ellipsis" style={{ display: "block" }}>
                {joinNames(latest.kids.map((k) => k.name))} · {statusOf(latest).text}
              </span>
            </span>
            <span className="link-text">
              View
              <Icon name="right" size={16} className="flip" />
            </span>
          </Link>
        )}

        <section id="seasons">
          <div className="sp-section">
            <h2>Choose a season</h2>
            <span>Step 1 of 5</span>
          </div>
          <div className="stack">
            {SEASONS.map((s) => (
              <SeasonCard key={s.id} season={s} selected={booking.seasonId === s.id} onSelect={() => pick(s.id)} />
            ))}
          </div>
        </section>

        <div className="sp-reward" style={{ alignItems: "flex-start" }}>
          <span className="sp-disc wiggle" style={{ width: 32, height: 32 }}>
            <Icon name="gift" size={16} />
          </span>
          <p style={{ fontSize: 14, lineHeight: 1.625 }}>
            <b>Siblings save.</b> 2 children 10% off, 3 or more 15% off.
          </p>
        </div>
      </div>

      <ActionBar
        label="Next: choose a class"
        missing={booking.seasonId ? null : { label: "Choose a season", targetId: "seasons" }}
        onNext={() => router.push("/class")}
      />
    </main>
  );
}
