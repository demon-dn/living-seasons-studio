import type { Metadata, Viewport } from "next";
import "./globals.css";
import {
  AGENCY_BRAND,
  BOT_CHANNELS,
  SERVICE_ITEMS,
  TENDER_PILLARS,
} from "@/content/agency";
import { detectTimelapseVideoSources } from "@/lib/timelapse";
import { JsonLd } from "@/components/seo/JsonLd";
import { SmoothScrollProvider } from "@/components/navigation/SmoothScrollProvider";
import { LivingTreeBackdrop } from "@/components/hero/LivingTreeBackdrop";
import { BottomGlassDock } from "@/components/navigation/BottomGlassDock";
import { PreviewVersionProvider } from "@/components/navigation/PreviewVersionSwitcher";

export const metadata: Metadata = {
  metadataBase: new URL(AGENCY_BRAND.domain),
  title: {
    default: `${AGENCY_BRAND.name} — PR, Digital, AI-боты и тендерное сопровождение РФ`,
    template: `%s | ${AGENCY_BRAND.name}`,
  },
  description: AGENCY_BRAND.hero.leadText,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "ru_RU",
    url: AGENCY_BRAND.domain,
    siteName: AGENCY_BRAND.name,
    title: `${AGENCY_BRAND.name} — Архитектура влияния, AI-боты и тендеры РФ`,
    description: AGENCY_BRAND.hero.leadText,
  },
  twitter: {
    card: "summary_large_image",
    title: `${AGENCY_BRAND.name} — PR, AI-боты и тендеры РФ`,
    description: AGENCY_BRAND.hero.leadText,
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#05070A",
  width: "device-width",
  initialScale: 1,
};

const professionalServiceSchema: Record<string, unknown> = {
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  name: AGENCY_BRAND.name,
  description: AGENCY_BRAND.legalDescriptor,
  url: AGENCY_BRAND.domain,
  email: AGENCY_BRAND.emailDisplay,
  areaServed: {
    "@type": "Country",
    name: "Россия",
  },
  serviceType: [
    ...SERVICE_ITEMS.map((item) => item.title),
    ...BOT_CHANNELS.map((ch) => `AI-бот (${ch.label})`),
    ...TENDER_PILLARS.map((pillar) => `${pillar.code}: ${pillar.title}`),
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const videoSources = detectTimelapseVideoSources();

  return (
    <html lang="ru">
      <body className="bg-[var(--bg)] text-[var(--ink)] antialiased">
        <JsonLd data={professionalServiceSchema} />
        <PreviewVersionProvider>
          <LivingTreeBackdrop videoSources={videoSources} />
          <SmoothScrollProvider>
            <div className="relative z-10">{children}</div>
            <BottomGlassDock />
          </SmoothScrollProvider>
        </PreviewVersionProvider>
      </body>
    </html>
  );
}
