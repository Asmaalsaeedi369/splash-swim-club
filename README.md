# Splash · Swim class sign-up

A phone-first booking site for a kids' swim club, built with Next.js.

**Live:** https://splash-swim-club-two.vercel.app

## The journey

Seasons → period, time of day, age group → children → family discount → pay → confirmation, plus **My bookings** to track each booking.

- Sibling discount: 2 children 10% off, 3 or more 15% off.
- Payments go through MyFatoorah's hosted page, in **test mode** (no real money). Bookings are saved in Supabase; there's no login yet.

## Components

| Component | What it is |
|---|---|
| `SeasonCard` | A season to pick, with its availability badge |
| `Chip` | Selectable chip for period, time of day, age group and payment method |
| `ChildStepper` | "How many children?" − / + card |
| `DiscountBadge` | Amber −10% / −15% pill |
| `PayButton` | "Pay 162.000 KWD" button with a loading state |
| `ConfirmationToast` | Green "Payment received" toast |
| `Pool` | Animated 3D pool with kids floating in swim rings |
| `PaymentCard` | KNET / bank-card themed card picture (decoration only, no card fields) |
| `BookingCard`, `BringList` | Booking tracking timeline and "What to bring" |

## Run it

```powershell
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and fill in `MYFATOORAH_API_KEY`, then open http://127.0.0.1:3000 (MyFatoorah won't send customers back to an address called "localhost").

## Deploy

Every push to `main` deploys to production on Vercel automatically.

## Payments (MyFatoorah, test mode) and bookings (Supabase)

Bookings are saved in Supabase, in a private `splash` schema (tables `bookings`, `booking_children`, `payment_attempts`, `booking_events`). The schema and all state rules are in [supabase/migrations](supabase/migrations). The app's server reaches them only through `public.splash_*` functions that only the secret key may run.

**Booking states:** `unpaid` → `payment_pending` → `paid` | `failed` (can retry) | `expired` (30-minute hold ran out). `paid` is final. Every change is written to `booking_events`.

1. **Pay** first saves the booking (`/api/bookings`: class, children, and a price the server works out). Status: `unpaid`.
2. It then sends only `{ bookingId, method }` to `/api/pay`. The server opens a payment attempt (`payment_pending`) and asks MyFatoorah for a page for the amount stored on the booking. Tapping Pay twice reuses the same page instead of opening a second invoice.
3. The parent pays on MyFatoorah's page (KNET goes on to KNET's own page). This app never sees card details.
4. MyFatoorah sends them back to `/pay/return?paymentId=…`. The server asks MyFatoorah what happened and the database applies it: `paid` only if the invoice is PAID for exactly the stored amount.
5. `/api/myfatoorah/webhook` (when `MYFATOORAH_WEBHOOK_SECRET` is set) and the daily `/api/cron/reconcile` job catch parents who paid and closed the tab. The job also expires bookings whose hold ran out. A payment that arrives after expiry is still recorded (`late_payment`), and a second payment for a paid booking is flagged as `duplicate_payment` to refund.

Test cards are listed at https://docs.myfatoorah.com/docs/test-cards (for example Mastercard `5123450000000008`, `01/39`, CVV `100`; KNET `8888880000000001`, `09/30`, any 4-digit PIN). In the sandbox's 3-D Secure screen, pick "Successful".

To go live: a MyFatoorah merchant account, its live API key and your country's API address in Vercel's environment variables, and `NEXT_PUBLIC_PAYMENTS_LIVE=true`. On Vercel, also set `SUPABASE_URL`, `SUPABASE_SECRET_KEY` and `CRON_SECRET`.
