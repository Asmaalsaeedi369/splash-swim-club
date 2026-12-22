import type { IconName } from "@/components/Icon";

/* Sample data from the design (placeholder club values, not confirmed). */

export type SeasonStatus = "open" | "filling" | "soon";

export interface Season {
  id: string;
  name: string;
  dates: string;
  weeks: number;
  icon: IconName;
  status: SeasonStatus;
  opensNote?: string;
}

export const SEASONS: Season[] = [
  { id: "winter", name: "Winter season", dates: "6 Dec – 26 Feb", weeks: 12, icon: "waves", status: "open" },
  { id: "spring", name: "Spring season", dates: "7 Mar – 28 May", weeks: 12, icon: "flower", status: "filling" },
  { id: "summer", name: "Summer splash camp", dates: "6 Jun – 27 Aug", weeks: 12, icon: "sun", status: "soon", opensNote: "Sign-up opens 1 Apr" },
];

export interface Period {
  id: string;
  name: string;
  weeks: number;
  price: number; // KWD per child
}

const MONTHS: Record<string, string[]> = {
  winter: ["December", "January", "February"],
  spring: ["March", "April", "May"],
  summer: ["June", "July", "August"],
};

export function periodsFor(seasonId: string): Period[] {
  const months = MONTHS[seasonId] ?? [];
  return [
    { id: "full", name: "Full season", weeks: 12, price: 90 },
    ...months.map((m) => ({ id: m.toLowerCase(), name: `${m} only`, weeks: 4, price: 35 })),
  ];
}

export interface Shift {
  id: string;
  name: string;
  time: string;
  icon: IconName;
}

export const SHIFTS: Shift[] = [
  { id: "morning", name: "Morning", time: "9–10 AM", icon: "sunrise" },
  { id: "afternoon", name: "Afternoon", time: "3:30–4:30 PM", icon: "sun" },
  { id: "evening", name: "Evening", time: "6–7 PM", icon: "moon" },
];

export interface Group {
  id: string;
  name: string;
  ages: string;
  kid: string; // character image
}

export const GROUPS: Group[] = [
  { id: "ducklings", name: "Ducklings", ages: "Ages 3–5", kid: "/kids/kid-orange.svg" },
  { id: "dolphins", name: "Dolphins", ages: "Ages 6–8", kid: "/kids/kid-teal.svg" },
  { id: "sharks", name: "Sharks", ages: "Ages 9–12", kid: "/kids/kid-violet.svg" },
];

export type Availability = "open" | "few" | "full";

/* Which groups have space at each time of day. */
const AVAILABILITY: Record<string, Record<string, Availability>> = {
  morning: { ducklings: "few", dolphins: "open", sharks: "open" },
  afternoon: { ducklings: "few", dolphins: "open", sharks: "full" },
  evening: { ducklings: "full", dolphins: "open", sharks: "few" },
};

export function availability(shiftId: string, groupId: string): Availability {
  return AVAILABILITY[shiftId]?.[groupId] ?? "open";
}

/* Avatars for children, in order. */
export const CHILD_KIDS = [
  "/kids/kid-teal.svg",
  "/kids/kid-orange.svg",
  "/kids/kid-violet.svg",
  "/kids/kid-yellow.svg",
  "/kids/kid-pink.svg",
];

/* Sibling discount: 2 kids 10% off, 3 or more 15% off. */
export function discountRate(children: number): number {
  if (children >= 3) return 0.15;
  if (children === 2) return 0.1;
  return 0;
}

/* Price for a booking, worked out the same way in the browser and on the server. */
export function quote(seasonId: string, periodId: string, children: number) {
  const period = periodsFor(seasonId).find((p) => p.id === periodId) ?? null;
  const price = period?.price ?? 0;
  const subtotal = price * children;
  const rate = discountRate(children);
  const discount = Math.round(subtotal * rate * 1000) / 1000;
  return { period, price, subtotal, rate, discount, total: Math.round((subtotal - discount) * 1000) / 1000 };
}

export function formatKWD(amount: number): string {
  return `${amount.toFixed(3)} KWD`;
}

export const MAX_CHILDREN = 6;
