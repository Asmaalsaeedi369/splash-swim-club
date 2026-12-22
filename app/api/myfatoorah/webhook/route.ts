import { NextResponse, type NextRequest } from "next/server";
import { webhookSignatureOk } from "@/lib/myfatoorah";
import { confirmByPaymentId } from "@/lib/payments";

export const dynamic = "force-dynamic";

/* Backup path: MyFatoorah tells the server about a payment even if the parent closed the tab.
   Only runs when MYFATOORAH_WEBHOOK_SECRET is set; every call must carry a valid signature. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { Event?: { Name?: string }; Data?: Record<string, unknown> } | null;
  const signature = req.headers.get("myfatoorah-signature") ?? "";
  if (!body?.Data || !webhookSignatureOk(body.Data, signature)) {
    return NextResponse.json({ error: "Bad signature" }, { status: 401 });
  }
  if (body.Event?.Name !== "PAYMENT_STATUS_CHANGED") return NextResponse.json({ ok: true });

  const paymentId = (body.Data.Transaction as { PaymentId?: string } | undefined)?.PaymentId;
  if (!paymentId) return NextResponse.json({ ok: true });
  try {
    // Double-check with MyFatoorah rather than trusting the message body, then record it.
    const r = await confirmByPaymentId(paymentId, "webhook");
    return NextResponse.json({ ok: true, outcome: r.outcome });
  } catch (e) {
    console.error("Webhook check failed:", e instanceof Error ? e.message : e);
    // 5xx makes MyFatoorah retry later.
    return NextResponse.json({ error: "Try again" }, { status: 503 });
  }
}
