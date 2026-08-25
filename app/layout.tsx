import type { Metadata } from "next";
import { Press_Start_2P, VT323 } from "next/font/google";
import "./globals.css";

const pressStart = Press_Start_2P({
  variable: "--font-title",
  subsets: ["latin"],
  weight: "400",
});

const vt323 = VT323({
  variable: "--font-body",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  title: "RAYO — Torneos relámpago de beer pong",
  description: "Crea y corre torneos de beer pong en minutos.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${pressStart.variable} ${vt323.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col relative">
        <div className="scanlines" aria-hidden="true" />
        {children}
      </body>
    </html>
  );
}
