"use client";

import type { Missing } from "./ActionBar";
import { Icon } from "./Icon";
import { PaymentCard, cardMax, expShow } from "./PaymentCard";

/* Card fields for KNET or a bank card, with the themed card preview on top.
   Prototype only: these values live in memory and are never sent or saved. */

export interface CardFields {
  num: string;
  name: string;
  exp: string;
  secret: string; // KNET PIN or card CVV
}

export const EMPTY_CARD: CardFields = { num: "", name: "", exp: "", secret: "" };

const cvvLen = (num: string) => (/^3[47]/.test(num) ? 4 : 3);
const group4 = (d: string) => d.replace(/(\d{4})(?=\d)/g, "$1 ");

function expState(d: string) {
  if (d.length < 4) return "short";
  const mm = +d.slice(0, 2);
  const yy = +d.slice(2);
  const now = new Date();
  const curYY = now.getFullYear() % 100;
  const curMM = now.getMonth() + 1;
  if (mm < 1 || mm > 12) return "bad";
  if (yy < curYY || (yy === curYY && mm < curMM)) return "old";
  return "ok";
}

/* What's still missing, for the action bar's hint button. */
export function cardIssue(kind: "knet" | "card", f: CardFields): Missing | null {
  const max = kind === "knet" ? 16 : cardMax(f.num);
  if (f.num.length < max) return { label: f.num ? "Enter all digits of the card number" : "Enter the card number", targetId: "f-num" };
  if (kind === "card" && f.name.trim().length < 2) return { label: "Enter the name on the card", targetId: "f-name" };
  const ex = expState(f.exp);
  if (ex !== "ok") return { label: ex === "short" ? "Enter the expiry date" : "Check the expiry date", targetId: "f-exp" };
  const need = kind === "knet" ? 4 : cvvLen(f.num);
  if (f.secret.length < need) return { label: kind === "knet" ? "Enter your 4-digit PIN" : "Enter the CVV", targetId: "f-secret" };
  return null;
}

export function CardDetails({
  kind,
  value,
  onChange,
}: {
  kind: "knet" | "card";
  value: CardFields;
  onChange: (v: CardFields) => void;
}) {
  const set = (patch: Partial<CardFields>) => onChange({ ...value, ...patch });
  const secretLen = kind === "knet" ? 4 : cvvLen(value.num);
  const ex = value.exp.length === 4 ? expState(value.exp) : "short";
  const expErr = ex === "old" ? "This card has expired" : ex === "bad" ? "Check the month" : null;

  return (
    <div className="sp-card sp-card--pad fade-up" style={{ display: "grid", gap: 16 }} key={kind}>
      <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, letterSpacing: "-.025em" }}>
        {kind === "knet" ? "KNET card details" : "Card details"}
      </h3>

      <PaymentCard theme={kind} number={value.num} name={value.name} expiry={value.exp} />

      <div id="f-num" className="sp-field">
        <label className="sp-label" htmlFor="in-num">Card number</label>
        <input
          id="in-num"
          className="sp-input tnum"
          dir="ltr"
          inputMode="numeric"
          autoComplete="off"
          placeholder="0000 0000 0000 0000"
          value={group4(value.num)}
          onChange={(e) => {
            const raw = e.target.value.replace(/\D/g, "");
            set({ num: raw.slice(0, kind === "knet" ? 16 : cardMax(raw)) });
          }}
        />
      </div>

      {kind === "card" && (
        <div id="f-name" className="sp-field">
          <label className="sp-label" htmlFor="in-name">Name on card</label>
          <input
            id="in-name"
            className="sp-input"
            autoComplete="off"
            placeholder="As printed on the card"
            value={value.name}
            onChange={(e) => set({ name: e.target.value })}
          />
        </div>
      )}

      <div className="grid-2" style={{ alignItems: "start" }}>
        <div id="f-exp" className="sp-field">
          <label className="sp-label" htmlFor="in-exp">Expiry date</label>
          <input
            id="in-exp"
            className="sp-input tnum"
            dir="ltr"
            inputMode="numeric"
            autoComplete="off"
            placeholder="MM/YY"
            value={expShow(value.exp)}
            onChange={(e) => set({ exp: e.target.value.replace(/\D/g, "").slice(0, 4) })}
          />
          {expErr ? <p className="sp-error">{expErr}</p> : <p className="sp-hint">MM/YY</p>}
        </div>
        <div id="f-secret" className="sp-field">
          <label className="sp-label" htmlFor="in-secret">{kind === "knet" ? "PIN" : "CVV"}</label>
          <input
            id="in-secret"
            className="sp-input"
            style={{ letterSpacing: ".3em" }}
            dir="ltr"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={secretLen}
            placeholder={"•".repeat(secretLen)}
            value={value.secret}
            onChange={(e) => set({ secret: e.target.value.replace(/\D/g, "").slice(0, secretLen) })}
          />
          <p className="sp-hint">{kind === "knet" ? "4 digits" : `${secretLen} digits on the back`}</p>
        </div>
      </div>

      <div className="sp-reward" style={{ alignItems: "flex-start", fontSize: 13 }}>
        <Icon name="lock" size={16} />
        <span>Prototype only: nothing is sent or saved. Use made-up numbers, never a real card.</span>
      </div>
    </div>
  );
}
