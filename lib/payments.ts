/* Server only: never import this file from a "use client" component. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { GROUPS, MAX_CHILDREN, SEASONS, SHIFTS, quote } from "./data";
import {
  METHOD_CODE,
  PaymentError,
  createInvoice,
  lookupByInvoiceId,
  lookupByPaymentId,
  type GatewayResult,
  type PayMethod,
} from "./myfatoorah";

/*
 * Bookings and their payment lifecycle, stored in Supabase (schema "splash").
 * The state rules live in the database functions (supabase/migrations); this file feeds them
 * facts: what the parent chose, and what MyFatoorah says happened.
 */

export const HOLD_MINUTES = 30; // how long a spot is held while the parent pays

let client: SupabaseClient | null = null;
function db() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new PaymentError("Bookings aren't set up yet: SUPABASE_URL or SUPABASE_SECRET_KEY is missing.", 503);
  client ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await db().rpc(fn, args);
  if (error) {
    console.error(`Supabase ${fn} failed:`, error.message);
    throw new PaymentError("Couldn't save the booking. Please try again.", 503);
  }
  return data as T;
}

export type BookingStatus = "unpaid" | "payment_pending" | "paid" | "failed" | "expired";

export interface BookingSummary {
  id: string;
  ref: string;
  status: BookingStatus;
  seasonId: string;
  periodId: string;
  shiftId: string;
  amount: number;
  currency: string;
  discountPct: number;
  holdExpiresAt: string;
  paidAt: string | null;
  createdAt: string;
  method: PayMethod | null;
  last4: string | null;
  children: { name: string; groupId: string }[];
}

/* ---- Create a booking: the browser sends choices and names, the server sets the price ---- */

export async function createBooking(body: unknown): Promise<BookingSummary> {
  const b = (body ?? {}) as Record<string, unknown>;
  const seasonId = String(b.seasonId ?? "");
  const periodId = String(b.periodId ?? "");
  const shiftId = String(b.shiftId ?? "");
  const kids = Array.isArray(b.children) ? b.children : [];
  const children = kids.map((k) => {
    const c = (k ?? {}) as Record<string, unknown>;
    return { name: String(c.name ?? "").trim().slice(0, 60), groupId: String(c.groupId ?? "") };
  });

  const season = SEASONS.find((s) => s.id === seasonId);
  if (!season || season.status === "soon") throw new PaymentError("That season isn't open for sign-up.", 400);
  if (!quote(seasonId, periodId, 1).period) throw new PaymentError("Unknown period.", 400);
  if (!SHIFTS.some((s) => s.id === shiftId)) throw new PaymentError("Unknown time of day.", 400);
  if (children.length < 1 || children.length > MAX_CHILDREN) throw new PaymentError("A booking needs 1 to 6 children.", 400);
  if (!children.every((c) => c.name && GROUPS.some((g) => g.id === c.groupId)))
    throw new PaymentError("Check each child's name and group.", 400);

  const q = quote(seasonId, periodId, children.length); // the only place the price comes from
  return rpc<BookingSummary>("splash_create_booking", {
    p_season: seasonId,
    p_period: periodId,
    p_shift: shiftId,
    p_children: children,
    p_amount: q.total,
    p_discount_pct: Math.round(q.rate * 100),
    p_hold_minutes: HOLD_MINUTES,
  });
}

/* ---- Pay: event payment_started, then a MyFatoorah invoice for the booking's stored amount ---- */

export type StartResult =
  | { outcome: "redirect"; paymentUrl: string; ref: string }
  | { outcome: "already_paid"; booking: BookingSummary }
  | { outcome: "expired" };

