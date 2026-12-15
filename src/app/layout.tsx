import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mi YouTube PRO — Matiascyt Finanzas & IALab",
  description:
    "Tu propio YouTube Pro exclusivo con sincronización en tiempo real de Matiascyt Finanzas y Matiascyt IALab.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="dark">
      <body className="antialiased bg-[#0b0b0f] text-zinc-100 min-h-screen">
        {children}
      </body>
    </html>
  );
}
