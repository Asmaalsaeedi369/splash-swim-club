import { NextResponse, type NextRequest } from "next/server";
import { createBooking } from "@/lib/payments";
import { errorResponse } from "@/lib/respond";

export const dynamic = "force-dynamic";

/* Event booking_created: saves the class, children and the server-worked-out price. Status: unpaid. */
export async function POST(req: NextRequest) {
  try {
    const booking = await createBooking(await req.json().catch(() => null));
    return NextResponse.json({ booking });
  } catch (e) {
    return errorResponse(e, "Couldn't save the booking.");
  }
}
