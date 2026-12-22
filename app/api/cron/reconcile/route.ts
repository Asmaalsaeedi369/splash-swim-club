import { NextResponse, type NextRequest } from "next/server";
import { reconcile } from "@/lib/payments";
import { errorResponse } from "@/lib/respond";

export const dynamic = "force-dynamic";

/* Run on a schedule (vercel.json). Asks MyFatoorah about open payments, then expires
   bookings whose hold ran out. Vercel sends "Authorization: Bearer <CRON_SECRET>". */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    return NextResponse.json(await reconcile());
  } catch (e) {
    return errorResponse(e, "Reconcile failed.");
  }
}
