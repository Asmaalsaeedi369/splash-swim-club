/* Server only: never import this file from a "use client" component. */
import { createHmac, timingSafeEqual } from "node:crypto";
import { GROUPS, MAX_CHILDREN, SEASONS, SHIFTS, quote } from "./data";

/*
 * MyFatoorah hosted payment page (API v3), used only on the server.
 * The API key never reaches the browser, and card details never reach this app:
 * the parent types them on MyFatoorah's own page.
 */

const TEST_URL = "https://apitest.myfatoorah.com";

export function config() {
  const apiKey = process.env.MYFATOORAH_API_KEY ?? "";
  const baseUrl = (process.env.MYFATOORAH_BASE_URL || TEST_URL).replace(/\/+$/, "");
  return { apiKey, baseUrl, testMode: baseUrl === TEST_URL, webhookSecret: process.env.MYFATOORAH_WEBHOOK_SECRET ?? "" };
}

export class PaymentError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
  }
}

async function call<T>(path: string, init: { method: "GET" | "POST"; body?: unknown }): Promise<T> {
  const { apiKey, baseUrl } = config();
  if (!apiKey) throw new PaymentError("Payments aren't set up yet: MYFATOORAH_API_KEY is missing.", 503);
  let res: Response;
  try {
    res = await fetch(baseUrl + path, {
      method: init.method,
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", Accept: "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
    });
  } catch {
    throw new PaymentError("Couldn't reach MyFatoorah. Please try again.");
  }
  const text = await res.text();
  let json: { IsSuccess?: boolean | string; Message?: string; ValidationErrors?: { Name?: string; Error?: string }[] | null; Data?: T } = {};
  try {
    json = JSON.parse(text);
  } catch {}
  const ok = res.ok && String(json.IsSuccess).toLowerCase() === "true" && json.Data;
  if (!ok) {
    const detail = json.ValidationErrors?.map((v) => v.Error).filter(Boolean).join(" ") || json.Message || `HTTP ${res.status}`;
    console.error(`MyFatoorah ${init.method} ${path} failed:`, detail);
    throw new PaymentError(`MyFatoorah: ${detail}`, res.status === 404 ? 404 : 502);
  }
  return json.Data as T;
}

/* ---- What the browser sends: choices only, never a price ---- */

export type PayMethod = "knet" | "card" | "applepay";

export interface BookingChoice {
  seasonId: string;
  periodId: string;
  shiftId: string;
  groupIds: string[]; // one per child (children's names stay on the phone)
  method: PayMethod;
}

const METHOD_CODE: Record<PayMethod, string> = { knet: "KNET", card: "CARD", applepay: "APPLE_PAY" };

export function parseChoice(body: unknown): BookingChoice {
  const b = (body ?? {}) as Record<string, unknown>;
  const seasonId = String(b.seasonId ?? "");
  const periodId = String(b.periodId ?? "");
  const shiftId = String(b.shiftId ?? "");
  const method = String(b.method ?? "") as PayMethod;
  const groupIds = Array.isArray(b.groupIds) ? b.groupIds.map(String) : [];
  const season = SEASONS.find((s) => s.id === seasonId);
  if (!season || season.status === "soon") throw new PaymentError("That season isn't open for sign-up.", 400);
  if (!quote(seasonId, periodId, 1).period) throw new PaymentError("Unknown period.", 400);
  if (!SHIFTS.some((s) => s.id === shiftId)) throw new PaymentError("Unknown time of day.", 400);
  if (groupIds.length < 1 || groupIds.length > MAX_CHILDREN || !groupIds.every((g) => GROUPS.some((x) => x.id === g)))
    throw new PaymentError("Check the children's groups.", 400);
  if (!(method in METHOD_CODE)) throw new PaymentError("Unknown payment method.", 400);
  return { seasonId, periodId, shiftId, groupIds, method };
}

/* The booking rides along with the payment (MetaData), so the return trip needs no database. */
function toMeta(c: BookingChoice) {
  return { UDF1: `${c.seasonId}|${c.periodId}|${c.shiftId}`, UDF2: c.groupIds.join(","), UDF3: c.method };
}

function fromMeta(meta: Record<string, string | null | undefined> | null | undefined): BookingChoice | null {
  if (!meta?.UDF1 || !meta.UDF2) return null;
  const [seasonId, periodId, shiftId] = meta.UDF1.split("|");
  try {
    return parseChoice({ seasonId, periodId, shiftId, groupIds: meta.UDF2.split(","), method: meta.UDF3 || "card" });
  } catch {
    return null;
  }
}

export function newRef() {
  return "SPL-" + Math.floor(10000 + Math.random() * 90000);
}

