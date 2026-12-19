import type { Metadata, Viewport } from "next";
import {
  Radio_Canada_Big,
  Spline_Sans_Mono,
  Wix_Madefor_Display,
} from "next/font/google";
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
  title: "PonePlay — Música colaborativa en tiempo real",
  description:
    "Vota en vivo por tus canciones favoritas o crea una sala colaborativa personalizada para tu fiesta, evento o gimnasio.",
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
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
