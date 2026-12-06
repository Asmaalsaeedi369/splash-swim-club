import type { Metadata, Viewport } from "next";
import { BookingProvider } from "@/lib/booking";
import "./globals.css";

export const metadata: Metadata = {
  title: "Splash · Swim class sign-up",
  description: "Pick a season, add your children and book swim classes in under a minute.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0f1c" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr">
      <body>
        <BookingProvider>
          <div className="phone">{children}</div>
        </BookingProvider>
      </body>
    </html>
  );
}
