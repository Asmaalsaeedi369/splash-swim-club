/* Card preview, themed by payment method: KNET (teal gradient) or bank card (blue to navy). */

export function brandOf(num: string) {
  if (/^4/.test(num)) return "VISA";
  if (/^(5[1-5]|2[2-7])/.test(num)) return "Mastercard";
  if (/^3[47]/.test(num)) return "AMEX";
  return "";
}

export const cardMax = (num: string) => (/^3[47]/.test(num) ? 15 : 16);
export const expShow = (d: string) => (d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d);

export function PaymentCard({
  theme,
  number,
  name,
  expiry,
}: {
  theme: "knet" | "card";
  number: string; // digits only
  name?: string;
  expiry: string; // MMYY digits
}) {
  const max = theme === "knet" ? 16 : cardMax(number);
  const shown = (number + "•".repeat(Math.max(0, max - number.length))).match(/.{1,4}/g)!.join(" ");
  return (
    <div className={`sp-paycard sp-paycard--${theme}`} dir="ltr" aria-hidden="true">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div className="chip" />
        <span style={{ fontSize: 16, fontWeight: 600, letterSpacing: ".05em" }}>
          {theme === "knet" ? "KNET" : brandOf(number) || "CARD"}
        </span>
      </div>
      <div className="tnum" style={{ fontSize: 18, fontWeight: 500, letterSpacing: ".12em", whiteSpace: "nowrap" }}>
        {shown}
      </div>
      <div
        style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 12, fontWeight: 500, textTransform: "uppercase" }}
      >
        <span className="ellipsis">{theme === "knet" ? "" : name?.trim()}</span>
        <span style={{ flexShrink: 0 }}>{expShow(expiry) || "MM/YY"}</span>
      </div>
    </div>
  );
}
