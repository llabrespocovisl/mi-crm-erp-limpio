import type { Metadata, Viewport } from "next";
import "./globals.css";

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
  themeColor: "#F7F1DC",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-[#F8F7F4] text-[#27272A] antialiased">
        {children}
      </body>
    </html>
  );
}