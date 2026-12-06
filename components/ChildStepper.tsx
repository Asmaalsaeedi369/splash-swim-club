import { Icon } from "./Icon";

/* "How many children?" card with − / + buttons. */
export function ChildStepper({
  value,
  onChange,
  min = 1,
  max = 6,
  hint,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  hint?: string;
}) {
  return (
    <div className="sp-card sp-card--pad stepper-card">
      <div style={{ minWidth: 0 }}>
        <p style={{ margin: 0, fontWeight: 600 }}>How many children?</p>
        {hint && <p className="sp-hint ellipsis">{hint}</p>}
      </div>
      <div className="sp-stepper" dir="ltr">
        <button
          type="button"
          className="sp-btn sp-btn--outline sp-btn--icon sp-btn--round"
          aria-label="One fewer child"
          onClick={() => onChange(value - 1)}
          disabled={value <= min}
        >
          <Icon name="minus" />
        </button>
        <output aria-live="polite">{value}</output>
        <button
          type="button"
          className="sp-btn sp-btn--default sp-btn--icon sp-btn--round"
          aria-label="One more child"
          onClick={() => onChange(value + 1)}
          disabled={value >= max}
        >
          <Icon name="plus" />
        </button>
      </div>
    </div>
  );
}