export async function startPayment(bookingId: string, method: string, origin: string): Promise<StartResult> {
  if (!/^[0-9a-f-]{36}$/i.test(bookingId)) throw new PaymentError("Unknown booking.", 404);
  if (!(method in METHOD_CODE)) throw new PaymentError("Unknown payment method.", 400);

  const r = await rpc<
    | { outcome: "not_found" | "expired" }
    | { outcome: "already_paid"; booking: BookingSummary }
    | { outcome: "reuse"; paymentUrl: string; ref: string }
    | { outcome: "new"; attemptId: string; ref: string; amount: number; expiresAt: string }
  >("splash_begin_payment", { p_booking: bookingId, p_method: method });

  switch (r.outcome) {
    case "not_found":
      throw new PaymentError("Unknown booking.", 404);
    case "expired":
      return { outcome: "expired" };
    case "already_paid":
      return { outcome: "already_paid", booking: r.booking };
    case "reuse":
      return { outcome: "redirect", paymentUrl: r.paymentUrl, ref: r.ref };
  }

  const webhookSecret = process.env.MYFATOORAH_WEBHOOK_SECRET;
  try {
    const inv = await createInvoice({
      amount: Number(r.amount),
      ref: r.ref,
      method: method as PayMethod,
      expiresAt: r.expiresAt,
      returnUrl: `${origin}/pay/return`,
      webhookUrl: webhookSecret && origin.startsWith("https://") ? `${origin}/api/myfatoorah/webhook` : undefined,
    });
    await rpc("splash_attach_invoice", { p_attempt: r.attemptId, p_invoice_id: inv.invoiceId, p_payment_url: inv.paymentUrl });
    return { outcome: "redirect", paymentUrl: inv.paymentUrl, ref: r.ref };
  } catch (e) {
    // No payment page was handed out, so nothing can have been charged: payment_failed.
    await rpc("splash_attempt_error", { p_attempt: r.attemptId, p_reason: e instanceof Error ? e.message : "error" }).catch(() => {});
    throw e;
  }
}

/* ---- Record what MyFatoorah says (redirect, webhook or reconcile all end here) ---- */

export type RecordOutcome = "paid" | "duplicate_payment" | "amount_mismatch" | "failed" | "pending" | "unknown_invoice";

async function record(g: GatewayResult, source: "redirect" | "webhook" | "reconcile") {
  return rpc<{ outcome: RecordOutcome; reason?: string | null; booking?: BookingSummary }>("splash_record_result", {
    p_invoice_id: g.invoiceId,
    p_payment_id: g.paymentId,
    p_invoice_status: g.invoiceStatus,
    p_tx_status: g.txStatus,
    p_amount: g.amount,
    p_currency: g.currency,
    p_last4: g.last4,
    p_reason: g.reason,
    p_source: source,
  });
}

export async function confirmByPaymentId(paymentId: string, source: "redirect" | "webhook") {
  const g = await lookupByPaymentId(paymentId); // asks MyFatoorah; the browser's word counts for nothing
  const r = await record(g, source);
  if (r.outcome === "unknown_invoice") throw new PaymentError("This payment isn't a Splash booking.", 404);
  return { ...r, reason: r.reason ?? g.reason };
}

/* Parents who paid and closed the tab, and holds that ran out. */
export async function reconcile() {
  const due = await rpc<{ attempt_id: string; invoice_id: string }[]>("splash_attempts_to_check", {
    p_older_than_minutes: 5,
    p_limit: 50,
  });
  const results: Record<string, string> = {};
  for (const a of due) {
    try {
      results[a.invoice_id] = (await record(await lookupByInvoiceId(a.invoice_id), "reconcile")).outcome;
    } catch (e) {
      results[a.invoice_id] = "check_failed"; // unclear is never failed: try again next run
      console.error("Reconcile check failed for", a.invoice_id, e instanceof Error ? e.message : e);
    }
  }
  const expired = await rpc<number>("splash_expire_due", {});
  return { checked: due.length, results, expired };
}

export async function getBooking(bookingId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(bookingId)) return null;
  return rpc<BookingSummary | null>("splash_get_booking", { p_booking: bookingId });
}
