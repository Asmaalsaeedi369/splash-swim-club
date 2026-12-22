import { NextResponse, type NextRequest } from "next/server";
import { verifyPayment, webhookSignatureOk } from "@/lib/myfatoorah";

export const dynamic = "force-dynamic";

/* Backup path: MyFatoorah tells the server about a payment even if the parent closed the tab.
   Only runs when MYFATOORAH_WEBHOOK_SECRET is set; every call must carry a valid signature. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as {
    Event?: { Name?: string };
    Data?: Record<string, unknown>;
  } | null;
  const signature = req.headers.get("myfatoorah-signature") ?? "";
  if (!body?.Data || !webhookSignatureOk(body.Data, signature)) {
    return NextResponse.json({ error: "Bad signature" }, { status: 401 });
  }
  if (body.Event?.Name !== "PAYMENT_STATUS_CHANGED") return NextResponse.json({ ok: true });

  const tx = body.Data.Transaction as { PaymentId?: string } | undefined;
  if (tx?.PaymentId) {
    try {
      // Double-check with MyFatoorah rather than trusting the message body.
      const v = await verifyPayment(tx.PaymentId);
      // No database yet: this is where the booking would be marked paid on the server.
      console.log("Webhook:", v.status === "paid" ? `${v.ref} paid ${v.total} KWD` : `payment ${tx.PaymentId} not paid`);
    } catch (e) {
      console.error("Webhook check failed:", e instanceof Error ? e.message : e);
    }
  }
  return NextResponse.json({ ok: true });
}
