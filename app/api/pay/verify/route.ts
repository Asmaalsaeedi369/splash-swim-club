import { NextResponse, type NextRequest } from "next/server";
import { PaymentError, verifyPayment } from "@/lib/myfatoorah";

export const dynamic = "force-dynamic";

/* The return page sends the paymentId it got back in the address bar.
   That id alone proves nothing: the server asks MyFatoorah directly whether it was paid. */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { paymentId?: unknown };
    const result = await verifyPayment(String(body.paymentId ?? ""));
    return NextResponse.json(result);
  } catch (e) {
    const err = e instanceof PaymentError ? e : new PaymentError("Couldn't check the payment.", 500);
    if (!(e instanceof PaymentError)) console.error(e);
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
}
