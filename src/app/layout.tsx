import type { Metadata } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import Script from "next/script";
import { Providers } from "@/components/providers";
import { siteUrl } from "@/lib/site-url";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

const description =
  "Instrument your website, understand your acquisition, find funnel drop-offs and validate experiments. GA4 ecommerce tracking, a tracking QA lab, funnel analysis and A/B test statistics.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "SignalFlow — Growth Measurement & Intelligence Platform", template: "%s · SignalFlow" },
  description,
  applicationName: "SignalFlow",
  keywords: ["web analytics", "GA4", "Google Tag Manager", "event tracking", "tracking QA", "funnel analysis", "A/B testing", "ecommerce tracking"],
  openGraph: {
    type: "website",
    siteName: "SignalFlow",
    title: "SignalFlow — Measure growth, end to end",
    description,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "SignalFlow — Measure growth, end to end",
    description,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <Providers>{children}</Providers>
        {/* SignalFlow tracks itself: the live feed on /tracker shows these events. */}
        <Script src="/sf.js" data-site="signalflow-app" strategy="afterInteractive" />
      </body>
    </html>
  );
}
