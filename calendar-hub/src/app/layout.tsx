import type { Metadata, Viewport } from "next";
import { Pixelify_Sans } from "next/font/google";
import AndroidBridge from "@/components/AndroidBridge";
import { DeepLinkHandler } from "@/components/DeepLinkHandler";
import "./globals.css";

const pixelBody = Pixelify_Sans({
  variable: "--font-pixel-body",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Kalendář A + L • 2027",
  description: "Náš společný pixel-art kalendář 2027",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Kalendář A+L",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#261810",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="cs">
      <body
        className={`${pixelBody.variable} antialiased bg-[#261810] text-[#f7edd8]`}
      >
        <AndroidBridge />
        <DeepLinkHandler />
        {children}
      </body>
    </html>
  );
}
