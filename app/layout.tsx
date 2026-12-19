import type { Metadata, Viewport } from "next";
import {
  Radio_Canada_Big,
  Spline_Sans_Mono,
  Wix_Madefor_Display,
} from "next/font/google";
import { PwaProvider } from "@/shared/components/providers/pwa-provider";
import { QueryProvider } from "@/shared/components/providers/query-provider";
import "./globals.css";

const wixMadeforDisplay = Wix_Madefor_Display({
  variable: "--font-wix-madefor-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const radioCanadaBig = Radio_Canada_Big({
  variable: "--font-radio-canada-big",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const splineSansMono = Spline_Sans_Mono({
  variable: "--font-spline-sans-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  applicationName: "PonePlay",
  title: {
    default: "PonePlay — Música colaborativa en tiempo real",
    template: "%s — PonePlay",
  },
  description:
    "Vota en vivo por tus canciones favoritas o crea una sala colaborativa personalizada para tu fiesta, evento o gimnasio.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "PonePlay",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#080B0E",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`dark ${wixMadeforDisplay.variable} ${radioCanadaBig.variable} ${splineSansMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-canvas-bg text-on-surface font-body flex flex-col">
        <QueryProvider>
          {children}
          <PwaProvider />
        </QueryProvider>
      </body>
    </html>
  );
}
