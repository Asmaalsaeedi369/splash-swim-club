import { NextResponse, type NextRequest } from "next/server";
import { confirmByPaymentId, getBooking } from "@/lib/payments";
import { errorResponse } from "@/lib/respond";

export const dynamic = "force-dynamic";

/* The return page sends the paymentId from the address bar. That id alone proves nothing:
   the server asks MyFatoorah, and the database decides the booking's new status.
   With { bookingId } instead, it only reads the booking's current status. */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { paymentId?: unknown; bookingId?: unknown };
    if (body.bookingId && !body.paymentId) {
      const booking = await getBooking(String(body.bookingId));
      if (!booking) return NextResponse.json({ error: "Unknown booking." }, { status: 404 });
      return NextResponse.json({ outcome: booking.status === "paid" ? "paid" : "pending", booking });
    }
    const r = await confirmByPaymentId(String(body.paymentId ?? ""), "redirect");
    return NextResponse.json({ outcome: r.outcome, reason: r.reason ?? null, booking: r.booking ?? null });
  } catch (e) {
    return errorResponse(e, "Couldn't check the payment.");
  }
}
