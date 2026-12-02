import type { Metadata } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import { defaultLocale, messages } from "../lib/i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: "QR Code Studio",
  description: messages[defaultLocale].description,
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
