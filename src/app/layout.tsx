import type { Metadata } from "next";
import "@fontsource-variable/inter";
import { defaultLocale, messages } from "../lib/i18n";
import { siteName, siteUrl } from "../lib/site";
import "./globals.css";

const description = messages[defaultLocale].description;
const image = { url: "/og-image.png", width: 1200, height: 630, alt: `${siteName}: ${description}` };

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: siteName,
  description,
  applicationName: siteName,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName,
    title: siteName,
    description,
    locale: "en_US",
    alternateLocale: ["tr_TR"],
    images: [image],
  },
  twitter: { card: "summary_large_image", title: siteName, description, images: [image] },
  robots: { index: true, follow: true },
};

const setTheme = `try {
  const theme = localStorage.getItem("qr-studio-theme");
  if (theme === "dark" || theme === "light") document.documentElement.dataset.theme = theme;
} catch {}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang={defaultLocale} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: setTheme }} /></head>
      <body>{children}</body>
    </html>
  );
}
