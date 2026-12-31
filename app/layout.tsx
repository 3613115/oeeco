import type { Metadata } from "next";
import "./globals.css";
import "./arcade.css";
import "./navigation.css";

import { SiteFooter } from "@/components/SiteFooter";
import { AdLoader, SiteFrame, SiteOnly } from "@/components/SiteFrame";
import { SiteHeader } from "@/components/SiteHeader";
import {
  absoluteUrl,
  defaultOgImage,
  googleAdSenseClient,
  googleSiteVerification,
  siteDescription,
  siteName,
  siteTitle,
  siteUrl,
} from "@/lib/site";

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export const metadata: Metadata = {
  title: {
    default: siteTitle,
    template: `%s | ${siteName}`,
  },
  description: siteDescription,
  metadataBase: new URL(siteUrl),
  alternates: {
    canonical: "/",
  },
  verification: googleSiteVerification
    ? {
        google: googleSiteVerification,
      }
    : undefined,
  openGraph: {
    title: siteTitle,
    description: siteDescription,
    url: "/",
    siteName,
    images: [defaultOgImage],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
    images: [defaultOgImage],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteName,
    url: siteUrl,
    description: siteDescription,
    potentialAction: {
      "@type": "SearchAction",
      target: `${absoluteUrl("/")}?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <html lang="en">
      <head>
        {process.env.VERCEL_ENV === "production" && <AdLoader>
          <script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${googleAdSenseClient}`}
            crossOrigin="anonymous"
          />
        </AdLoader>}
      </head>
      <body>
        <SiteOnly>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
          />
        </SiteOnly>
        <SiteFrame header={<SiteHeader />} footer={<SiteFooter />}>{children}</SiteFrame>
      </body>
    </html>
  );
}
