# Splash · Swim class sign-up

A phone-first booking site for a kids' swim club, built with Next.js.

**Live:** https://splash-swim-club-two.vercel.app

## The journey

Seasons → period, time of day, age group → children → family discount → pay → confirmation, plus **My bookings** to track each booking.

- Sibling discount: 2 children 10% off, 3 or more 15% off.
- Prototype only: no database, login or real payments. Bookings are kept in the browser on that phone.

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
| `PaymentCard`, `CardDetails` | KNET / bank-card themed preview and fields |
| `BookingCard`, `BringList` | Booking tracking timeline and "What to bring" |

## Run it

```powershell
npm install
npm run dev
```

Then open http://localhost:3000.

## Deploy

Every push to `main` deploys to production on Vercel automatically.
