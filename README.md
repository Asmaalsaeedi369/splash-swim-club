# Splash · Swim class sign-up

A phone-first booking site for a kids' swim club, built with Next.js.

**Live:** https://splash-swim-club-two.vercel.app

## The journey

Seasons → period, time of day, age group → children → family discount → pay → confirmation, plus **My bookings** to track each booking.

- Sibling discount: 2 children 10% off, 3 or more 15% off.
- Payments go through MyFatoorah's hosted page, in **test mode** (no real money). No database or login yet: bookings are kept in the browser on that phone.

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

## Payments (MyFatoorah, test mode)

1. **Pay** sends only the parent's choices (season, period, time, groups, method) to `/api/pay`. The server works out the price itself and asks MyFatoorah (`POST /v3/payments`) for a payment page, using the secret API key.
2. The parent is sent to MyFatoorah's page (KNET goes on to KNET's own page) and types their card there. This app never sees card details.
3. MyFatoorah sends them back to `/pay/return?paymentId=…`. That page asks `/api/pay/verify`, which checks with MyFatoorah (`GET /v3/payments/{id}`) that the invoice is PAID and the amount matches the booking. Only then is the booking saved.
4. `/api/myfatoorah/webhook` is a backup for parents who close the tab. It only runs when `MYFATOORAH_WEBHOOK_SECRET` is set, checks the `MyFatoorah-Signature` header, and re-checks with MyFatoorah. With no database yet it only logs.

Children's names stay on the phone; MyFatoorah only gets the amount, a booking reference (`SPL-12345`) and the class choices.

Test cards are listed at https://docs.myfatoorah.com/docs/test-cards (for example Mastercard `5123450000000008`, `01/39`, CVV `100`; KNET `8888880000000001`, `09/30`, any 4-digit PIN). In the sandbox's 3-D Secure screen, pick "Successful".

To go live: a MyFatoorah merchant account, its live API key and your country's API address in Vercel's environment variables, and `NEXT_PUBLIC_PAYMENTS_LIVE=true`. Add a database before that so paid bookings are recorded on the server.
