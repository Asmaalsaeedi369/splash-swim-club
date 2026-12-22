/* Server only: never import this file from a "use client" component. */
import { createHmac, timingSafeEqual } from "node:crypto";

/*
 * MyFatoorah hosted payment page. The API key never reaches the browser, and card details
 * never reach this app: the parent types them on MyFatoorah's own page.
 * This file only talks to MyFatoorah; lib/payments.ts decides what that means for a booking.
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

export type PayMethod = "knet" | "card" | "applepay";
export const METHOD_CODE: Record<PayMethod, string> = { knet: "KNET", card: "CARD", applepay: "APPLE_PAY" };

/* Ask MyFatoorah for a payment page. The amount comes from the booking row, never the browser. */
export async function createInvoice(o: {
  amount: number;
  ref: string;
  method: PayMethod;
  expiresAt: string;
  returnUrl: string;
  webhookUrl?: string;
}) {
  const data = await call<{ InvoiceId: string | number; PaymentURL: string }>("/v3/payments", {
    method: "POST",
    body: {
      PaymentMethod: METHOD_CODE[o.method],
      Order: { Amount: o.amount, Currency: "KWD", ExternalIdentifier: o.ref },
      PaymentExpiry: new Date(o.expiresAt).toISOString().replace(/\.\d+Z$/, "Z"), // page stops working when the hold ends
      IntegrationUrls: { Redirection: o.returnUrl, ...(o.webhookUrl ? { Webhook: o.webhookUrl } : {}) },
      Language: "EN",
    },
  });
  if (!/^https:\/\//.test(data.PaymentURL ?? "")) throw new PaymentError("MyFatoorah didn't return a payment page.");
  return { invoiceId: String(data.InvoiceId), paymentUrl: data.PaymentURL };
}

/* What MyFatoorah says about a payment, in one shape whichever API answered. */
export interface GatewayResult {
  invoiceId: string;
  paymentId: string | null;
  invoiceStatus: string; // PAID | PENDING | CANCELED
  txStatus: string; // SUCCESS | FAILED | CANCELED | INPROGRESS | AUTHORIZE | ""
  amount: number | null;
  currency: string;
  last4: string | null;
  reason: string | null;
}

const last4 = (n?: string | null) => {
  const d = (n ?? "").replace(/\D/g, "");
  return d.length >= 4 ? d.slice(-4) : null;
};

/* After the redirect (we only have the paymentId): v3 Get Payment Details. */
export async function lookupByPaymentId(paymentId: string): Promise<GatewayResult> {
  if (!/^[A-Za-z0-9-]{4,64}$/.test(paymentId)) throw new PaymentError("That payment reference doesn't look right.", 400);
  let d: {
    Invoice?: { Id?: string | number; Status?: string };
    Transaction?: { Status?: string; PaymentId?: string; Card?: { Number?: string | null } | null; Error?: { Message?: string } | null };
    Amount?: { BaseCurrency?: string; ValueInBaseCurrency?: number | string };
  };
  try {
    d = await call(`/v3/payments/${encodeURIComponent(paymentId)}`, { method: "GET" });
  } catch (e) {
    if (e instanceof PaymentError && e.status === 503) throw e;
    throw new PaymentError("We couldn't find that payment with MyFatoorah. Nothing was marked as paid.", 404);
  }
  const amount = Number(d.Amount?.ValueInBaseCurrency);
  return {
    invoiceId: String(d.Invoice?.Id ?? ""),
    paymentId: d.Transaction?.PaymentId ?? paymentId,
    invoiceStatus: (d.Invoice?.Status ?? "").toUpperCase(),
    txStatus: (d.Transaction?.Status ?? "").toUpperCase(),
    amount: Number.isFinite(amount) ? amount : null,
    currency: d.Amount?.BaseCurrency ?? "",
    last4: last4(d.Transaction?.Card?.Number),
    reason: d.Transaction?.Error?.Message ?? null,
  };
}

/* For the reconcile job (we only have the invoice id): v2 GetPaymentStatus with KeyType InvoiceId. */
export async function lookupByInvoiceId(invoiceId: string): Promise<GatewayResult> {
  const d = await call<{
    InvoiceId?: number | string;
    InvoiceStatus?: string;
    InvoiceValue?: number | string;
    InvoiceTransactions?: { TransactionStatus?: string; PaymentId?: string; Currency?: string; CardNumber?: string; Error?: string | null }[];
  }>("/v2/GetPaymentStatus", { method: "POST", body: { Key: invoiceId, KeyType: "InvoiceId" } });
  const txs = d.InvoiceTransactions ?? [];
  const norm = (s?: string) => {
    const v = (s ?? "").toUpperCase();
    return v === "SUCCSS" || v === "SUCCESS" ? "SUCCESS" : v === "CANCELLED" ? "CANCELED" : v;
  };
  const tx = txs.find((t) => norm(t.TransactionStatus) === "SUCCESS") ?? txs[txs.length - 1];
  const amount = Number(d.InvoiceValue);
  return {
    invoiceId: String(d.InvoiceId ?? invoiceId),
    paymentId: tx?.PaymentId ?? null,
    invoiceStatus: (d.InvoiceStatus ?? "").toUpperCase(),
    txStatus: norm(tx?.TransactionStatus),
    amount: Number.isFinite(amount) ? amount : null,
    currency: tx?.Currency ?? "KWD",
    last4: last4(tx?.CardNumber),
    reason: tx?.Error ?? null,
  };
}

/* ---- MyFatoorah's webhook, signed with the portal's webhook secret ---- */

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
