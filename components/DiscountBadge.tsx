/* The amber −10% / −15% pill. Renders nothing when there's no discount.
   `key` on the rate makes it pop again whenever the discount changes. */
export function DiscountBadge({ rate }: { rate: number }) {
  if (!rate) return null;
  const pct = Math.round(rate * 100);
  return (
    <span key={pct} className="sp-badge sp-badge--reward pop" dir="ltr" aria-label={`${pct}% family discount`}>
      −{pct}%
    </span>
  );
}
