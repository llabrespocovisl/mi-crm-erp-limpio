import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

const NOMBRE_EMPRESA = "Llabrés Pocoví";

export const metadata: Metadata = {
  title: NOMBRE_EMPRESA,
  description:
    "Sistema de gestión de obras, informes diarios, flota, transportes y facturación",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/LOGO.png", type: "image/png" },
      { url: "/icon.png", type: "image/png" },
    ],
    shortcut: "/LOGO.png",
    apple: "/LOGO.png",
  },
  appleWebApp: {
    capable: true,
    title: NOMBRE_EMPRESA,
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#F4F3EF",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#F4F3EF] text-[#1C1917] font-sans antialiased selection:bg-amber-200/60 selection:text-stone-900">
        {children}
      </body>
    </html>
  );
}
