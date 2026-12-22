/* Server only. Turn an error into a JSON answer without leaking internals. */
import { NextResponse } from "next/server";
import { PaymentError } from "./myfatoorah";

export function errorResponse(e: unknown, fallback: string) {
  const err = e instanceof PaymentError ? e : new PaymentError(fallback, 500);
  if (!(e instanceof PaymentError)) console.error(e);
  return NextResponse.json({ error: err.message }, { status: err.status });
}
