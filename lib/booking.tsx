"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { GROUPS, SEASONS, SHIFTS, quote } from "./data";

export interface Child {
  name: string;
  groupId: string | null;
}

export type PayMethod = "knet" | "card" | "applepay";

export interface Booking {
  seasonId: string | null;
  periodId: string | null;
  shiftId: string | null;
  groupIds: string[];
  children: Child[];
  method: PayMethod | null;
  paid: boolean;
  lastRef: string | null; // reference of the booking just paid, for tracking
  bookingId: string | null; // the saved booking on the server (unpaid until MyFatoorah confirms)
  bookingKey: string | null; // which choices that saved booking was made from
}

/* A fingerprint of everything that sets the price, so changed choices get a fresh booking. */
export function bookingKeyOf(b: Booking) {
  return JSON.stringify([b.seasonId, b.periodId, b.shiftId, b.children.map((c) => [c.name.trim(), c.groupId])]);
}

const EMPTY: Booking = {
  seasonId: null,
  periodId: null,
  shiftId: null,
  groupIds: [],
  children: [{ name: "", groupId: null }],
  method: "knet",
  paid: false,
  lastRef: null,
  bookingId: null,
  bookingKey: null,
};

const KEY = "splash-booking";

interface Ctx {
  booking: Booking;
  ready: boolean;
  update: (patch: Partial<Booking> | ((b: Booking) => Partial<Booking>)) => void;
  reset: () => void;
}

const BookingContext = createContext<Ctx | null>(null);

export function BookingProvider({ children }: { children: React.ReactNode }) {
  const [booking, setBooking] = useState<Booking>(EMPTY);
  const [ready, setReady] = useState(false);

  // Kept only in this browser tab (no database yet).
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(KEY);
      if (saved) setBooking({ ...EMPTY, ...JSON.parse(saved) });
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) sessionStorage.setItem(KEY, JSON.stringify(booking));
  }, [booking, ready]);

  const update = useCallback<Ctx["update"]>((patch) => {
    setBooking((b) => ({ ...b, ...(typeof patch === "function" ? patch(b) : patch) }));
  }, []);

  const reset = useCallback(() => setBooking(EMPTY), []);

  const value = useMemo(() => ({ booking, ready, update, reset }), [booking, ready, update, reset]);
  return <BookingContext.Provider value={value}>{children}</BookingContext.Provider>;
}

export function useBooking() {
  const ctx = useContext(BookingContext);
  if (!ctx) throw new Error("useBooking must be used inside BookingProvider");
  return ctx;
}

/* Everything derived from the booking: names, prices, what's still missing. */
export function useSummary() {
  const { booking } = useBooking();
  const season = SEASONS.find((s) => s.id === booking.seasonId) ?? null;
  const shift = SHIFTS.find((s) => s.id === booking.shiftId) ?? null;
  const groups = GROUPS.filter((g) => booking.groupIds.includes(g.id));
  const count = booking.children.length;
  const q = quote(season?.id ?? "", booking.periodId ?? "", count);
  const period = season ? q.period : null;
  const { price, subtotal, rate, discount, total } = q;

  const classDone = !!(season && period && shift && groups.length);
  const childrenDone =
    classDone && booking.children.every((c) => c.name.trim() && c.groupId && booking.groupIds.includes(c.groupId));

  return { season, period, shift, groups, count, price, subtotal, rate, discount, total, classDone, childrenDone };
}

/* Send the parent back to the first step they haven't finished. */
export function useStepGuard(step: "class" | "children" | "discount" | "pay" | "done") {
  const { booking, ready } = useBooking();
  const s = useSummary();
  const router = useRouter();
  useEffect(() => {
    if (!ready) return;
    if (step === "done") {
      if (!booking.paid) router.replace("/");
      return;
    }
    if (!s.season) return router.replace("/");
    if (step === "class") return;
    if (!s.classDone) return router.replace("/class");
    if (step === "children") return;
    if (!s.childrenDone) return router.replace("/children");
  }, [ready, step, booking.paid, s.season, s.classDone, s.childrenDone, router]);
  return ready;
}
