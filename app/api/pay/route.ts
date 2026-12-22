import { NextResponse, type NextRequest } from "next/server";
import { PaymentError, config, createPayment, parseChoice } from "@/lib/myfatoorah";

export const dynamic = "force-dynamic";

/* The Pay button posts the parent's choices here. The server works out the price itself,
   asks MyFatoorah for a payment page, and hands back only that page's address. */
export async function POST(req: NextRequest) {
  try {
    const choice = parseChoice(await req.json().catch(() => null));
    // MyFatoorah refuses "localhost" as a return address but accepts 127.0.0.1 (local runs only).
    const origin = req.nextUrl.origin.replace(/^http:\/\/localhost(?=[:/]|$)/, "http://127.0.0.1");
    const webhook =
      config().webhookSecret && origin.startsWith("https://") ? `${origin}/api/myfatoorah/webhook` : undefined;
    const p = await createPayment(choice, `${origin}/pay/return`, webhook);
    return NextResponse.json({ paymentUrl: p.paymentUrl, ref: p.ref, total: p.total, testMode: config().testMode });
  } catch (e) {
    const err = e instanceof PaymentError ? e : new PaymentError("Something went wrong starting the payment.", 500);
    if (!(e instanceof PaymentError)) console.error(e);
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
}
