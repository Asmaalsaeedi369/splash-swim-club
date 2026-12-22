import { NextResponse, type NextRequest } from "next/server";
import { config } from "@/lib/myfatoorah";
import { startPayment } from "@/lib/payments";
import { errorResponse } from "@/lib/respond";

export const dynamic = "force-dynamic";

/* The Pay button sends only { bookingId, method }. The amount comes from the booking row. */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { bookingId?: unknown; method?: unknown };
    // MyFatoorah refuses "localhost" as a return address but accepts 127.0.0.1 (local runs only).
    const origin = req.nextUrl.origin.replace(/^http:\/\/localhost(?=[:/]|$)/, "http://127.0.0.1");
    const r = await startPayment(String(body.bookingId ?? ""), String(body.method ?? ""), origin);
    if (r.outcome === "expired") return NextResponse.json({ expired: true }, { status: 409 });
    if (r.outcome === "already_paid") return NextResponse.json({ alreadyPaid: true, booking: r.booking });
    return NextResponse.json({ paymentUrl: r.paymentUrl, ref: r.ref, testMode: config().testMode });
  } catch (e) {
    return errorResponse(e, "Something went wrong starting the payment.");
  }
}
