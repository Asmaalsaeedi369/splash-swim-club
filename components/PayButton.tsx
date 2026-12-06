import { formatKWD } from "@/lib/data";
import { Icon } from "./Icon";

/* The big "Pay 162.000 KWD" button. Shows a spinner while paying. */
export function PayButton({
  amount,
  loading,
  onPay,
  disabled,
}: {
  amount: number;
  loading?: boolean;
  onPay: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="sp-btn sp-btn--default sp-btn--lg sp-btn--block"
      onClick={onPay}
      disabled={disabled || loading}
      aria-busy={loading}
    >
      {loading ? (
        <>
          <Icon name="loader" className="spin" />
          Paying…
        </>
      ) : (
        <>
          <Icon name="lock" size={16} />
          <span className="tnum">Pay {formatKWD(amount)}</span>
        </>
      )}
    </button>
  );
}