/* Step 1: ask MyFatoorah for a payment page. Returns where to send the parent. */
export async function createPayment(c: BookingChoice, returnUrl: string, webhookUrl?: string) {
  const { total } = quote(c.seasonId, c.periodId, c.groupIds.length);
  const ref = newRef();
  const data = await call<{ InvoiceId: string | number; PaymentURL: string }>("/v3/payments", {
    method: "POST",
    body: {
      PaymentMethod: METHOD_CODE[c.method],
      Order: { Amount: total, Currency: "KWD", ExternalIdentifier: ref },
      IntegrationUrls: { Redirection: returnUrl, ...(webhookUrl ? { Webhook: webhookUrl } : {}) },
      Language: "EN",
      MetaData: toMeta(c),
    },
  });
  if (!/^https:\/\//.test(data.PaymentURL ?? "")) throw new PaymentError("MyFatoorah didn't return a payment page.");
  return { ref, invoiceId: String(data.InvoiceId), paymentUrl: data.PaymentURL, total };
}

/* ---- Step 2: after the parent comes back, ask MyFatoorah what really happened ---- */

interface PaymentDetails {
  Invoice?: {
    Id?: string | number;
    Status?: string;
    ExternalIdentifier?: string | null;
    MetaData?: Record<string, string | null> | null;
  };
  Transaction?: {
    Status?: string;
    PaymentId?: string;
    PaymentMethod?: string;
    Card?: { Number?: string | null } | null;
    Error?: { Code?: string; Message?: string } | null;
  };
  Amount?: { BaseCurrency?: string; ValueInBaseCurrency?: number | string };
}

export type Verified =
  | {
      status: "paid";
      ref: string;
      invoiceId: string;
      paymentId: string;
      choice: BookingChoice;
      total: number;
      pct: number;
      last4: string;
      methodName: string;
    }
  | { status: "unpaid"; message: string };

export async function verifyPayment(paymentId: string): Promise<Verified> {
  if (!/^[A-Za-z0-9-]{4,64}$/.test(paymentId)) throw new PaymentError("That payment reference doesn't look right.", 400);
  let d: PaymentDetails;
  try {
    d = await call<PaymentDetails>(`/v3/payments/${encodeURIComponent(paymentId)}`, { method: "GET" });
  } catch (e) {
    if (e instanceof PaymentError && e.status === 503) throw e;
    throw new PaymentError("We couldn't find that payment with MyFatoorah. Nothing was marked as paid.", 404);
  }

  const invoicePaid = d.Invoice?.Status?.toUpperCase() === "PAID";
  const txOk = d.Transaction?.Status?.toUpperCase() === "SUCCESS";
  if (!invoicePaid || !txOk) {
    return {
      status: "unpaid",
      message: d.Transaction?.Error?.Message || "The payment wasn't completed. Nothing was charged.",
    };
  }

  // Paid, but was it a Splash booking, for the right amount?
  const choice = fromMeta(d.Invoice?.MetaData);
  const ref = d.Invoice?.ExternalIdentifier ?? "";
  if (!choice || !/^SPL-\d{5}$/.test(ref)) throw new PaymentError("This payment isn't a Splash booking.", 409);
  const q = quote(choice.seasonId, choice.periodId, choice.groupIds.length);
  const paid = Number(d.Amount?.ValueInBaseCurrency);
  if (d.Amount?.BaseCurrency !== "KWD" || Math.abs(paid - q.total) > 0.0005) {
    console.error(`Amount mismatch for ${ref}: paid ${paid} ${d.Amount?.BaseCurrency}, expected ${q.total} KWD`);
    throw new PaymentError("The amount paid doesn't match the booking. Please contact the club.", 409);
  }

  const digits = (d.Transaction?.Card?.Number ?? "").replace(/\D/g, "");
  return {
    status: "paid",
    ref,
    invoiceId: String(d.Invoice?.Id ?? ""),
    paymentId: d.Transaction?.PaymentId ?? paymentId,
    choice,
    total: q.total,
    pct: Math.round(q.rate * 100),
    last4: digits.length >= 4 ? digits.slice(-4) : "",
    methodName: d.Transaction?.PaymentMethod ?? "",
  };
}

/* ---- Step 3 (backup): MyFatoorah's webhook, signed with the portal's webhook secret ---- */

type Flat = Record<string, unknown>;

function pick(obj: Flat, path: string): string {
  const v = path.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Flat)[k] : undefined), obj);
  return v === null || v === undefined ? "" : String(v);
}

/* Fields MyFatoorah signs for PAYMENT_STATUS_CHANGED, in its documented order. */
const SIGNED_FIELDS = ["Invoice.Id", "Invoice.Status", "Transaction.Status", "Transaction.PaymentId", "Invoice.ExternalIdentifier"];

export function webhookSignatureOk(data: Flat, signature: string): boolean {
  const { webhookSecret } = config();
  if (!webhookSecret || !signature) return false;
  const message = SIGNED_FIELDS.map((f) => `${f}=${pick(data, f)}`).join(",");
  const expected = createHmac("sha256", Buffer.from(webhookSecret, "utf8")).update(message, "utf8").digest("base64");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature.trim());
  return a.length === b.length && timingSafeEqual(a, b);
}
