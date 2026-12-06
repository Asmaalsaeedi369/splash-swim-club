"use client";

import { useEffect, useState } from "react";

/* Booking tracking: finished bookings are kept on this phone (localStorage), no database. */

export interface SavedBooking {
  ref: string; // e.g. SPL-24071
  at: number; // when registered (ms)
  seasonId: string;
  periodId: string;
  shiftId: string;
  kids: { name: string; groupId: string }[];
  total: number;
  pct: number; // discount %
  method: string;
  last4: string;
}

const KEY = "splash-bookings";

/* Sample class dates from the design. */
const CLASS_START: Record<string, Record<string, string>> = {
  winter: { full: "2026-12-06", december: "2026-12-06", january: "2027-01-03", february: "2027-01-31" },
  spring: { full: "2027-03-07", march: "2027-03-07", april: "2027-04-04", may: "2027-05-02" },
};
const SEASON_END: Record<string, string> = { winter: "2027-02-26", spring: "2027-05-28" };
const SHIFT_HM: Record<string, [number, number]> = { morning: [9, 0], afternoon: [15, 30], evening: [18, 0] };

function ymd(str: string, h = 0, m = 0) {
  const [y, mo, d] = str.split("-").map(Number);
  return new Date(y, mo - 1, d, h, m);
}

export function classStart(b: Pick<SavedBooking, "seasonId" | "periodId" | "shiftId">) {
  const [h, m] = SHIFT_HM[b.shiftId] ?? [0, 0];
  const ss = CLASS_START[b.seasonId] ?? CLASS_START.winter;
  return ymd(ss[b.periodId] ?? ss.full, h, m);
}

export function classEnd(b: SavedBooking) {
  if (b.periodId === "full") return ymd(SEASON_END[b.seasonId] ?? SEASON_END.winter, 23, 59);
  const e = classStart(b);
  e.setDate(e.getDate() + 27);
  return e;
}

function daysTo(d: Date) {
  const a = new Date();
  a.setHours(0, 0, 0, 0);
  const b = new Date(d);
  b.setHours(0, 0, 0, 0);
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

export type StatusVariant = "secondary" | "warning" | "success" | "outline";

export function statusOf(b: SavedBooking): { text: string; variant: StatusVariant } {
  const start = classStart(b);
  const d = daysTo(start);
  const now = Date.now();
  if (d > 0) return { text: d === 1 ? "Starts tomorrow" : `Starts in ${d} days`, variant: "secondary" };
  if (now < start.getTime()) return { text: "Starts today", variant: "warning" };
  if (now < classEnd(b).getTime()) return { text: "Classes running", variant: "success" };
  return { text: "Finished", variant: "outline" };
}

export function loadBookings(): SavedBooking[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((b) => b && b.ref && Array.isArray(b.kids)) : [];
  } catch {
    return [];
  }
}

export function addBooking(b: SavedBooking) {
  try {
    localStorage.setItem(KEY, JSON.stringify([b, ...loadBookings()].slice(0, 30)));
  } catch {}
}

export function newRef() {
  return "SPL-" + Math.floor(10000 + Math.random() * 90000);
}

/* Saved bookings, read after the page loads in the browser. */
export function useSavedBookings() {
  const [list, setList] = useState<SavedBooking[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setList(loadBookings());
    setReady(true);
  }, []);
  return { list, ready };
}

export function formatDateTime(ms: number) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(ms));
}

export function formatDay(d: Date) {
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" }).format(d);
}

export function joinNames(names: string[]) {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
